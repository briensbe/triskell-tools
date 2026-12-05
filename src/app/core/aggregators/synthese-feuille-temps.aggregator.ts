import {
  CONSOLIDATED_TIMESHEET_STATUSES,
  FeuilleTempsDateColumn,
  FeuilleTempsFilters,
  FeuilleTempsLevel,
  FeuilleTempsResult,
  FeuilleTempsTreeNode,
  KNOWN_TIMESHEET_STATUSES,
  TimesheetEntry,
  roundDays,
} from '../models';

interface MutableTreeNode {
  id: string;
  level: FeuilleTempsLevel;
  depth: number;
  label: string;
  codeActiviteRacine: string;
  valuesByTri: Map<string, number>;
  total: number;
  children: Map<string, MutableTreeNode>;
}

const LEVELS: FeuilleTempsLevel[] = [
  'unite',
  'activiteRacine',
  'parentDirect',
  'contribution',
  'tache',
  'ressource',
];

function labelOrEmpty(value: string): string {
  return value ? value : '(vide)';
}

function addValue(map: Map<string, number>, key: string, delta: number): void {
  map.set(key, roundDays((map.get(key) ?? 0) + delta));
}

function matchesStatus(entry: TimesheetEntry, statut: string): boolean {
  if (!statut || statut === 'ALL') return true;
  if (statut === 'CONSOLIDATED') {
    return CONSOLIDATED_TIMESHEET_STATUSES.has(entry.statutFeuilleTemps);
  }
  return entry.statutFeuilleTemps === statut;
}

function matchesSearch(entry: TimesheetEntry, needle: string): boolean {
  if (!needle) return true;
  return (
    entry.unite.toLowerCase().includes(needle) ||
    entry.activiteRacine.toLowerCase().includes(needle) ||
    entry.codeActiviteRacine.toLowerCase().includes(needle) ||
    entry.libelleParentDirect.toLowerCase().includes(needle) ||
    entry.libelleContribution.toLowerCase().includes(needle) ||
    entry.ressource.toLowerCase().includes(needle) ||
    entry.tache.toLowerCase().includes(needle)
  );
}

function freezeNode(node: MutableTreeNode): FeuilleTempsTreeNode {
  const valuesByTri: Record<string, number> = {};
  for (const [k, v] of node.valuesByTri.entries()) {
    if (v !== 0) valuesByTri[k] = roundDays(v);
  }

  const children = [...node.children.values()]
    .map(freezeNode)
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'));

  return {
    id: node.id,
    level: node.level,
    depth: node.depth,
    label: node.label,
    codeActiviteRacine: node.codeActiviteRacine,
    valuesByTri,
    total: roundDays(node.total),
    children,
  };
}

export function buildFeuilleTemps(
  entries: readonly TimesheetEntry[],
  filters: FeuilleTempsFilters
): FeuilleTempsResult {
  const monthsSet = new Set<number>();
  const statusesSet = new Set<string>();
  for (const e of entries) {
    if (e.mois) monthsSet.add(e.mois);
    if (e.statutFeuilleTemps) statusesSet.add(e.statutFeuilleTemps);
  }

  const availableMonths = [...monthsSet].sort((a, b) => a - b);
  const availableStatuses = [...statusesSet].sort((a, b) => {
    const ia = KNOWN_TIMESHEET_STATUSES.indexOf(a as never);
    const ib = KNOWN_TIMESHEET_STATUSES.indexOf(b as never);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'fr');
  });

  const needle = filters.search.trim().toLowerCase();
  const dateMap = new Map<string, FeuilleTempsDateColumn>();
  const columnTotalsMap = new Map<string, number>();
  const rootsMap = new Map<string, MutableTreeNode>();
  let grandTotal = 0;

  for (const entry of entries) {
    if (!matchesStatus(entry, filters.statut)) continue;
    if (filters.mois !== null && entry.mois !== filters.mois) continue;
    if (!matchesSearch(entry, needle)) continue;

    const tri = entry.tri || entry.dateDebutConso;
    if (!dateMap.has(tri)) {
      dateMap.set(tri, {
        tri,
        label: entry.dateDebutConso || tri,
        mois: entry.mois,
        annee: entry.annee,
      });
    }

    const days = entry.tempsSaisi;
    addValue(columnTotalsMap, tri, days);
    grandTotal = roundDays(grandTotal + days);

    const pathLabels = [
      labelOrEmpty(entry.unite),
      labelOrEmpty(entry.activiteRacine),
      labelOrEmpty(entry.libelleParentDirect),
      labelOrEmpty(entry.libelleContribution),
      labelOrEmpty(entry.tache),
      labelOrEmpty(entry.ressource),
    ];

    let currentMap = rootsMap;
    let idPrefix = '';

    for (let depth = 0; depth < LEVELS.length; depth++) {
      const label = pathLabels[depth];
      const nodeId = idPrefix ? `${idPrefix}|${label}` : label;
      let node = currentMap.get(label);
      if (!node) {
        node = {
          id: nodeId,
          level: LEVELS[depth],
          depth,
          label,
          codeActiviteRacine: depth >= 1 ? entry.codeActiviteRacine : '',
          valuesByTri: new Map(),
          total: 0,
          children: new Map(),
        };
        currentMap.set(label, node);
      }
      addValue(node.valuesByTri, tri, days);
      node.total = roundDays(node.total + days);
      currentMap = node.children;
      idPrefix = nodeId;
    }
  }

  const dateColumns = [...dateMap.values()].sort((a, b) =>
    a.tri.localeCompare(b.tri)
  );

  const columnTotals: Record<string, number> = {};
  for (const [k, v] of columnTotalsMap.entries()) {
    columnTotals[k] = roundDays(v);
  }

  const roots = [...rootsMap.values()]
    .map(freezeNode)
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'));

  return {
    dateColumns,
    roots,
    columnTotals,
    grandTotal,
    availableMonths,
    availableStatuses,
  };
}
