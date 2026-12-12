import {
  ActivityMixBreakdown,
  MonthlyCategorySeries,
  MonthlyInternalExternalSeries,
} from './analytics.models';

export type ExplorerMode = 'drilldown' | 'compare';

export type DrilldownEntryDimension = 'activiteRacine' | 'chantier';

export type DrilldownLevel =
  | 'chantier'
  | 'activiteRacine'
  | 'parentDirect'
  | 'contribution'
  | 'tache'
  | 'ressource';

export type DrilldownColorBy = 'category' | 'resourceType';

export interface ExplorerFilters {
  mois: number | null;
  site: string;
  typeRessource: string;
  statutMode: 'ALL' | 'CONSOLIDATED';
  excludeNonProductive: boolean;
}

export interface DrilldownPathStep {
  level: DrilldownLevel;
  value: string;
}

export interface DrilldownNodeKpis {
  totalDays: number;
  parentDays: number;
  scopeTotalDays: number;
  shareOfParentPct: number;
  shareOfScopePct: number;
  buildDays: number;
  buildSharePct: number;
  runAndRecurrentDays: number;
  runAndRecurrentSharePct: number;
  externalDays: number;
  externalSharePct: number;
  externalEtp: number;
  distinctResourcesCount: number;
}

export interface DrilldownChildItem {
  value: string;
  code: string;
  totalDays: number;
  shareOfNodePct: number;
  byCategory: ActivityMixBreakdown;
  interneDays: number;
  externeDays: number;
  buildSharePct: number;
  externalSharePct: number;
  distinctResourcesCount: number;
  canDrillFurther: boolean;
}

export interface ActivityDrilldownResult {
  entryDimension: DrilldownEntryDimension;
  path: DrilldownPathStep[];
  currentLevel: DrilldownLevel | null;
  childLevel: DrilldownLevel | null;
  nodeNotFound: boolean;
  kpis: DrilldownNodeKpis;
  children: DrilldownChildItem[];
  monthlyByCategory: MonthlyCategorySeries;
  monthlyInternalExternal: MonthlyInternalExternalSeries;
  availableMonths: number[];
  availableSites: string[];
  availableResourceTypes: string[];
}

export type ComparisonPrimaryDimension =
  | 'activiteRacine'
  | 'chantier'
  | 'parentDirect'
  | 'site'
  | 'unite'
  | 'ressource';

export type ComparisonSecondaryDimension =
  | 'typeActivite'
  | 'typeRessource'
  | 'site'
  | 'unite'
  | 'mois'
  | 'chantier';

export type ComparisonScopeLimit = 'top10' | 'top20' | 'all';

export type ComparisonScale = 'days' | 'pct';

export interface DimensionComparisonConfig {
  primaryDimension: ComparisonPrimaryDimension;
  secondaryDimension: ComparisonSecondaryDimension;
  scopeLimit: ComparisonScopeLimit;
  selectedPrimaryValues: readonly string[];
  maxColumns?: number;
}

export interface ComparisonColumn {
  key: string;
  label: string;
  totalDays: number;
  isOther?: boolean;
}

export interface ComparisonRow {
  value: string;
  code: string;
  totalDays: number;
  shareOfTotalPct: number;
  cellsDays: Record<string, number>;
  cellsPct: Record<string, number>;
  canDecompose: boolean;
}

export interface DimensionComparisonResult {
  primaryDimension: ComparisonPrimaryDimension;
  secondaryDimension: ComparisonSecondaryDimension;
  columns: ComparisonColumn[];
  rows: ComparisonRow[];
  grandTotalDays: number;
  maxCellDays: number;
  totalPrimaryCount: number;
  availablePrimaryValues: Array<{ value: string; totalDays: number }>;
  availableMonths: number[];
  availableSites: string[];
  availableResourceTypes: string[];
}
