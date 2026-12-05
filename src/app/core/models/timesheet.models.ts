export type ResourceType = 'Interne' | 'Externe' | (string & {});

export type TimesheetStatus =
  | 'Submitted'
  | 'Re-Submitted'
  | 'Booked'
  | 'Changed'
  | (string & {});

export type ParentDirectType =
  | 'Lot'
  | 'Evolution'
  | 'Maintenance'
  | 'Activité Récurrente'
  | 'Activité Non Productive'
  | (string & {});

export const KNOWN_TIMESHEET_STATUSES = [
  'Submitted',
  'Re-Submitted',
  'Booked',
  'Changed',
] as const;

export const CONSOLIDATED_TIMESHEET_STATUSES = new Set<string>([
  'Submitted',
  'Re-Submitted',
]);

export const KNOWN_PARENT_TYPES = [
  'Lot',
  'Evolution',
  'Maintenance',
  'Activité Récurrente',
  'Activité Non Productive',
] as const;

export interface TimesheetEntry {
  idRessource: string;
  typeRessource: ResourceType;
  ressource: string;
  siteRessource: string;
  idTache: string;
  tache: string;
  tri: string;
  mois: number;
  tempsSaisi: number;
  statutFeuilleTemps: TimesheetStatus;
  unite: string;
  dpt: string;
  codeContribution: string;
  libelleContribution: string;
  chantier: string;
  codeParentDirect: string;
  libelleParentDirect: string;
  typeParentDirect: ParentDirectType;
  codeActiviteRacine: string;
  activiteRacine: string;
  annee: number;
  dateDebutConso: string;
  dateFinConso: string;
  periode: string;
}

export interface DatasetMetadata {
  fileName: string;
  sheetName: string;
  loadedAt: string;
  rowCount: number;
  resourceCount: number;
  years: number[];
  months: number[];
  minDate: string;
  maxDate: string;
  units: string[];
}

export interface TimesheetDataset {
  metadata: DatasetMetadata;
  entries: TimesheetEntry[];
}

/** Arrondi contrôlé à 4 décimales pour éviter les artefacts binaires IEEE 754. */
export function roundDays(value: number): number {
  return Math.round(value * 10000) / 10000;
}
