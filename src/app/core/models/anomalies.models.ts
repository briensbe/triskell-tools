export const EXPECTED_WEEK_DAYS = 5;

/** Évaluation d'une semaine : `ok`/`anomaly` pour une semaine passée, sinon `current` ou `future`. */
export type AnomalyWeekState = 'ok' | 'anomaly' | 'current' | 'future';

export type AnomalyWeekTiming = 'past' | 'current' | 'future';

export interface AnomalyWeekColumn {
  key: string; // 2026-W47
  year: number;
  week: number;
  label: string; // S47 2026
  mondayTri: string;
  fridayTri: string;
  sundayTri: string;
  timing: AnomalyWeekTiming;
}

export interface AnomalyDayDetail {
  tri: string;
  totalDays: number;
  statuses: string[];
  hasUnsubmitted: boolean;
}

export interface ResourceWeekCell {
  weekKey: string;
  state: AnomalyWeekState;
  totalDays: number;
  incomplete: boolean;
  unsubmitted: boolean;
  /** Lundi à vendredi, dans l'ordre. */
  days: AnomalyDayDetail[];
}

export interface ResourceAnomalyWeeksRow {
  id: string;
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  cells: ResourceWeekCell[];
  anomalyWeeksCount: number;
  incompleteWeeksCount: number;
  unsubmittedWeeksCount: number;
}

export interface TimesheetAnomaliesResult {
  weeks: AnomalyWeekColumn[];
  rows: ResourceAnomalyWeeksRow[];
  populationSize: number;
  resourcesInAnomaly: number;
}
