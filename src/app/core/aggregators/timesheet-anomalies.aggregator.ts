import {
  AnomalyDayDetail,
  AnomalyWeekColumn,
  AnomalyWeekTiming,
  CONSOLIDATED_TIMESHEET_STATUSES,
  EXPECTED_WEEK_DAYS,
  ResourceAnomalyWeeksRow,
  ResourceWeekCell,
  TimesheetAnomaliesResult,
  TimesheetEntry,
  roundDays,
} from '../models';
import {
  IsoWeek,
  addDays,
  formatTri,
  isoWeekOf,
  listWeeks,
  mondayOf,
  parseTri,
  weekKey,
} from '../utils/iso-week.utils';

export interface TimesheetAnomaliesOptions {
  startWeek: IsoWeek;
  endWeek: IsoWeek;
  today: Date;
  excludeEndOfMission: boolean;
}

const INCOMPLETE_THRESHOLD = EXPECTED_WEEK_DAYS - 0.001;
const END_OF_MISSION_PATTERN = /\(\s*fin de mission\s*\)/i;

interface WeekAccumulator {
  total: number;
  unsubmitted: boolean;
  days: Map<string, { total: number; statuses: Set<string>; unsubmitted: boolean }>;
}

interface ResourceAccumulator {
  id: string;
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  weeks: Map<string, WeekAccumulator>;
}

function buildColumns(options: TimesheetAnomaliesOptions): AnomalyWeekColumn[] {
  const todayWeekKey = weekKey(isoWeekOf(options.today));
  return listWeeks(options.startWeek, options.endWeek).map((w) => {
    const monday = mondayOf(w.year, w.week);
    const key = weekKey(w);
    let timing: AnomalyWeekTiming;
    if (key === todayWeekKey) timing = 'current';
    else timing = key < todayWeekKey ? 'past' : 'future';
    return {
      key,
      year: w.year,
      week: w.week,
      label: `S${String(w.week).padStart(2, '0')} ${w.year}`,
      mondayTri: formatTri(monday),
      fridayTri: formatTri(addDays(monday, 4)),
      sundayTri: formatTri(addDays(monday, 6)),
      timing,
    };
  });
}

function buildCell(
  column: AnomalyWeekColumn,
  acc: WeekAccumulator | undefined
): ResourceWeekCell {
  const monday = parseTri(column.mondayTri)!;
  const days: AnomalyDayDetail[] = [];
  for (let i = 0; i < 5; i++) {
    const tri = formatTri(addDays(monday, i));
    const day = acc?.days.get(tri);
    days.push({
      tri,
      totalDays: day ? roundDays(day.total) : 0,
      statuses: day ? [...day.statuses].sort() : [],
      hasUnsubmitted: day?.unsubmitted ?? false,
    });
  }

  const totalDays = roundDays(acc?.total ?? 0);
  if (column.timing !== 'past') {
    return {
      weekKey: column.key,
      state: column.timing,
      totalDays,
      incomplete: false,
      unsubmitted: false,
      days,
    };
  }

  const incomplete = totalDays < INCOMPLETE_THRESHOLD;
  const unsubmitted = acc?.unsubmitted ?? false;
  return {
    weekKey: column.key,
    state: incomplete || unsubmitted ? 'anomaly' : 'ok',
    totalDays,
    incomplete,
    unsubmitted,
    days,
  };
}

export function buildTimesheetAnomalies(
  entries: readonly TimesheetEntry[],
  options: TimesheetAnomaliesOptions
): TimesheetAnomaliesResult {
  const weeks = buildColumns(options);
  const weekKeys = new Set(weeks.map((w) => w.key));

  // Années civiles couvertes par la période (lundi et dimanche de chaque semaine)
  const coveredYears = new Set<number>();
  for (const w of weeks) {
    coveredYears.add(Number(w.mondayTri.slice(0, 4)));
    coveredYears.add(Number(w.sundayTri.slice(0, 4)));
  }

  const resources = new Map<string, ResourceAccumulator>();

  for (const entry of entries) {
    const date = parseTri(entry.tri);
    if (!date) continue;
    if (!coveredYears.has(date.getFullYear())) continue;
    if (options.excludeEndOfMission && END_OF_MISSION_PATTERN.test(entry.ressource)) {
      continue;
    }

    const id = entry.idRessource || entry.ressource || '(vide)';
    let resource = resources.get(id);
    if (!resource) {
      resource = {
        id,
        ressource: entry.ressource || '(vide)',
        typeRessource: entry.typeRessource || '(vide)',
        siteRessource: entry.siteRessource || '(vide)',
        weeks: new Map(),
      };
      resources.set(id, resource);
    }

    const key = weekKey(isoWeekOf(date));
    if (!weekKeys.has(key)) continue;

    let week = resource.weeks.get(key);
    if (!week) {
      week = { total: 0, unsubmitted: false, days: new Map() };
      resource.weeks.set(key, week);
    }

    const unsubmitted = !CONSOLIDATED_TIMESHEET_STATUSES.has(entry.statutFeuilleTemps);
    week.total += entry.tempsSaisi;
    if (unsubmitted) week.unsubmitted = true;

    const dayKey = entry.tri;
    let day = week.days.get(dayKey);
    if (!day) {
      day = { total: 0, statuses: new Set(), unsubmitted: false };
      week.days.set(dayKey, day);
    }
    day.total += entry.tempsSaisi;
    day.statuses.add(entry.statutFeuilleTemps);
    if (unsubmitted) day.unsubmitted = true;
  }

  const rows: ResourceAnomalyWeeksRow[] = [...resources.values()].map((resource) => {
    const cells = weeks.map((column) => buildCell(column, resource.weeks.get(column.key)));
    return {
      id: resource.id,
      ressource: resource.ressource,
      typeRessource: resource.typeRessource,
      siteRessource: resource.siteRessource,
      cells,
      anomalyWeeksCount: cells.filter((c) => c.state === 'anomaly').length,
      incompleteWeeksCount: cells.filter((c) => c.incomplete).length,
      unsubmittedWeeksCount: cells.filter((c) => c.unsubmitted).length,
    };
  });

  rows.sort(
    (a, b) =>
      b.anomalyWeeksCount - a.anomalyWeeksCount ||
      a.ressource.localeCompare(b.ressource, 'fr')
  );

  return {
    weeks,
    rows,
    populationSize: rows.length,
    resourcesInAnomaly: rows.filter((r) => r.anomalyWeeksCount > 0).length,
  };
}
