import {
  AnomalyDayDetail,
  AnomalyWeekColumn,
  AnomalyWeekTiming,
  CONSOLIDATED_TIMESHEET_STATUSES,
  PRESUMED_DEPARTURE_WEEKS,
  PresumedDeparture,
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

const INCOMPLETE_TOLERANCE = 0.001;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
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
  /** Au moins une saisie sur les années civiles couvertes par la période. */
  inCoveredYears: boolean;
  firstTri: string;
  lastTri: string;
}

interface PresenceWindow {
  startTri: string;
  /** null = fenêtre ouverte (pas de départ présumé). */
  endTri: string | null;
}

function buildColumns(options: TimesheetAnomaliesOptions): AnomalyWeekColumn[] {
  const todayTri = formatTri(options.today);
  return listWeeks(options.startWeek, options.endWeek).map((w) => {
    const monday = mondayOf(w.year, w.week);
    const key = weekKey(w);
    const mondayTri = formatTri(monday);
    const fridayTri = formatTri(addDays(monday, 4));
    let timing: AnomalyWeekTiming;
    if (todayTri > fridayTri) timing = 'past';
    else if (todayTri < mondayTri) timing = 'future';
    else timing = 'current';
    return {
      key,
      year: w.year,
      week: w.week,
      label: `S${String(w.week).padStart(2, '0')} ${w.year}`,
      mondayTri,
      fridayTri,
      sundayTri: formatTri(addDays(monday, 6)),
      timing,
    };
  });
}

function buildCell(
  column: AnomalyWeekColumn,
  acc: WeekAccumulator | undefined,
  presence: PresenceWindow,
  loadedYears: ReadonlySet<number>
): ResourceWeekCell {
  const monday = parseTri(column.mondayTri)!;
  const days: AnomalyDayDetail[] = [];
  for (let i = 0; i < 5; i++) {
    const tri = formatTri(addDays(monday, i));
    const day = acc?.days.get(tri);
    const outOfExport = !loadedYears.has(Number(tri.slice(0, 4)));
    days.push({
      tri,
      totalDays: day ? roundDays(day.total) : 0,
      statuses: day ? [...day.statuses].sort() : [],
      hasUnsubmitted: day?.unsubmitted ?? false,
      inPresence:
        !outOfExport &&
        tri >= presence.startTri &&
        (presence.endTri === null || tri <= presence.endTri),
      outOfExport,
    });
  }

  const totalDays = roundDays(acc?.total ?? 0);
  const expectedDays = days.filter((d) => d.inPresence).length;
  const base = { weekKey: column.key, totalDays, expectedDays, days };

  if (column.timing === 'current') {
    return { ...base, state: 'current', incomplete: false, unsubmitted: false };
  }
  if (column.timing === 'future') {
    // Semaine à venir : évaluée seulement si des jours y sont déjà saisis
    const incomplete = totalDays > 0 && totalDays < expectedDays - INCOMPLETE_TOLERANCE;
    const unsubmitted = totalDays > 0 && (acc?.unsubmitted ?? false);
    return {
      ...base,
      state: incomplete || unsubmitted ? 'anomaly' : 'future',
      incomplete,
      unsubmitted,
    };
  }
  if (expectedDays === 0) {
    return { ...base, state: 'absent', incomplete: false, unsubmitted: false };
  }

  const incomplete = totalDays < expectedDays - INCOMPLETE_TOLERANCE;
  const unsubmitted = acc?.unsubmitted ?? false;
  return {
    ...base,
    state: incomplete || unsubmitted ? 'anomaly' : 'ok',
    incomplete,
    unsubmitted,
  };
}

function weekLabel(week: IsoWeek): string {
  return `S${String(week.week).padStart(2, '0')} ${week.year}`;
}

/** Fenêtre de présence : de la première saisie à la dernière si un départ est présumé. */
function buildPresence(
  resource: ResourceAccumulator,
  lastPastWeek: IsoWeek
): { window: PresenceWindow; departure: PresumedDeparture | null } {
  const startTri = resource.firstTri;
  const lastTri = resource.lastTri;
  const lastWeek = isoWeekOf(parseTri(lastTri)!);
  const gapWeeks = Math.round(
    (mondayOf(lastPastWeek.year, lastPastWeek.week).getTime() -
      mondayOf(lastWeek.year, lastWeek.week).getTime()) /
      WEEK_MS
  );

  let reason: PresumedDeparture['reason'] | null = null;
  if (END_OF_MISSION_PATTERN.test(resource.ressource)) reason = 'end-of-mission';
  else if (gapWeeks >= PRESUMED_DEPARTURE_WEEKS) reason = 'inactivity';

  return {
    window: { startTri, endTri: reason ? lastTri : null },
    departure: reason ? { lastWeekLabel: weekLabel(lastWeek), reason } : null,
  };
}

export function buildTimesheetAnomalies(
  entries: readonly TimesheetEntry[],
  options: TimesheetAnomaliesOptions
): TimesheetAnomaliesResult {
  const weeks = buildColumns(options);
  const weekKeys = new Set(weeks.map((w) => w.key));
  const todayDow = (options.today.getDay() + 6) % 7; // lundi = 0, samedi = 5, dimanche = 6
  const lastPastWeek = isoWeekOf(todayDow >= 5 ? options.today : addDays(options.today, -7));

  // Années civiles couvertes par la période (lundi et dimanche de chaque semaine)
  const coveredYears = new Set<number>();
  for (const w of weeks) {
    coveredYears.add(Number(w.mondayTri.slice(0, 4)));
    coveredYears.add(Number(w.sundayTri.slice(0, 4)));
  }

  const resources = new Map<string, ResourceAccumulator>();
  const loadedYears = new Set<number>();
  for (const entry of entries) {
    if (entry.tri.length === 8) loadedYears.add(Number(entry.tri.slice(0, 4)));
  }
  for (const entry of entries) {
    const date = parseTri(entry.tri);
    if (!date) continue;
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
        inCoveredYears: false,
        firstTri: entry.tri,
        lastTri: entry.tri,
      };
      resources.set(id, resource);
    }

    // La fenêtre de présence est calculée sur toutes les années chargées
    if (entry.tri < resource.firstTri) resource.firstTri = entry.tri;
    if (entry.tri > resource.lastTri) resource.lastTri = entry.tri;

    if (!coveredYears.has(date.getFullYear())) continue;
    resource.inCoveredYears = true;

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

  const population = [...resources.values()].filter((r) => r.inCoveredYears);
  const rows: ResourceAnomalyWeeksRow[] = population.map((resource) => {
    const presence = buildPresence(resource, lastPastWeek);
    const cells = weeks.map((column) =>
      buildCell(column, resource.weeks.get(column.key), presence.window, loadedYears)
    );
    return {
      id: resource.id,
      ressource: resource.ressource,
      typeRessource: resource.typeRessource,
      siteRessource: resource.siteRessource,
      firstTri: resource.firstTri,
      lastTri: resource.lastTri,
      presumedDeparture: presence.departure,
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
