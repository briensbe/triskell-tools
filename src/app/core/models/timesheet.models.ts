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

export type ExportDateOrigin = 'excel' | 'file' | 'import' | 'legacy';

export interface DatasetMetadata {
  fileName: string;
  sheetName: string;
  loadedAt: string;
  exportDate?: string;
  dateOrigin?: ExportDateOrigin;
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

export interface ImportedSource {
  id: string;
  fileName: string;
  sheetName: string;
  exportDate: string;
  dateOrigin: ExportDateOrigin;
  importedAt: string;
  metadata: DatasetMetadata;
  entries: TimesheetEntry[];
}

export interface SourceMergeStats {
  sourceId: string;
  totalRows: number;
  activeRows: number;
  overriddenRows: number;
  fullyOverridden: boolean;
}

export interface MergedSourcesResult {
  entries: TimesheetEntry[];
  sourceStats: Record<string, SourceMergeStats>;
}

/** Construit les métadonnées agrégées pour une liste de lignes de temps. */
export function buildDatasetMetadata(
  fileName: string,
  sheetName: string,
  entries: readonly TimesheetEntry[],
  options?: {
    loadedAt?: string;
    exportDate?: string;
    dateOrigin?: ExportDateOrigin;
  }
): DatasetMetadata {
  const resources = new Set<string>();
  const years = new Set<number>();
  const months = new Set<number>();
  const units = new Set<string>();
  let minTri = '';
  let maxTri = '';
  let minDate = '';
  let maxDate = '';

  for (const entry of entries) {
    if (entry.ressource) resources.add(entry.ressource);
    if (entry.annee) years.add(entry.annee);
    if (entry.mois) months.add(entry.mois);
    if (entry.unite) units.add(entry.unite);
    if (entry.tri) {
      if (!minTri || entry.tri < minTri) {
        minTri = entry.tri;
        minDate = entry.dateDebutConso || entry.tri;
      }
      if (!maxTri || entry.tri > maxTri) {
        maxTri = entry.tri;
        maxDate = entry.dateFinConso || entry.dateDebutConso || entry.tri;
      }
    }
  }

  return {
    fileName,
    sheetName,
    loadedAt: options?.loadedAt ?? new Date().toISOString(),
    exportDate: options?.exportDate,
    dateOrigin: options?.dateOrigin,
    rowCount: entries.length,
    resourceCount: resources.size,
    years: [...years].sort((a, b) => a - b),
    months: [...months].sort((a, b) => a - b),
    minDate,
    maxDate,
    units: [...units].sort((a, b) => a.localeCompare(b, 'fr')),
  };
}

/** Arrondi contrôlé à 4 décimales pour éviter les artefacts binaires IEEE 754. */
export function roundDays(value: number): number {
  return Math.round(value * 10000) / 10000;
}
