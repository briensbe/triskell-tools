import {
  ActivityCategory,
  ActivityDrilldownResult,
  ActivityMixBreakdown,
  CONSOLIDATED_TIMESHEET_STATUSES,
  ComparisonColumn,
  ComparisonPrimaryDimension,
  ComparisonRow,
  ComparisonSecondaryDimension,
  DimensionComparisonConfig,
  DimensionComparisonResult,
  DrilldownChildItem,
  DrilldownEntryDimension,
  DrilldownLevel,
  DrilldownPathStep,
  ExplorerFilters,
  MonthlyCategorySeries,
  MonthlyInternalExternalSeries,
  TimesheetEntry,
  roundDays,
} from '../models';
import { MONTH_SHORT_LABELS } from '../utils/format.utils';
import { classifyActivityCategory } from './analytics-dashboard.aggregator';
import { DEFAULT_ETP_DIVISOR } from './cdg-suivi-esn.aggregator';

const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const EMPTY_ACTIVITY_LABEL = '(Sans activité)';
export const EMPTY_CHANTIER_LABEL = '(Hors chantier)';
export const EMPTY_GENERIC_LABEL = '(vide)';
export const OTHER_COLUMN_KEY = '__OTHER__';
export const OTHER_COLUMN_LABEL = 'Autres';
export const DEFAULT_MAX_COMPARISON_COLUMNS = 10;

export const DRILLDOWN_HIERARCHIES: Record<
  DrilldownEntryDimension,
  readonly DrilldownLevel[]
> = {
  activiteRacine: [
    'activiteRacine',
    'parentDirect',
    'contribution',
    'tache',
    'ressource',
  ],
  chantier: [
    'chantier',
    'activiteRacine',
    'parentDirect',
    'contribution',
    'tache',
    'ressource',
  ],
};

const CATEGORY_ORDER: readonly ActivityCategory[] = [
  'lot',
  'evolution',
  'maintenance',
  'recurrente',
  'nonProductive',
];

const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  lot: 'Lot',
  evolution: 'Évolution',
  maintenance: 'Maintenance',
  recurrente: 'Récurrent',
  nonProductive: 'Non productif',
};

const RESOURCE_TYPE_ORDER = ['Interne', 'Externe'] as const;

const RESOURCE_TYPE_LABELS: Record<string, string> = {
  Interne: 'Interne',
  Externe: 'Externe (ESN)',
};

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function createEmptyMix(): ActivityMixBreakdown {
  return {
    lot: 0,
    evolution: 0,
    maintenance: 0,
    recurrente: 0,
    nonProductive: 0,
  };
}

function createEmptyMonthlyCategory(): MonthlyCategorySeries {
  return {
    months: ALL_MONTHS,
    lot: ALL_MONTHS.map(() => 0),
    evolution: ALL_MONTHS.map(() => 0),
    maintenance: ALL_MONTHS.map(() => 0),
    recurrente: ALL_MONTHS.map(() => 0),
    nonProductive: ALL_MONTHS.map(() => 0),
  };
}

function createEmptyMonthlyInternalExternal(): MonthlyInternalExternalSeries {
  return {
    months: ALL_MONTHS,
    interne: ALL_MONTHS.map(() => 0),
    externe: ALL_MONTHS.map(() => 0),
  };
}

export function extractDrilldownLevelValue(
  entry: TimesheetEntry,
  level: DrilldownLevel
): string {
  switch (level) {
    case 'chantier':
      return entry.chantier || EMPTY_CHANTIER_LABEL;
    case 'activiteRacine':
      return entry.activiteRacine || EMPTY_ACTIVITY_LABEL;
    case 'parentDirect':
      return entry.libelleParentDirect || EMPTY_GENERIC_LABEL;
    case 'contribution':
      return entry.libelleContribution || EMPTY_GENERIC_LABEL;
    case 'tache':
      return entry.tache || EMPTY_GENERIC_LABEL;
    case 'ressource':
      return entry.ressource || EMPTY_GENERIC_LABEL;
  }
}

function extractDrilldownLevelCode(
  entry: TimesheetEntry,
  level: DrilldownLevel
): string {
  switch (level) {
    case 'activiteRacine':
      return entry.codeActiviteRacine;
    case 'parentDirect':
      return entry.codeParentDirect;
    case 'contribution':
      return entry.codeContribution;
    case 'tache':
      return entry.idTache;
    case 'ressource':
      return entry.idRessource;
    case 'chantier':
      return '';
  }
}

function extractPrimaryDimensionValue(
  entry: TimesheetEntry,
  dim: ComparisonPrimaryDimension
): string {
  switch (dim) {
    case 'activiteRacine':
      return entry.activiteRacine || EMPTY_ACTIVITY_LABEL;
    case 'chantier':
      return entry.chantier || EMPTY_CHANTIER_LABEL;
    case 'parentDirect':
      return entry.libelleParentDirect || EMPTY_GENERIC_LABEL;
    case 'site':
      return entry.siteRessource || EMPTY_GENERIC_LABEL;
    case 'unite':
      return entry.unite || EMPTY_GENERIC_LABEL;
    case 'ressource':
      return entry.ressource || EMPTY_GENERIC_LABEL;
  }
}

function extractPrimaryDimensionCode(
  entry: TimesheetEntry,
  dim: ComparisonPrimaryDimension
): string {
  switch (dim) {
    case 'activiteRacine':
      return entry.codeActiviteRacine;
    case 'parentDirect':
      return entry.codeParentDirect;
    case 'ressource':
      return entry.idRessource;
    default:
      return '';
  }
}

function extractSecondaryDimension(
  entry: TimesheetEntry,
  dim: ComparisonSecondaryDimension
): { key: string; label: string } {
  switch (dim) {
    case 'typeActivite': {
      const cat = classifyActivityCategory(entry.typeParentDirect);
      return { key: cat, label: CATEGORY_LABELS[cat] };
    }
    case 'typeRessource': {
      const key = entry.typeRessource === 'Externe' ? 'Externe' : 'Interne';
      return { key, label: RESOURCE_TYPE_LABELS[key] };
    }
    case 'mois': {
      const m = entry.mois;
      return {
        key: String(m),
        label: MONTH_SHORT_LABELS[m] ?? `M${m}`,
      };
    }
    case 'site': {
      const val = entry.siteRessource || EMPTY_GENERIC_LABEL;
      return { key: val, label: val };
    }
    case 'unite': {
      const val = entry.unite || EMPTY_GENERIC_LABEL;
      return { key: val, label: val };
    }
    case 'chantier': {
      const val = entry.chantier || EMPTY_CHANTIER_LABEL;
      return { key: val, label: val };
    }
  }
}

interface FilteredScope {
  filteredEntries: TimesheetEntry[];
  availableMonths: number[];
  availableSites: string[];
  availableResourceTypes: string[];
}

function filterExplorerEntries(
  entries: readonly TimesheetEntry[],
  filters: ExplorerFilters
): FilteredScope {
  const monthsSet = new Set<number>();
  const sitesSet = new Set<string>();
  const typesSet = new Set<string>();

  for (const e of entries) {
    if (e.mois >= 1 && e.mois <= 12) monthsSet.add(e.mois);
    if (e.siteRessource) sitesSet.add(e.siteRessource);
    if (e.typeRessource) typesSet.add(e.typeRessource);
  }

  const filteredEntries: TimesheetEntry[] = [];
  for (const e of entries) {
    if (filters.mois !== null && e.mois !== filters.mois) continue;
    if (filters.site !== 'ALL' && e.siteRessource !== filters.site) continue;
    if (
      filters.typeRessource !== 'ALL' &&
      e.typeRessource !== filters.typeRessource
    ) {
      continue;
    }
    if (
      filters.statutMode === 'CONSOLIDATED' &&
      !CONSOLIDATED_TIMESHEET_STATUSES.has(e.statutFeuilleTemps)
    ) {
      continue;
    }
    if (
      filters.excludeNonProductive &&
      classifyActivityCategory(e.typeParentDirect) === 'nonProductive'
    ) {
      continue;
    }
    filteredEntries.push(e);
  }

  return {
    filteredEntries,
    availableMonths: [...monthsSet].sort((a, b) => a - b),
    availableSites: [...sitesSet].sort((a, b) => a.localeCompare(b, 'fr')),
    availableResourceTypes: [...typesSet].sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
  };
}

/** Garantit que l'axe de comparaison diffère toujours de l'axe principal. */
export function resolveDistinctSecondaryDimension(
  primary: ComparisonPrimaryDimension,
  secondary: ComparisonSecondaryDimension
): ComparisonSecondaryDimension {
  if ((primary as string) === (secondary as string)) {
    return 'typeActivite';
  }
  return secondary;
}

export function buildActivityDrilldown(
  entries: readonly TimesheetEntry[],
  filters: ExplorerFilters,
  rawPathValues: readonly string[],
  entryDimension: DrilldownEntryDimension
): ActivityDrilldownResult {
  const {
    filteredEntries,
    availableMonths,
    availableSites,
    availableResourceTypes,
  } = filterExplorerEntries(entries, filters);

  const hierarchy = DRILLDOWN_HIERARCHIES[entryDimension];
  const clampedValues = rawPathValues.slice(0, hierarchy.length);
  const path: DrilldownPathStep[] = clampedValues.map((value, idx) => ({
    level: hierarchy[idx],
    value,
  }));

  let scopeTotalDays = 0;
  for (const e of filteredEntries) {
    scopeTotalDays = roundDays(scopeTotalDays + e.tempsSaisi);
  }

  let parentEntries = filteredEntries;
  let nodeEntries = filteredEntries;

  for (let i = 0; i < path.length; i++) {
    const step = path[i];
    if (i === path.length - 1) {
      parentEntries = nodeEntries;
    }
    nodeEntries = nodeEntries.filter(
      (e) => extractDrilldownLevelValue(e, step.level) === step.value
    );
  }

  let parentDays = 0;
  for (const e of parentEntries) {
    parentDays = roundDays(parentDays + e.tempsSaisi);
  }

  const currentLevel: DrilldownLevel | null =
    path.length > 0 ? path[path.length - 1].level : null;
  const childLevel: DrilldownLevel | null =
    path.length < hierarchy.length ? hierarchy[path.length] : null;
  const nodeNotFound = path.length > 0 && nodeEntries.length === 0;

  const monthlyByCategory = createEmptyMonthlyCategory();
  const monthlyInternalExternal = createEmptyMonthlyInternalExternal();
  const nodeMix = createEmptyMix();
  const nodeResources = new Set<string>();

  let totalDays = 0;
  let totalProductiveAndRecurrentDays = 0;
  let externalAllDays = 0;
  let externalProductiveDays = 0;

  interface ChildAccumulator {
    value: string;
    code: string;
    totalDays: number;
    byCategory: ActivityMixBreakdown;
    interneDays: number;
    externeDays: number;
    resources: Set<string>;
  }

  const childrenMap = new Map<string, ChildAccumulator>();

  for (const e of nodeEntries) {
    const days = e.tempsSaisi;
    const cat = classifyActivityCategory(e.typeParentDirect);
    const isExternal = e.typeRessource === 'Externe';
    const resourceKey = e.idRessource || e.ressource || EMPTY_GENERIC_LABEL;

    totalDays = roundDays(totalDays + days);
    nodeMix[cat] = roundDays(nodeMix[cat] + days);
    nodeResources.add(resourceKey);

    if (isExternal) {
      externalAllDays = roundDays(externalAllDays + days);
    }
    if (cat !== 'nonProductive') {
      totalProductiveAndRecurrentDays = roundDays(
        totalProductiveAndRecurrentDays + days
      );
      if (isExternal) {
        externalProductiveDays = roundDays(externalProductiveDays + days);
      }
    }

    const mIdx = e.mois - 1;
    if (mIdx >= 0 && mIdx < 12) {
      monthlyByCategory[cat][mIdx] = roundDays(
        monthlyByCategory[cat][mIdx] + days
      );
      if (isExternal) {
        monthlyInternalExternal.externe[mIdx] = roundDays(
          monthlyInternalExternal.externe[mIdx] + days
        );
      } else {
        monthlyInternalExternal.interne[mIdx] = roundDays(
          monthlyInternalExternal.interne[mIdx] + days
        );
      }
    }

    if (childLevel !== null) {
      const childVal = extractDrilldownLevelValue(e, childLevel);
      let acc = childrenMap.get(childVal);
      if (!acc) {
        acc = {
          value: childVal,
          code: extractDrilldownLevelCode(e, childLevel),
          totalDays: 0,
          byCategory: createEmptyMix(),
          interneDays: 0,
          externeDays: 0,
          resources: new Set<string>(),
        };
        childrenMap.set(childVal, acc);
      }
      if (!acc.code) {
        acc.code = extractDrilldownLevelCode(e, childLevel);
      }
      acc.totalDays = roundDays(acc.totalDays + days);
      acc.byCategory[cat] = roundDays(acc.byCategory[cat] + days);
      if (isExternal) {
        acc.externeDays = roundDays(acc.externeDays + days);
      } else {
        acc.interneDays = roundDays(acc.interneDays + days);
      }
      acc.resources.add(resourceKey);
    }
  }

  const buildDays = roundDays(nodeMix.lot + nodeMix.evolution);
  const runAndRecurrentDays = roundDays(
    nodeMix.maintenance + nodeMix.recurrente
  );

  const canDrillFurther =
    childLevel !== null && path.length + 1 < hierarchy.length;

  const children: DrilldownChildItem[] = [...childrenMap.values()]
    .map((acc): DrilldownChildItem => {
      const childProd = roundDays(
        acc.byCategory.lot +
          acc.byCategory.evolution +
          acc.byCategory.maintenance +
          acc.byCategory.recurrente
      );
      const childBuild = roundDays(
        acc.byCategory.lot + acc.byCategory.evolution
      );
      return {
        value: acc.value,
        code: acc.code,
        totalDays: acc.totalDays,
        shareOfNodePct: pct(acc.totalDays, totalDays),
        byCategory: acc.byCategory,
        interneDays: acc.interneDays,
        externeDays: acc.externeDays,
        buildSharePct: pct(childBuild, childProd),
        externalSharePct: pct(acc.externeDays, acc.totalDays),
        distinctResourcesCount: acc.resources.size,
        canDrillFurther,
      };
    })
    .sort(
      (a, b) =>
        b.totalDays - a.totalDays || a.value.localeCompare(b.value, 'fr')
    );

  return {
    entryDimension,
    path,
    currentLevel,
    childLevel,
    nodeNotFound,
    kpis: {
      totalDays,
      parentDays,
      scopeTotalDays,
      shareOfParentPct: pct(totalDays, parentDays),
      shareOfScopePct: pct(totalDays, scopeTotalDays),
      buildDays,
      buildSharePct: pct(buildDays, totalProductiveAndRecurrentDays),
      runAndRecurrentDays,
      runAndRecurrentSharePct: pct(
        runAndRecurrentDays,
        totalProductiveAndRecurrentDays
      ),
      externalDays: externalAllDays,
      externalSharePct: pct(externalAllDays, totalDays),
      externalEtp: roundDays(externalProductiveDays / DEFAULT_ETP_DIVISOR),
      distinctResourcesCount: nodeResources.size,
    },
    children,
    monthlyByCategory,
    monthlyInternalExternal,
    availableMonths,
    availableSites,
    availableResourceTypes,
  };
}

export function buildDimensionComparison(
  entries: readonly TimesheetEntry[],
  filters: ExplorerFilters,
  config: DimensionComparisonConfig
): DimensionComparisonResult {
  const {
    filteredEntries,
    availableMonths,
    availableSites,
    availableResourceTypes,
  } = filterExplorerEntries(entries, filters);

  const primaryDimension = config.primaryDimension;
  const secondaryDimension = resolveDistinctSecondaryDimension(
    primaryDimension,
    config.secondaryDimension
  );
  const maxColumns = Math.max(
    2,
    config.maxColumns ?? DEFAULT_MAX_COMPARISON_COLUMNS
  );

  interface PrimaryBucket {
    value: string;
    code: string;
    totalDays: number;
    rawCells: Map<string, { label: string; days: number }>;
  }

  const primaryMap = new Map<string, PrimaryBucket>();

  for (const e of filteredEntries) {
    const pVal = extractPrimaryDimensionValue(e, primaryDimension);
    let bucket = primaryMap.get(pVal);
    if (!bucket) {
      bucket = {
        value: pVal,
        code: extractPrimaryDimensionCode(e, primaryDimension),
        totalDays: 0,
        rawCells: new Map(),
      };
      primaryMap.set(pVal, bucket);
    }
    if (!bucket.code) {
      bucket.code = extractPrimaryDimensionCode(e, primaryDimension);
    }
    bucket.totalDays = roundDays(bucket.totalDays + e.tempsSaisi);

    const sec = extractSecondaryDimension(e, secondaryDimension);
    const cell = bucket.rawCells.get(sec.key);
    if (cell) {
      cell.days = roundDays(cell.days + e.tempsSaisi);
    } else {
      bucket.rawCells.set(sec.key, { label: sec.label, days: e.tempsSaisi });
    }
  }

  const sortedPrimary = [...primaryMap.values()].sort(
    (a, b) =>
      b.totalDays - a.totalDays || a.value.localeCompare(b.value, 'fr')
  );

  const availablePrimaryValues = sortedPrimary.map((b) => ({
    value: b.value,
    totalDays: b.totalDays,
  }));

  let selectedBuckets: PrimaryBucket[];
  if (config.selectedPrimaryValues.length > 0) {
    const wanted = new Set(config.selectedPrimaryValues);
    selectedBuckets = sortedPrimary.filter((b) => wanted.has(b.value));
  } else if (config.scopeLimit === 'top10') {
    selectedBuckets = sortedPrimary.slice(0, 10);
  } else if (config.scopeLimit === 'top20') {
    selectedBuckets = sortedPrimary.slice(0, 20);
  } else {
    selectedBuckets = sortedPrimary;
  }

  // Agrégation des colonnes sur les lignes retenues afin que les totaux colonnes = somme des cellules affichées
  const colTotalsMap = new Map<string, { label: string; totalDays: number }>();
  let grandTotalDays = 0;

  for (const bucket of selectedBuckets) {
    grandTotalDays = roundDays(grandTotalDays + bucket.totalDays);
    for (const [colKey, cell] of bucket.rawCells.entries()) {
      const existing = colTotalsMap.get(colKey);
      if (existing) {
        existing.totalDays = roundDays(existing.totalDays + cell.days);
      } else {
        colTotalsMap.set(colKey, { label: cell.label, totalDays: cell.days });
      }
    }
  }

  let columns: ComparisonColumn[];
  let mergedOtherKeys = new Set<string>();

  if (secondaryDimension === 'typeActivite') {
    columns = CATEGORY_ORDER.filter((k) => colTotalsMap.has(k)).map((k) => ({
      key: k,
      label: CATEGORY_LABELS[k],
      totalDays: colTotalsMap.get(k)!.totalDays,
    }));
  } else if (secondaryDimension === 'typeRessource') {
    columns = RESOURCE_TYPE_ORDER.filter((k) => colTotalsMap.has(k)).map(
      (k) => ({
        key: k,
        label: RESOURCE_TYPE_LABELS[k],
        totalDays: colTotalsMap.get(k)!.totalDays,
      })
    );
  } else if (secondaryDimension === 'mois') {
    columns = ALL_MONTHS.map(String)
      .filter((k) => colTotalsMap.has(k))
      .map((k) => ({
        key: k,
        label: colTotalsMap.get(k)!.label,
        totalDays: colTotalsMap.get(k)!.totalDays,
      }));
  } else {
    const sortedCols = [...colTotalsMap.entries()]
      .map(([key, info]) => ({
        key,
        label: info.label,
        totalDays: info.totalDays,
      }))
      .sort(
        (a, b) =>
          b.totalDays - a.totalDays || a.label.localeCompare(b.label, 'fr')
      );

    if (sortedCols.length > maxColumns) {
      const kept = sortedCols.slice(0, maxColumns - 1);
      const overflow = sortedCols.slice(maxColumns - 1);
      let otherTotal = 0;
      for (const item of overflow) {
        mergedOtherKeys.add(item.key);
        otherTotal = roundDays(otherTotal + item.totalDays);
      }
      columns = [
        ...kept,
        {
          key: OTHER_COLUMN_KEY,
          label: OTHER_COLUMN_LABEL,
          totalDays: otherTotal,
          isOther: true,
        },
      ];
    } else {
      columns = sortedCols;
    }
  }

  const canDecompose =
    primaryDimension === 'activiteRacine' || primaryDimension === 'chantier';

  let maxCellDays = 0;
  const rows: ComparisonRow[] = selectedBuckets.map((bucket) => {
    const cellsDays: Record<string, number> = {};
    const cellsPct: Record<string, number> = {};

    for (const col of columns) {
      let val = 0;
      if (col.isOther) {
        for (const k of mergedOtherKeys) {
          val = roundDays(val + (bucket.rawCells.get(k)?.days ?? 0));
        }
      } else {
        val = bucket.rawCells.get(col.key)?.days ?? 0;
      }
      cellsDays[col.key] = val;
      cellsPct[col.key] = pct(val, bucket.totalDays);
      if (val > maxCellDays) {
        maxCellDays = val;
      }
    }

    return {
      value: bucket.value,
      code: bucket.code,
      totalDays: bucket.totalDays,
      shareOfTotalPct: pct(bucket.totalDays, grandTotalDays),
      cellsDays,
      cellsPct,
      canDecompose,
    };
  });

  return {
    primaryDimension,
    secondaryDimension,
    columns,
    rows,
    grandTotalDays,
    maxCellDays,
    totalPrimaryCount: sortedPrimary.length,
    availablePrimaryValues,
    availableMonths,
    availableSites,
    availableResourceTypes,
  };
}
