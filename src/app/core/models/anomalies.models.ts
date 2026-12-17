export const EXPECTED_WEEK_DAYS = 5;

/** Semaines passées consécutives sans saisie au-delà desquelles un départ est présumé. */
export const PRESUMED_DEPARTURE_WEEKS = 4;

/**
 * Évaluation d'une semaine : `ok`/`anomaly` pour une semaine passée, `absent` si elle est
 * entièrement hors de la fenêtre de présence, sinon `current` ou `future`
 * (une semaine `future` avec des saisies partielles est une `anomaly` incomplète).
 */
export type AnomalyWeekState = 'ok' | 'anomaly' | 'absent' | 'current' | 'future';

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
  inPresence: boolean;
  /** Jour d'une année civile absente des données chargées : exclu des jours attendus. */
  outOfExport?: boolean;
}

export interface ResourceWeekCell {
  weekKey: string;
  state: AnomalyWeekState;
  totalDays: number;
  /** Jours ouvrés de la semaine compris dans la fenêtre de présence. */
  expectedDays: number;
  incomplete: boolean;
  unsubmitted: boolean;
  /** Lundi à vendredi, dans l'ordre. */
  days: AnomalyDayDetail[];
}

export interface PresumedDeparture {
  lastWeekLabel: string; // S44 2026
  reason: 'inactivity' | 'end-of-mission';
}

export interface ResourceAnomalyWeeksRow {
  id: string;
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  /** Première et dernière saisie (YYYYMMDD) dans l'unité, toutes années chargées. */
  firstTri: string;
  lastTri: string;
  presumedDeparture: PresumedDeparture | null;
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
