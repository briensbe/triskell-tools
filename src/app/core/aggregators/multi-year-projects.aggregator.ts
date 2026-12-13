import {
  ActivityCategory,
  CONSOLIDATED_TIMESHEET_STATUSES,
  HistoricalLabelEntry,
  MultiYearFocusFilters,
  MultiYearFocusItemRow,
  MultiYearFocusOverview,
  MultiYearFocusSortKey,
  MultiYearLifecycleFilter,
  MultiYearProjectBreakdownItem,
  MultiYearProjectContributorItem,
  MultiYearProjectDetail,
  MultiYearProjectRow,
  MultiYearProjectsEntryFilters,
  MultiYearProjectsOverview,
  MultiYearProjectsViewFilters,
  MultiYearScope,
  MultiYearSortDirection,
  MultiYearSortKey,
  ProjectLifecycleStatus,
  TimesheetEntry,
  YearCoverageInfo,
  roundDays,
} from '../models';
import { classifyActivityCategory } from './analytics-dashboard.aggregator';

const EMPTY_ACTIVITY_LABEL = '(Sans activité)';
const EMPTY_GENERIC_LABEL = '(vide)';

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function resolveProjectKey(entry: TimesheetEntry): {
  key: string;
  code: string;
} {
  const code = entry.codeActiviteRacine.trim();
  if (code) {
    return { key: code, code };
  }
  const label = entry.activiteRacine.trim() || EMPTY_ACTIVITY_LABEL;
  return { key: `__NO_CODE__::${label}`, code: '' };
}

export interface MultiYearProjectsBase {
  years: number[];
  yearCoverages: YearCoverageInfo[];
  isSingleYearDataset: boolean;
  allRows: MultiYearProjectRow[];
  availableSites: string[];
  availableResourceTypes: string[];
}

function matchesEntryFilters(
  entry: TimesheetEntry,
  filters: MultiYearProjectsEntryFilters,
  categorySet: ReadonlySet<ActivityCategory>
): boolean {
  if (filters.site !== 'ALL' && entry.siteRessource !== filters.site) {
    return false;
  }
  if (
    filters.typeRessource !== 'ALL' &&
    entry.typeRessource !== filters.typeRessource
  ) {
    return false;
  }
  if (
    filters.statutMode === 'CONSOLIDATED' &&
    !CONSOLIDATED_TIMESHEET_STATUSES.has(entry.statutFeuilleTemps)
  ) {
    return false;
  }
  const cat = classifyActivityCategory(entry.typeParentDirect);
  if (!categorySet.has(cat)) {
    return false;
  }
  return true;
}

/**
 * Agrège toutes les lignes d'un jeu multi-années par `codeActiviteRacine`
 * après application des filtres de niveau ligne (site, type, statut, catégories).
 */
export function aggregateMultiYearProjectsBase(
  entries: readonly TimesheetEntry[],
  filters: MultiYearProjectsEntryFilters
): MultiYearProjectsBase {
  const yearsMonthsMap = new Map<number, Set<number>>();
  const sitesSet = new Set<string>();
  const resourceTypesSet = new Set<string>();

  for (const e of entries) {
    if (e.annee > 0) {
      let months = yearsMonthsMap.get(e.annee);
      if (!months) {
        months = new Set<number>();
        yearsMonthsMap.set(e.annee, months);
      }
      if (e.mois >= 1 && e.mois <= 12) {
        months.add(e.mois);
      }
    }
    if (e.siteRessource) sitesSet.add(e.siteRessource);
    if (e.typeRessource) resourceTypesSet.add(e.typeRessource);
  }

  const years = [...yearsMonthsMap.keys()].sort((a, b) => a - b);
  const yearCoverages: YearCoverageInfo[] = years.map((year) => {
    const months = [...(yearsMonthsMap.get(year) ?? [])].sort((a, b) => a - b);
    const minMonth = months.length > 0 ? months[0] : 1;
    const maxMonth = months.length > 0 ? months[months.length - 1] : 12;
    return {
      year,
      minMonth,
      maxMonth,
      monthCount: months.length,
      isPartial: months.length > 0 && months.length < 12,
    };
  });

  const maxYear = years.length > 0 ? years[years.length - 1] : 0;
  const categorySet = new Set<ActivityCategory>(filters.categories);

  interface ProjectAccumulator {
    key: string;
    code: string;
    labelsByYear: Map<number, Map<string, number>>;
    categoryDays: Map<ActivityCategory, number>;
    parentTypeDays: Map<string, number>;
    chantiers: Set<string>;
    parentLabels: Set<string>;
    daysByYear: Map<number, number>;
    totalDays: number;
    interneDays: number;
    externeDays: number;
    resources: Set<string>;
  }

  const projectsMap = new Map<string, ProjectAccumulator>();

  for (const e of entries) {
    if (e.annee <= 0) continue;
    if (!matchesEntryFilters(e, filters, categorySet)) continue;

    const { key, code } = resolveProjectKey(e);
    let acc = projectsMap.get(key);
    if (!acc) {
      acc = {
        key,
        code,
        labelsByYear: new Map(),
        categoryDays: new Map(),
        parentTypeDays: new Map(),
        chantiers: new Set(),
        parentLabels: new Set(),
        daysByYear: new Map(),
        totalDays: 0,
        interneDays: 0,
        externeDays: 0,
        resources: new Set(),
      };
      projectsMap.set(key, acc);
    }

    const days = e.tempsSaisi;
    const label = e.activiteRacine.trim() || EMPTY_ACTIVITY_LABEL;
    let yearLabels = acc.labelsByYear.get(e.annee);
    if (!yearLabels) {
      yearLabels = new Map<string, number>();
      acc.labelsByYear.set(e.annee, yearLabels);
    }
    yearLabels.set(label, roundDays((yearLabels.get(label) ?? 0) + days));

    const cat = classifyActivityCategory(e.typeParentDirect);
    acc.categoryDays.set(cat, roundDays((acc.categoryDays.get(cat) ?? 0) + days));

    const parentType = e.typeParentDirect.trim() || EMPTY_GENERIC_LABEL;
    acc.parentTypeDays.set(
      parentType,
      roundDays((acc.parentTypeDays.get(parentType) ?? 0) + days)
    );

    if (e.chantier.trim()) {
      acc.chantiers.add(e.chantier.trim());
    }
    if (e.libelleParentDirect.trim()) {
      acc.parentLabels.add(e.libelleParentDirect.trim());
    }

    acc.daysByYear.set(
      e.annee,
      roundDays((acc.daysByYear.get(e.annee) ?? 0) + days)
    );
    acc.totalDays = roundDays(acc.totalDays + days);

    if (e.typeRessource === 'Externe') {
      acc.externeDays = roundDays(acc.externeDays + days);
    } else {
      acc.interneDays = roundDays(acc.interneDays + days);
    }

    const resKey = e.idRessource.trim() || e.ressource.trim();
    if (resKey) {
      acc.resources.add(resKey);
    }
  }

  const allRows: MultiYearProjectRow[] = [...projectsMap.values()]
    .filter((acc) => acc.totalDays > 0)
    .map((acc): MultiYearProjectRow => {
      // Libellé canonique = année la plus récente, tie-breaker volume de jours
      const labelYearsSorted = [...acc.labelsByYear.keys()].sort((a, b) => b - a);
      let canonicalLabel = EMPTY_ACTIVITY_LABEL;
      if (labelYearsSorted.length > 0) {
        const latestLabels = acc.labelsByYear.get(labelYearsSorted[0])!;
        canonicalLabel =
          [...latestLabels.entries()].sort(
            (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')
          )[0]?.[0] ?? EMPTY_ACTIVITY_LABEL;
      }

      // Historique des autres libellés distincts
      const otherLabelsYears = new Map<string, Set<number>>();
      for (const [year, yearLabels] of acc.labelsByYear.entries()) {
        for (const lbl of yearLabels.keys()) {
          if (lbl === canonicalLabel) continue;
          let set = otherLabelsYears.get(lbl);
          if (!set) {
            set = new Set<number>();
            otherLabelsYears.set(lbl, set);
          }
          set.add(year);
        }
      }
      const historicalLabels: HistoricalLabelEntry[] = [
        ...otherLabelsYears.entries(),
      ]
        .map(([label, ySet]) => ({
          label,
          years: [...ySet].sort((a, b) => a - b),
        }))
        .sort((a, b) => a.years[0] - b.years[0] || a.label.localeCompare(b.label, 'fr'));

      // Catégorie et type dominant
      const category =
        [...acc.categoryDays.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
        'lot';
      const dominantParentType =
        [...acc.parentTypeDays.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
        '';

      // Jours & parts par année
      const daysByYear: Record<number, number> = {};
      const pctByYear: Record<number, number> = {};
      const activeYears: number[] = [];
      let peakYear: number | null = null;
      let peakDays = 0;

      for (const y of years) {
        const val = roundDays(acc.daysByYear.get(y) ?? 0);
        daysByYear[y] = val;
        pctByYear[y] = pct(val, acc.totalDays);
        if (val > 0) {
          activeYears.push(y);
          if (val > peakDays) {
            peakDays = val;
            peakYear = y;
          }
        }
      }

      // Évolution entre les 2 dernières années actives
      let evolutionPct: number | null = null;
      let evolutionYears: readonly [number, number] | null = null;
      if (activeYears.length >= 2) {
        const prevY = activeYears[activeYears.length - 2];
        const lastY = activeYears[activeYears.length - 1];
        const prevVal = daysByYear[prevY] ?? 0;
        const lastVal = daysByYear[lastY] ?? 0;
        evolutionYears = [prevY, lastY];
        if (prevVal > 0) {
          evolutionPct = Math.round(((lastVal - prevVal) / prevVal) * 1000) / 10;
        }
      }

      // Cycle de vie par rapport à la dernière année disponible
      let lifecycleStatus: ProjectLifecycleStatus;
      if ((daysByYear[maxYear] ?? 0) > 0) {
        lifecycleStatus = activeYears.some((y) => y < maxYear)
          ? 'active'
          : 'new';
      } else {
        lifecycleStatus = 'completed';
      }

      return {
        key: acc.key,
        code: acc.code,
        label: canonicalLabel,
        historicalLabels,
        category,
        dominantParentType,
        chantiers: [...acc.chantiers].sort((a, b) => a.localeCompare(b, 'fr')),
        parentLabels: [...acc.parentLabels].sort((a, b) =>
          a.localeCompare(b, 'fr')
        ),
        matchedParentLabels: [],
        daysByYear,
        pctByYear,
        totalDays: acc.totalDays,
        activeYears,
        activeYearsCount: activeYears.length,
        peakYear,
        peakDays,
        evolutionPct,
        evolutionYears,
        lifecycleStatus,
        interneDays: acc.interneDays,
        externeDays: acc.externeDays,
        externalSharePct: pct(acc.externeDays, acc.totalDays),
        distinctResourcesCount: acc.resources.size,
      };
    })
    .sort(
      (a, b) =>
        b.totalDays - a.totalDays || a.label.localeCompare(b.label, 'fr')
    );

  return {
    years,
    yearCoverages,
    isSingleYearDataset: years.length <= 1,
    allRows,
    availableSites: [...sitesSet].sort((a, b) => a.localeCompare(b, 'fr')),
    availableResourceTypes: [...resourceTypesSet].sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
  };
}

/**
 * Applique les filtres de vue (recherche texte, portée pluri-annuelle, cycle de vie)
 * sur la base agrégée et recalcule les KPI et totaux filtrés.
 */
export function filterMultiYearProjectsOverview(
  base: MultiYearProjectsBase,
  viewFilters: {
    search: string;
    scope: MultiYearScope;
    lifecycle: MultiYearLifecycleFilter;
  }
): MultiYearProjectsOverview {
  const effectiveScope: MultiYearScope = base.isSingleYearDataset
    ? 'all'
    : viewFilters.scope;
  const query = normalizeSearchText(viewFilters.search);

  const rows: MultiYearProjectRow[] = [];
  for (const row of base.allRows) {
    if (effectiveScope === 'multiYear' && row.activeYearsCount < 2) {
      continue;
    }
    if (
      viewFilters.lifecycle === 'ACTIVE' &&
      row.lifecycleStatus === 'completed'
    ) {
      continue;
    }
    if (
      viewFilters.lifecycle === 'COMPLETED' &&
      row.lifecycleStatus !== 'completed'
    ) {
      continue;
    }
    if (query) {
      const matchesCode = normalizeSearchText(row.code).includes(query);
      const matchesLabel = normalizeSearchText(row.label).includes(query);
      const matchesHistory = row.historicalLabels.some((h) =>
        normalizeSearchText(h.label).includes(query)
      );
      const matchesChantier = row.chantiers.some((c) =>
        normalizeSearchText(c).includes(query)
      );
      const matchedParents = row.parentLabels.filter((p) =>
        normalizeSearchText(p).includes(query)
      );
      if (
        !matchesCode &&
        !matchesLabel &&
        !matchesHistory &&
        !matchesChantier &&
        matchedParents.length === 0
      ) {
        continue;
      }
      rows.push(
        matchedParents.length > 0
          ? { ...row, matchedParentLabels: matchedParents }
          : row
      );
    } else {
      rows.push(row);
    }
  }

  const totalsByYear: Record<number, number> = {};
  for (const y of base.years) {
    totalsByYear[y] = 0;
  }

  let totalDays = 0;
  let interneDays = 0;
  let externeDays = 0;
  let maxCellDays = 0;

  for (const row of rows) {
    totalDays = roundDays(totalDays + row.totalDays);
    interneDays = roundDays(interneDays + row.interneDays);
    externeDays = roundDays(externeDays + row.externeDays);
    for (const y of base.years) {
      const v = row.daysByYear[y] ?? 0;
      totalsByYear[y] = roundDays(totalsByYear[y] + v);
      if (v > maxCellDays) {
        maxCellDays = v;
      }
    }
  }

  return {
    years: base.years,
    yearCoverages: base.yearCoverages,
    isSingleYearDataset: base.isSingleYearDataset,
    effectiveScope,
    rows,
    kpis: {
      projectCount: rows.length,
      totalDays,
      totalsByYear,
      interneDays,
      externeDays,
      externalSharePct: pct(externeDays, totalDays),
    },
    maxCellDays,
    availableSites: base.availableSites,
    availableResourceTypes: base.availableResourceTypes,
  };
}

/** Point d'entrée complet pour agréger et filtrer les projets pluri-annuels. */
export function buildMultiYearProjectsOverview(
  entries: readonly TimesheetEntry[],
  filters: MultiYearProjectsViewFilters
): MultiYearProjectsOverview {
  const base = aggregateMultiYearProjectsBase(entries, filters);
  return filterMultiYearProjectsOverview(base, filters);
}

/** Trie les lignes projets de façon déterministe selon la colonne et la direction choisies. */
export function sortMultiYearProjectRows(
  rows: readonly MultiYearProjectRow[],
  sortKey: MultiYearSortKey,
  direction: MultiYearSortDirection
): MultiYearProjectRow[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    let cmp = 0;
    if (sortKey === 'label') {
      cmp = a.label.localeCompare(b.label, 'fr');
    } else if (sortKey === 'total') {
      cmp = a.totalDays - b.totalDays;
    } else if (sortKey === 'activeYears') {
      cmp = a.activeYearsCount - b.activeYearsCount;
    } else if (sortKey === 'evolution') {
      const aVal = a.evolutionPct;
      const bVal = b.evolutionPct;
      if (aVal === null && bVal === null) cmp = 0;
      else if (aVal === null) return 1; // les valeurs nulles restent en bas
      else if (bVal === null) return -1;
      else cmp = aVal - bVal;
    } else if (sortKey.startsWith('year:')) {
      const year = Number(sortKey.slice(5));
      cmp = (a.daysByYear[year] ?? 0) - (b.daysByYear[year] ?? 0);
    }

    if (cmp !== 0) return cmp * dir;
    return b.totalDays - a.totalDays || a.label.localeCompare(b.label, 'fr');
  });
}

/**
 * Construit le détail d'un projet (ventilation annuelle par parent direct / chantier
 * et classement des principaux contributeurs) à la demande lors du dépliage.
 */
export function buildMultiYearProjectDetail(
  entries: readonly TimesheetEntry[],
  filters: MultiYearProjectsEntryFilters,
  projectKey: string,
  years: readonly number[]
): MultiYearProjectDetail {
  const categorySet = new Set<ActivityCategory>(filters.categories);

  interface ParentAcc {
    key: string;
    code: string;
    label: string;
    chantier: string;
    typeParentDirect: string;
    daysByYear: Record<number, number>;
    totalDays: number;
  }

  interface ContributorAcc {
    key: string;
    ressource: string;
    typeRessource: string;
    siteRessource: string;
    daysByYear: Record<number, number>;
    totalDays: number;
  }

  const initDaysRecord = (): Record<number, number> => {
    const rec: Record<number, number> = {};
    for (const y of years) rec[y] = 0;
    return rec;
  };

  const parentsMap = new Map<string, ParentAcc>();
  const contributorsMap = new Map<string, ContributorAcc>();
  let totalDays = 0;

  for (const e of entries) {
    if (e.annee <= 0) continue;
    if (resolveProjectKey(e).key !== projectKey) continue;
    if (!matchesEntryFilters(e, filters, categorySet)) continue;

    const days = e.tempsSaisi;
    totalDays = roundDays(totalDays + days);

    const parentCode = e.codeParentDirect.trim();
    const parentLabel = e.libelleParentDirect.trim() || EMPTY_GENERIC_LABEL;
    const parentKey = parentCode || parentLabel;
    let pAcc = parentsMap.get(parentKey);
    if (!pAcc) {
      pAcc = {
        key: parentKey,
        code: parentCode,
        label: parentLabel,
        chantier: e.chantier.trim(),
        typeParentDirect: e.typeParentDirect.trim(),
        daysByYear: initDaysRecord(),
        totalDays: 0,
      };
      parentsMap.set(parentKey, pAcc);
    }
    if (!pAcc.chantier && e.chantier.trim()) {
      pAcc.chantier = e.chantier.trim();
    }
    pAcc.daysByYear[e.annee] = roundDays((pAcc.daysByYear[e.annee] ?? 0) + days);
    pAcc.totalDays = roundDays(pAcc.totalDays + days);

    const resKey = e.idRessource.trim() || e.ressource.trim() || EMPTY_GENERIC_LABEL;
    let cAcc = contributorsMap.get(resKey);
    if (!cAcc) {
      cAcc = {
        key: resKey,
        ressource: e.ressource.trim() || EMPTY_GENERIC_LABEL,
        typeRessource: e.typeRessource.trim() || 'Interne',
        siteRessource: e.siteRessource.trim(),
        daysByYear: initDaysRecord(),
        totalDays: 0,
      };
      contributorsMap.set(resKey, cAcc);
    }
    if (!cAcc.siteRessource && e.siteRessource.trim()) {
      cAcc.siteRessource = e.siteRessource.trim();
    }
    cAcc.daysByYear[e.annee] = roundDays((cAcc.daysByYear[e.annee] ?? 0) + days);
    cAcc.totalDays = roundDays(cAcc.totalDays + days);
  }

  const parents: MultiYearProjectBreakdownItem[] = [...parentsMap.values()]
    .filter((p) => p.totalDays > 0)
    .map((p) => ({
      ...p,
      sharePct: pct(p.totalDays, totalDays),
    }))
    .sort(
      (a, b) =>
        b.totalDays - a.totalDays || a.label.localeCompare(b.label, 'fr')
    );

  const contributors: MultiYearProjectContributorItem[] = [
    ...contributorsMap.values(),
  ]
    .filter((c) => c.totalDays > 0)
    .map((c) => ({
      ...c,
      sharePct: pct(c.totalDays, totalDays),
    }))
    .sort(
      (a, b) =>
        b.totalDays - a.totalDays ||
        a.ressource.localeCompare(b.ressource, 'fr')
    );

  return {
    projectKey,
    years: [...years],
    totalDays,
    parents,
    contributors,
  };
}

/**
 * Construit la vue Focus (drill-down) d'une activité racine selon l'axe choisi
 * (`parents` = Lots / Parents directs, `contributors` = Contributeurs), avec filtres locaux.
 */
export function buildMultiYearFocusOverview(
  entries: readonly TimesheetEntry[],
  entryFilters: MultiYearProjectsEntryFilters,
  projectKey: string,
  years: readonly number[],
  focusFilters: MultiYearFocusFilters
): MultiYearFocusOverview {
  const detail = buildMultiYearProjectDetail(
    entries,
    entryFilters,
    projectKey,
    years
  );

  const maxYear = years.length > 0 ? years[years.length - 1] : 0;
  const availableChantiers = [
    ...new Set(detail.parents.map((p) => p.chantier).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, 'fr'));

  const buildRow = (params: {
    key: string;
    code: string;
    label: string;
    subtitle: string;
    badgeLabel: string;
    chantier: string;
    daysByYear: Record<number, number>;
    totalDays: number;
  }): MultiYearFocusItemRow => {
    const pctByYear: Record<number, number> = {};
    const activeYears: number[] = [];
    let peakDays = 0;

    for (const y of years) {
      const val = roundDays(params.daysByYear[y] ?? 0);
      pctByYear[y] = pct(val, params.totalDays);
      if (val > 0) {
        activeYears.push(y);
        if (val > peakDays) peakDays = val;
      }
    }

    let evolutionPct: number | null = null;
    let evolutionYears: readonly [number, number] | null = null;
    if (activeYears.length >= 2) {
      const prevY = activeYears[activeYears.length - 2];
      const lastY = activeYears[activeYears.length - 1];
      const prevVal = params.daysByYear[prevY] ?? 0;
      const lastVal = params.daysByYear[lastY] ?? 0;
      evolutionYears = [prevY, lastY];
      if (prevVal > 0) {
        evolutionPct = Math.round(((lastVal - prevVal) / prevVal) * 1000) / 10;
      }
    }

    let lifecycleStatus: ProjectLifecycleStatus;
    if ((params.daysByYear[maxYear] ?? 0) > 0) {
      lifecycleStatus = activeYears.some((y) => y < maxYear) ? 'active' : 'new';
    } else {
      lifecycleStatus = 'completed';
    }

    return {
      ...params,
      pctByYear,
      shareOfActivityPct: pct(params.totalDays, detail.totalDays),
      activeYears,
      activeYearsCount: activeYears.length,
      peakDays,
      evolutionPct,
      evolutionYears,
      lifecycleStatus,
    };
  };

  const rawItems: MultiYearFocusItemRow[] =
    focusFilters.axis === 'parents'
      ? detail.parents.map((p) =>
          buildRow({
            key: p.key,
            code: p.code,
            label: p.label,
            subtitle: p.chantier && p.chantier !== p.label ? p.chantier : '',
            badgeLabel: p.typeParentDirect,
            chantier: p.chantier,
            daysByYear: p.daysByYear,
            totalDays: p.totalDays,
          })
        )
      : detail.contributors.map((c) =>
          buildRow({
            key: c.key,
            code: '',
            label: c.ressource,
            subtitle: c.siteRessource,
            badgeLabel: c.typeRessource,
            chantier: '',
            daysByYear: c.daysByYear,
            totalDays: c.totalDays,
          })
        );

  const query = normalizeSearchText(focusFilters.search);

  const items = rawItems.filter((item) => {
    if (
      focusFilters.axis === 'parents' &&
      focusFilters.chantier !== 'ALL' &&
      item.chantier !== focusFilters.chantier
    ) {
      return false;
    }
    if (
      focusFilters.lifecycle === 'ACTIVE' &&
      item.lifecycleStatus === 'completed'
    ) {
      return false;
    }
    if (
      focusFilters.lifecycle === 'COMPLETED' &&
      item.lifecycleStatus !== 'completed'
    ) {
      return false;
    }
    if (query) {
      const haystacks = [
        item.code,
        item.label,
        item.subtitle,
        item.badgeLabel,
        item.chantier,
      ];
      if (!haystacks.some((h) => normalizeSearchText(h).includes(query))) {
        return false;
      }
    }
    return true;
  });

  const totalsByYear: Record<number, number> = {};
  for (const y of years) totalsByYear[y] = 0;

  let totalDays = 0;
  for (const item of items) {
    totalDays = roundDays(totalDays + item.totalDays);
    for (const y of years) {
      totalsByYear[y] = roundDays(totalsByYear[y] + (item.daysByYear[y] ?? 0));
    }
  }

  return {
    projectKey,
    axis: focusFilters.axis,
    years: [...years],
    items,
    totalsByYear,
    totalDays,
    activityTotalDays: detail.totalDays,
    totalParentsCount: detail.parents.length,
    totalContributorsCount: detail.contributors.length,
    availableChantiers,
  };
}

/** Trie les lignes d'éléments du mode Focus de façon déterministe. */
export function sortMultiYearFocusItems(
  items: readonly MultiYearFocusItemRow[],
  sortKey: MultiYearFocusSortKey,
  direction: MultiYearSortDirection
): MultiYearFocusItemRow[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    let cmp = 0;
    if (sortKey === 'label') {
      cmp = a.label.localeCompare(b.label, 'fr');
    } else if (sortKey === 'total') {
      cmp = a.totalDays - b.totalDays;
    } else if (sortKey === 'share') {
      cmp = a.shareOfActivityPct - b.shareOfActivityPct;
    } else if (sortKey === 'activeYears') {
      cmp = a.activeYearsCount - b.activeYearsCount;
    } else if (sortKey === 'evolution') {
      if (a.evolutionPct === null && b.evolutionPct === null) cmp = 0;
      else if (a.evolutionPct === null) return 1;
      else if (b.evolutionPct === null) return -1;
      else cmp = a.evolutionPct - b.evolutionPct;
    } else if (sortKey.startsWith('year:')) {
      const year = Number(sortKey.slice(5));
      cmp = (a.daysByYear[year] ?? 0) - (b.daysByYear[year] ?? 0);
    }

    if (cmp !== 0) return cmp * dir;
    return b.totalDays - a.totalDays || a.label.localeCompare(b.label, 'fr');
  });
}
