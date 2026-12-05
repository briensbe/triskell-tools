export type FeuilleTempsLevel =
  | 'unite'
  | 'activiteRacine'
  | 'parentDirect'
  | 'contribution'
  | 'ressource'
  | 'tache';

export interface FeuilleTempsDateColumn {
  tri: string;
  label: string;
  mois: number;
  annee: number;
}

export interface FeuilleTempsTreeNode {
  id: string;
  level: FeuilleTempsLevel;
  depth: number;
  label: string;
  codeActiviteRacine: string;
  valuesByTri: Record<string, number>;
  total: number;
  children: FeuilleTempsTreeNode[];
}

export interface FeuilleTempsFilters {
  statut: string; // 'ALL' | 'CONSOLIDATED' | statut précis
  mois: number | null; // null = toute l'année
  search: string;
}

export interface FeuilleTempsResult {
  dateColumns: FeuilleTempsDateColumn[];
  roots: FeuilleTempsTreeNode[];
  columnTotals: Record<string, number>;
  grandTotal: number;
  availableMonths: number[];
  availableStatuses: string[];
}

export interface CdgEsnFilters {
  typeRessource: string; // 'ALL' | 'Externe' | 'Interne'
  ressource: string; // 'ALL' | nom
  activiteRacine: string; // 'ALL' | nom
  excludeNonProductive: boolean;
  etpDivisor: number;
}

export interface CdgEsnRow {
  dpt: string;
  unite: string;
  months: Record<number, number>;
  total: number;
  etpMonths: Record<number, number>;
  etpTotal: number;
}

export interface CdgEsnResult {
  months: number[];
  rows: CdgEsnRow[];
  totalByMonth: Record<number, number>;
  grandTotal: number;
  etpTotalByMonth: Record<number, number>;
  etpGrandTotal: number;
  availableResources: string[];
  availableRootActivities: string[];
  availableResourceTypes: string[];
}

export interface SyntheseRessourceFilters {
  search: string;
  typeRessource: string; // 'ALL' | 'Interne' | 'Externe'
  site: string; // 'ALL' | site
}

export interface SyntheseRessourceRow {
  unite: string;
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  byMonthStatus: Record<number, Record<string, number>>;
  monthTotals: Record<number, number>;
  grandTotal: number;
}

export interface SyntheseRessourceMonthGroup {
  mois: number;
  statuses: string[];
}

export interface SyntheseRessourceResult {
  monthGroups: SyntheseRessourceMonthGroup[];
  rows: SyntheseRessourceRow[];
  totalByMonthStatus: Record<number, Record<string, number>>;
  totalByMonth: Record<number, number>;
  grandTotal: number;
  availableSites: string[];
  availableResourceTypes: string[];
}

export interface SyntheseSiteFilters {
  search: string;
  parentTypes: string[]; // vide = tous
}

export interface SyntheseSiteRow {
  unite: string;
  codeActiviteRacine: string;
  activiteRacine: string;
  codeParentDirect: string;
  libelleParentDirect: string;
  typeParentDirect: string;
  months: Record<number, number>;
  total: number;
}

export interface SyntheseSiteResult {
  months: number[];
  rows: SyntheseSiteRow[];
  totalByMonth: Record<number, number>;
  grandTotal: number;
  availableParentTypes: string[];
}
