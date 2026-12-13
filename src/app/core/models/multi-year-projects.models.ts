import { ActivityCategory } from './analytics.models';

export type MultiYearScope = 'multiYear' | 'all';
export type MultiYearLifecycleFilter = 'ALL' | 'ACTIVE' | 'COMPLETED';
export type ProjectLifecycleStatus = 'active' | 'new' | 'completed';
export type MultiYearChartMode = 'groupedBar' | 'line' | 'stackedBar';
export type MultiYearValueMode = 'days' | 'pct';
export type MultiYearSortDirection = 'asc' | 'desc';
export type MultiYearSortKey =
  | 'label'
  | 'total'
  | 'evolution'
  | 'activeYears'
  | `year:${number}`;

export const DEFAULT_MULTI_YEAR_CATEGORIES: readonly ActivityCategory[] = [
  'lot',
  'evolution',
];

export const MAX_COMPARED_PROJECTS = 8;
export const AUTO_TOP_COMPARED_COUNT = 5;

export interface MultiYearProjectsEntryFilters {
  categories: readonly ActivityCategory[];
  site: string;
  typeRessource: string;
  statutMode: 'ALL' | 'CONSOLIDATED';
}

export interface MultiYearProjectsViewFilters
  extends MultiYearProjectsEntryFilters {
  search: string;
  scope: MultiYearScope;
  lifecycle: MultiYearLifecycleFilter;
}

export interface YearCoverageInfo {
  year: number;
  minMonth: number;
  maxMonth: number;
  monthCount: number;
  isPartial: boolean;
}

export interface HistoricalLabelEntry {
  label: string;
  years: number[];
}

export interface MultiYearProjectRow {
  key: string;
  code: string;
  label: string;
  historicalLabels: HistoricalLabelEntry[];
  category: ActivityCategory;
  dominantParentType: string;
  chantiers: string[];
  parentLabels: string[];
  matchedParentLabels: string[];
  daysByYear: Record<number, number>;
  pctByYear: Record<number, number>;
  totalDays: number;
  activeYears: number[];
  activeYearsCount: number;
  peakYear: number | null;
  peakDays: number;
  evolutionPct: number | null;
  evolutionYears: readonly [number, number] | null;
  lifecycleStatus: ProjectLifecycleStatus;
  interneDays: number;
  externeDays: number;
  externalSharePct: number;
  distinctResourcesCount: number;
}

export interface MultiYearProjectsKpis {
  projectCount: number;
  totalDays: number;
  totalsByYear: Record<number, number>;
  interneDays: number;
  externeDays: number;
  externalSharePct: number;
}

export interface MultiYearProjectsOverview {
  years: number[];
  yearCoverages: YearCoverageInfo[];
  isSingleYearDataset: boolean;
  effectiveScope: MultiYearScope;
  rows: MultiYearProjectRow[];
  kpis: MultiYearProjectsKpis;
  maxCellDays: number;
  availableSites: string[];
  availableResourceTypes: string[];
}

export interface MultiYearProjectBreakdownItem {
  key: string;
  code: string;
  label: string;
  chantier: string;
  typeParentDirect: string;
  daysByYear: Record<number, number>;
  totalDays: number;
  sharePct: number;
}

export interface MultiYearProjectContributorItem {
  key: string;
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  daysByYear: Record<number, number>;
  totalDays: number;
  sharePct: number;
}

export interface MultiYearProjectDetail {
  projectKey: string;
  years: number[];
  totalDays: number;
  parents: MultiYearProjectBreakdownItem[];
  contributors: MultiYearProjectContributorItem[];
}

export type MultiYearFocusAxis = 'parents' | 'contributors';

export type MultiYearFocusSortKey =
  | 'label'
  | 'total'
  | 'share'
  | 'evolution'
  | 'activeYears'
  | `year:${number}`;

export interface MultiYearFocusFilters {
  axis: MultiYearFocusAxis;
  search: string;
  lifecycle: MultiYearLifecycleFilter;
  chantier: string;
}

export interface MultiYearFocusItemRow {
  key: string;
  code: string;
  label: string;
  subtitle: string;
  badgeLabel: string;
  chantier: string;
  daysByYear: Record<number, number>;
  pctByYear: Record<number, number>;
  totalDays: number;
  shareOfActivityPct: number;
  activeYears: number[];
  activeYearsCount: number;
  peakDays: number;
  evolutionPct: number | null;
  evolutionYears: readonly [number, number] | null;
  lifecycleStatus: ProjectLifecycleStatus;
}

export interface MultiYearFocusOverview {
  projectKey: string;
  axis: MultiYearFocusAxis;
  years: number[];
  items: MultiYearFocusItemRow[];
  totalsByYear: Record<number, number>;
  totalDays: number;
  activityTotalDays: number;
  totalParentsCount: number;
  totalContributorsCount: number;
  availableChantiers: string[];
}
