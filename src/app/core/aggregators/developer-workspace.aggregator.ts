import {
  CONSOLIDATED_TIMESHEET_STATUSES,
  CalendarDayCell,
  CalendarDayState,
  CalendarDayTaskDetail,
  DeveloperTopContribution,
  DeveloperWorkspaceFilters,
  DeveloperWorkspaceResult,
  MonthlyCategorySeries,
  TimesheetEntry,
  roundDays,
} from '../models';
import { classifyActivityCategory } from './analytics-dashboard.aggregator';

const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatTri(year: number, month: number, day: number): string {
  return `${year}${pad2(month)}${pad2(day)}`;
}

function formatIso(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function computeDayState(
  totalDays: number,
  tasks: readonly CalendarDayTaskDetail[]
): CalendarDayState {
  if (tasks.length === 0 || totalDays <= 0) return 'empty';

  const hasUnconsolidated = tasks.some(
    (t) => !CONSOLIDATED_TIMESHEET_STATUSES.has(t.statutFeuilleTemps)
  );
  if (hasUnconsolidated) return 'unconsolidated';

  if (totalDays < 0.999) return 'incomplete';

  const allNonProductive = tasks.every(
    (t) => t.typeParentDirect === 'Activité Non Productive'
  );
  if (allNonProductive) return 'absence';

  return 'ok';
}

function buildCalendarGrid(
  year: number,
  month: number,
  tasksByTri: Map<string, CalendarDayTaskDetail[]>
): CalendarDayCell[] {
  const firstOfMonth = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  // Lundi = 0 ... Dimanche = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;

  const cells: CalendarDayCell[] = [];

  // Jours de remplissage avant le 1er du mois
  const prevMonthDays = new Date(year, month - 1, 0).getDate();
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const dow = (new Date(prevYear, prevMonth - 1, d).getDay() + 6) % 7;
    cells.push({
      dateIso: formatIso(prevYear, prevMonth, d),
      tri: formatTri(prevYear, prevMonth, d),
      dayOfMonth: d,
      inCurrentMonth: false,
      isWeekend: dow >= 5,
      totalDays: 0,
      state: 'empty',
      tasks: [],
    });
  }

  // Jours du mois courant
  for (let d = 1; d <= daysInMonth; d++) {
    const tri = formatTri(year, month, d);
    const dow = (new Date(year, month - 1, d).getDay() + 6) % 7;
    const tasks = tasksByTri.get(tri) ?? [];
    const totalDays = roundDays(
      tasks.reduce((sum, t) => sum + t.tempsSaisi, 0)
    );
    cells.push({
      dateIso: formatIso(year, month, d),
      tri,
      dayOfMonth: d,
      inCurrentMonth: true,
      isWeekend: dow >= 5,
      totalDays,
      state: computeDayState(totalDays, tasks),
      tasks,
    });
  }

  // Compléter la dernière semaine jusqu'à dimanche
  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const toAdd = 7 - remainder;
    for (let d = 1; d <= toAdd; d++) {
      const dow = (new Date(nextYear, nextMonth - 1, d).getDay() + 6) % 7;
      cells.push({
        dateIso: formatIso(nextYear, nextMonth, d),
        tri: formatTri(nextYear, nextMonth, d),
        dayOfMonth: d,
        inCurrentMonth: false,
        isWeekend: dow >= 5,
        totalDays: 0,
        state: 'empty',
        tasks: [],
      });
    }
  }

  return cells;
}

export function buildDeveloperWorkspace(
  entries: readonly TimesheetEntry[],
  filters: DeveloperWorkspaceFilters
): DeveloperWorkspaceResult {
  const resourcesSet = new Set<string>();
  const monthsSet = new Set<number>();
  const yearsSet = new Set<number>();

  for (const e of entries) {
    if (e.ressource) resourcesSet.add(e.ressource);
    if (e.mois >= 1 && e.mois <= 12) monthsSet.add(e.mois);
    if (e.annee) yearsSet.add(e.annee);
  }

  const availableResources = [...resourcesSet].sort((a, b) =>
    a.localeCompare(b, 'fr')
  );
  const availableMonths = [...monthsSet].sort((a, b) => a - b);
  const availableYears = [...yearsSet].sort((a, b) => a - b);

  const resourceEntries = entries.filter(
    (e) => e.ressource === filters.ressource
  );

  // Évolution mensuelle sur toute l'année pour la ressource + index calendrier
  const monthlyByCategory: MonthlyCategorySeries = {
    months: ALL_MONTHS,
    lot: ALL_MONTHS.map(() => 0),
    evolution: ALL_MONTHS.map(() => 0),
    maintenance: ALL_MONTHS.map(() => 0),
    recurrente: ALL_MONTHS.map(() => 0),
    nonProductive: ALL_MONTHS.map(() => 0),
  };

  const tasksByTri = new Map<string, CalendarDayTaskDetail[]>();

  for (const e of resourceEntries) {
    const cat = classifyActivityCategory(e.typeParentDirect);
    const mIdx = e.mois - 1;
    if (
      mIdx >= 0 &&
      mIdx < 12 &&
      !(filters.excludeNonProductive && cat === 'nonProductive')
    ) {
      monthlyByCategory[cat][mIdx] = roundDays(
        monthlyByCategory[cat][mIdx] + e.tempsSaisi
      );
    }

    if (e.tri) {
      let list = tasksByTri.get(e.tri);
      if (!list) {
        list = [];
        tasksByTri.set(e.tri, list);
      }
      list.push({
        activiteRacine: e.activiteRacine || '(Sans activité)',
        libelleParentDirect: e.libelleParentDirect || '(vide)',
        tache: e.tache || '(Sans tâche)',
        typeParentDirect: e.typeParentDirect || '(vide)',
        statutFeuilleTemps: e.statutFeuilleTemps || '(vide)',
        tempsSaisi: e.tempsSaisi,
      });
    }
  }

  // KPIs & Top contributions sur la période filtrée
  const periodEntries =
    filters.mois === null
      ? resourceEntries
      : resourceEntries.filter((e) => e.mois === filters.mois);

  let totalDays = 0;
  let productiveDays = 0;
  let buildDays = 0;
  let unconsolidatedDays = 0;
  const distinctActivities = new Set<string>();
  const distinctTasks = new Set<string>();
  const dayTotals = new Map<string, number>();
  const daysWithUnconsolidated = new Set<string>();
  const contribMap = new Map<
    string,
    {
      activiteRacine: string;
      codeActiviteRacine: string;
      tache: string;
      typeParentDirect: string;
      days: number;
    }
  >();

  for (const e of periodEntries) {
    const d = e.tempsSaisi;
    const cat = classifyActivityCategory(e.typeParentDirect);
    if (!(filters.excludeNonProductive && cat === 'nonProductive')) {
      totalDays = roundDays(totalDays + d);
    }

    if (e.tri) {
      dayTotals.set(e.tri, roundDays((dayTotals.get(e.tri) ?? 0) + d));
    }

    if (!CONSOLIDATED_TIMESHEET_STATUSES.has(e.statutFeuilleTemps)) {
      unconsolidatedDays = roundDays(unconsolidatedDays + d);
      if (e.tri) daysWithUnconsolidated.add(e.tri);
    }

    if (cat !== 'nonProductive') {
      productiveDays = roundDays(productiveDays + d);
      if (cat === 'lot' || cat === 'evolution') {
        buildDays = roundDays(buildDays + d);
      }
      if (e.activiteRacine) distinctActivities.add(e.activiteRacine);
      if (e.tache) distinctTasks.add(e.tache);

      const key = `${e.activiteRacine}||${e.tache}||${e.typeParentDirect}`;
      const existing = contribMap.get(key);
      if (existing) {
        existing.days = roundDays(existing.days + d);
      } else {
        contribMap.set(key, {
          activiteRacine: e.activiteRacine || '(Sans activité)',
          codeActiviteRacine: e.codeActiviteRacine || '',
          tache: e.tache || '(Sans tâche)',
          typeParentDirect: e.typeParentDirect || '(vide)',
          days: d,
        });
      }
    }
  }

  let incompleteDaysCount = 0;
  const daysToRegularizeSet = new Set<string>(daysWithUnconsolidated);
  for (const [tri, total] of dayTotals.entries()) {
    if (total > 0 && total < 0.999) {
      incompleteDaysCount++;
      daysToRegularizeSet.add(tri);
    }
  }

  const buildSharePct =
    productiveDays > 0
      ? Math.round((buildDays / productiveDays) * 1000) / 10
      : 0;

  const topContributions: DeveloperTopContribution[] = [...contribMap.values()]
    .sort((a, b) => b.days - a.days || a.tache.localeCompare(b.tache, 'fr'))
    .slice(0, 15)
    .map((item) => ({
      ...item,
      sharePct:
        productiveDays > 0
          ? Math.round((item.days / productiveDays) * 1000) / 10
          : 0,
    }));

  const calendarDays = buildCalendarGrid(
    filters.calendarYear,
    filters.calendarMonth,
    tasksByTri
  );

  return {
    kpis: {
      totalDays,
      productiveDays,
      buildDays,
      buildSharePct,
      distinctActivitiesCount: distinctActivities.size,
      distinctTasksCount: distinctTasks.size,
      unconsolidatedDays,
      incompleteDaysCount,
      daysToRegularize: daysToRegularizeSet.size,
    },
    monthlyByCategory,
    calendarDays,
    topContributions,
    availableResources,
    availableMonths,
    availableYears,
  };
}
