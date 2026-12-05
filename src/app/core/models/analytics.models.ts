export type ActivityCategory =
  | 'lot'
  | 'evolution'
  | 'maintenance'
  | 'recurrente'
  | 'nonProductive';

export type TopConsumersDimension = 'activiteRacine' | 'chantier';

export interface DashboardFilters {
  mois: number | null; // null = toute l'année
  site: string; // 'ALL' | site
  typeRessource: string; // 'ALL' | 'Interne' | 'Externe'
  statutMode: 'ALL' | 'CONSOLIDATED';
  topDimension: TopConsumersDimension;
  excludeNonProductive?: boolean;
}

export interface DashboardKpis {
  totalProductiveAndRecurrentDays: number;
  totalAllDays: number;
  buildDays: number;
  buildSharePct: number;
  runAndRecurrentDays: number;
  runAndRecurrentSharePct: number;
  externalDays: number;
  externalSharePct: number;
  externalEtp: number;
  unconsolidatedDays: number;
  incompleteDaysCount: number;
  overbookedDaysCount: number;
  totalAnomalyAlerts: number;
}

export interface MonthlyCategorySeries {
  months: number[];
  lot: number[];
  evolution: number[];
  maintenance: number[];
  recurrente: number[];
  nonProductive: number[];
}

export interface ActivityMixBreakdown {
  lot: number;
  evolution: number;
  maintenance: number;
  recurrente: number;
  nonProductive: number;
}

export interface TopConsumerItem {
  label: string;
  code: string;
  days: number;
  sharePct: number;
}

export interface MonthlyInternalExternalSeries {
  months: number[];
  interne: number[];
  externe: number[];
}

export interface ResourceAnomalyRow {
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  unconsolidatedDays: number;
  incompleteDaysCount: number;
  overbookedDaysCount: number;
}

export interface DashboardAnalyticsResult {
  kpis: DashboardKpis;
  monthlyByCategory: MonthlyCategorySeries;
  activityMix: ActivityMixBreakdown;
  topConsumers: TopConsumerItem[];
  monthlyInternalExternal: MonthlyInternalExternalSeries;
  anomalies: ResourceAnomalyRow[];
  availableMonths: number[];
  availableSites: string[];
  availableResourceTypes: string[];
}

export type CalendarDayState =
  | 'ok'
  | 'absence'
  | 'incomplete'
  | 'unconsolidated'
  | 'empty';

export interface CalendarDayTaskDetail {
  activiteRacine: string;
  libelleParentDirect: string;
  tache: string;
  typeParentDirect: string;
  statutFeuilleTemps: string;
  tempsSaisi: number;
}

export interface CalendarDayCell {
  dateIso: string; // YYYY-MM-DD
  tri: string; // YYYYMMDD
  dayOfMonth: number;
  inCurrentMonth: boolean;
  isWeekend: boolean;
  totalDays: number;
  state: CalendarDayState;
  tasks: CalendarDayTaskDetail[];
}

export interface DeveloperTopContribution {
  activiteRacine: string;
  codeActiviteRacine: string;
  tache: string;
  typeParentDirect: string;
  days: number;
  sharePct: number;
}

export interface DeveloperKpis {
  totalDays: number;
  productiveDays: number;
  buildDays: number;
  buildSharePct: number;
  distinctActivitiesCount: number;
  distinctTasksCount: number;
  unconsolidatedDays: number;
  incompleteDaysCount: number;
  daysToRegularize: number;
}

export interface DeveloperWorkspaceFilters {
  ressource: string;
  mois: number | null; // null = année complète pour KPIs/top ; calendrier affiche calendarMonth
  calendarYear: number;
  calendarMonth: number;
  excludeNonProductive?: boolean;
}

export interface DeveloperWorkspaceResult {
  kpis: DeveloperKpis;
  monthlyByCategory: MonthlyCategorySeries;
  calendarDays: CalendarDayCell[];
  topContributions: DeveloperTopContribution[];
  availableResources: string[];
  availableMonths: number[];
  availableYears: number[];
}
