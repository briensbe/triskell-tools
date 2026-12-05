import {
  ActivityCategory,
  ActivityMixBreakdown,
  CONSOLIDATED_TIMESHEET_STATUSES,
  DashboardAnalyticsResult,
  DashboardFilters,
  MonthlyCategorySeries,
  MonthlyInternalExternalSeries,
  ResourceAnomalyRow,
  TimesheetEntry,
  TopConsumerItem,
  roundDays,
} from '../models';
import { DEFAULT_ETP_DIVISOR } from './cdg-suivi-esn.aggregator';

const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function classifyActivityCategory(
  typeParentDirect: string
): ActivityCategory {
  switch (typeParentDirect) {
    case 'Lot':
      return 'lot';
    case 'Evolution':
      return 'evolution';
    case 'Maintenance':
      return 'maintenance';
    case 'Activité Non Productive':
      return 'nonProductive';
    default:
      return 'recurrente';
  }
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export function buildDashboardAnalytics(
  entries: readonly TimesheetEntry[],
  filters: DashboardFilters
): DashboardAnalyticsResult {
  const monthsSet = new Set<number>();
  const sitesSet = new Set<string>();
  const typesSet = new Set<string>();

  for (const e of entries) {
    if (e.mois >= 1 && e.mois <= 12) monthsSet.add(e.mois);
    if (e.siteRessource) sitesSet.add(e.siteRessource);
    if (e.typeRessource) typesSet.add(e.typeRessource);
  }

  // Filtrage périmètre (période, site, type de ressource) pour le radar d'anomalies
  const scopedEntries: TimesheetEntry[] = [];
  for (const e of entries) {
    if (filters.mois !== null && e.mois !== filters.mois) continue;
    if (filters.site !== 'ALL' && e.siteRessource !== filters.site) continue;
    if (
      filters.typeRessource !== 'ALL' &&
      e.typeRessource !== filters.typeRessource
    ) {
      continue;
    }
    scopedEntries.push(e);
  }

  // Calcul des anomalies sur le périmètre (indépendamment du filtre statut consolidé)
  const anomalyByRes = new Map<
    string,
    {
      ressource: string;
      typeRessource: string;
      siteRessource: string;
      unconsolidatedDays: number;
      dayTotals: Map<string, number>;
    }
  >();

  let totalUnconsolidatedDays = 0;
  for (const e of scopedEntries) {
    let rec = anomalyByRes.get(e.ressource);
    if (!rec) {
      rec = {
        ressource: e.ressource || '(vide)',
        typeRessource: e.typeRessource,
        siteRessource: e.siteRessource,
        unconsolidatedDays: 0,
        dayTotals: new Map(),
      };
      anomalyByRes.set(e.ressource, rec);
    }

    if (!CONSOLIDATED_TIMESHEET_STATUSES.has(e.statutFeuilleTemps)) {
      rec.unconsolidatedDays = roundDays(rec.unconsolidatedDays + e.tempsSaisi);
      totalUnconsolidatedDays = roundDays(totalUnconsolidatedDays + e.tempsSaisi);
    }

    const tri = e.tri || e.dateDebutConso;
    rec.dayTotals.set(tri, roundDays((rec.dayTotals.get(tri) ?? 0) + e.tempsSaisi));
  }

  const anomalies: ResourceAnomalyRow[] = [];
  let incompleteDaysCount = 0;
  let overbookedDaysCount = 0;

  for (const rec of anomalyByRes.values()) {
    let inc = 0;
    let over = 0;
    for (const total of rec.dayTotals.values()) {
      if (total > 0 && total < 0.999) inc++;
      else if (total > 1.001) over++;
    }
    incompleteDaysCount += inc;
    overbookedDaysCount += over;

    if (rec.unconsolidatedDays > 0 || inc > 0 || over > 0) {
      anomalies.push({
        ressource: rec.ressource,
        typeRessource: rec.typeRessource,
        siteRessource: rec.siteRessource,
        unconsolidatedDays: rec.unconsolidatedDays,
        incompleteDaysCount: inc,
        overbookedDaysCount: over,
      });
    }
  }

  anomalies.sort(
    (a, b) =>
      b.unconsolidatedDays - a.unconsolidatedDays ||
      b.incompleteDaysCount + b.overbookedDaysCount -
        (a.incompleteDaysCount + a.overbookedDaysCount) ||
      a.ressource.localeCompare(b.ressource, 'fr')
  );

  // Filtrage final pour KPIs et graphiques (incluant statutMode et exclusion Non productif)
  const chartEntries = scopedEntries.filter((e) => {
    if (
      filters.statutMode === 'CONSOLIDATED' &&
      !CONSOLIDATED_TIMESHEET_STATUSES.has(e.statutFeuilleTemps)
    ) {
      return false;
    }
    if (
      filters.excludeNonProductive &&
      classifyActivityCategory(e.typeParentDirect) === 'nonProductive'
    ) {
      return false;
    }
    return true;
  });

  const monthlyByCategory: MonthlyCategorySeries = {
    months: ALL_MONTHS,
    lot: ALL_MONTHS.map(() => 0),
    evolution: ALL_MONTHS.map(() => 0),
    maintenance: ALL_MONTHS.map(() => 0),
    recurrente: ALL_MONTHS.map(() => 0),
    nonProductive: ALL_MONTHS.map(() => 0),
  };

  const monthlyInternalExternal: MonthlyInternalExternalSeries = {
    months: ALL_MONTHS,
    interne: ALL_MONTHS.map(() => 0),
    externe: ALL_MONTHS.map(() => 0),
  };

  const activityMix: ActivityMixBreakdown = {
    lot: 0,
    evolution: 0,
    maintenance: 0,
    recurrente: 0,
    nonProductive: 0,
  };

  const topMap = new Map<string, { label: string; code: string; days: number }>();

  let totalAllDays = 0;
  let totalProductiveAndRecurrentDays = 0;
  let externalProductiveDays = 0;
  let externalAllDays = 0;

  for (const e of chartEntries) {
    const days = e.tempsSaisi;
    const cat = classifyActivityCategory(e.typeParentDirect);
    const mIdx = e.mois - 1;

    totalAllDays = roundDays(totalAllDays + days);
    activityMix[cat] = roundDays(activityMix[cat] + days);

    if (mIdx >= 0 && mIdx < 12) {
      monthlyByCategory[cat][mIdx] = roundDays(
        monthlyByCategory[cat][mIdx] + days
      );
      if (e.typeRessource === 'Externe') {
        monthlyInternalExternal.externe[mIdx] = roundDays(
          monthlyInternalExternal.externe[mIdx] + days
        );
      } else {
        monthlyInternalExternal.interne[mIdx] = roundDays(
          monthlyInternalExternal.interne[mIdx] + days
        );
      }
    }

    if (e.typeRessource === 'Externe') {
      externalAllDays = roundDays(externalAllDays + days);
    }

    if (cat !== 'nonProductive') {
      totalProductiveAndRecurrentDays = roundDays(
        totalProductiveAndRecurrentDays + days
      );
      if (e.typeRessource === 'Externe') {
        externalProductiveDays = roundDays(externalProductiveDays + days);
      }

      const topLabel =
        filters.topDimension === 'chantier'
          ? e.chantier || '(Hors chantier)'
          : e.activiteRacine || '(Sans activité)';
      const topCode =
        filters.topDimension === 'chantier' ? '' : e.codeActiviteRacine;

      const existing = topMap.get(topLabel);
      if (existing) {
        existing.days = roundDays(existing.days + days);
      } else {
        topMap.set(topLabel, { label: topLabel, code: topCode, days });
      }
    }
  }

  const buildDays = roundDays(activityMix.lot + activityMix.evolution);
  const runAndRecurrentDays = roundDays(
    activityMix.maintenance + activityMix.recurrente
  );

  const topConsumers: TopConsumerItem[] = [...topMap.values()]
    .sort((a, b) => b.days - a.days || a.label.localeCompare(b.label, 'fr'))
    .slice(0, 10)
    .map((item) => ({
      ...item,
      sharePct: pct(item.days, totalProductiveAndRecurrentDays),
    }));

  return {
    kpis: {
      totalProductiveAndRecurrentDays,
      totalAllDays,
      buildDays,
      buildSharePct: pct(buildDays, totalProductiveAndRecurrentDays),
      runAndRecurrentDays,
      runAndRecurrentSharePct: pct(
        runAndRecurrentDays,
        totalProductiveAndRecurrentDays
      ),
      externalDays: externalProductiveDays,
      externalSharePct: pct(externalAllDays, totalAllDays),
      externalEtp: roundDays(externalProductiveDays / DEFAULT_ETP_DIVISOR),
      unconsolidatedDays: totalUnconsolidatedDays,
      incompleteDaysCount,
      overbookedDaysCount,
      totalAnomalyAlerts: anomalies.length,
    },
    monthlyByCategory,
    activityMix,
    topConsumers,
    monthlyInternalExternal,
    anomalies,
    availableMonths: [...monthsSet].sort((a, b) => a - b),
    availableSites: [...sitesSet].sort((a, b) => a.localeCompare(b, 'fr')),
    availableResourceTypes: [...typesSet].sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
  };
}
