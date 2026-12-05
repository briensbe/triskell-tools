import {
  KNOWN_TIMESHEET_STATUSES,
  SyntheseRessourceFilters,
  SyntheseRessourceMonthGroup,
  SyntheseRessourceResult,
  SyntheseRessourceRow,
  TimesheetEntry,
  roundDays,
} from '../models';

function sortStatuses(statuses: Iterable<string>): string[] {
  return [...statuses].sort((a, b) => {
    const ia = KNOWN_TIMESHEET_STATUSES.indexOf(a as never);
    const ib = KNOWN_TIMESHEET_STATUSES.indexOf(b as never);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'fr');
  });
}

export function buildSyntheseRessource(
  entries: readonly TimesheetEntry[],
  filters: SyntheseRessourceFilters
): SyntheseRessourceResult {
  const sitesSet = new Set<string>();
  const typesSet = new Set<string>();
  for (const e of entries) {
    if (e.siteRessource) sitesSet.add(e.siteRessource);
    if (e.typeRessource) typesSet.add(e.typeRessource);
  }

  const needle = filters.search.trim().toLowerCase();
  const monthStatusesMap = new Map<number, Set<string>>();
  const rowsMap = new Map<string, SyntheseRessourceRow>();
  const totalByMonthStatus: Record<number, Record<string, number>> = {};
  const totalByMonth: Record<number, number> = {};
  let grandTotal = 0;

  for (const entry of entries) {
    if (
      filters.typeRessource !== 'ALL' &&
      entry.typeRessource !== filters.typeRessource
    ) {
      continue;
    }
    if (filters.site !== 'ALL' && entry.siteRessource !== filters.site) {
      continue;
    }
    if (
      needle &&
      !entry.ressource.toLowerCase().includes(needle) &&
      !entry.unite.toLowerCase().includes(needle)
    ) {
      continue;
    }

    const mois = entry.mois;
    const status = entry.statutFeuilleTemps || '(vide)';
    if (!monthStatusesMap.has(mois)) {
      monthStatusesMap.set(mois, new Set());
    }
    monthStatusesMap.get(mois)!.add(status);

    const unite = entry.unite || '(vide)';
    const ressource = entry.ressource || '(vide)';
    const key = `${unite}||${ressource}`;

    let row = rowsMap.get(key);
    if (!row) {
      row = {
        unite,
        ressource,
        typeRessource: entry.typeRessource,
        siteRessource: entry.siteRessource,
        byMonthStatus: {},
        monthTotals: {},
        grandTotal: 0,
      };
      rowsMap.set(key, row);
    }

    row.byMonthStatus[mois] ??= {};
    row.byMonthStatus[mois][status] = roundDays(
      (row.byMonthStatus[mois][status] ?? 0) + entry.tempsSaisi
    );
    row.monthTotals[mois] = roundDays(
      (row.monthTotals[mois] ?? 0) + entry.tempsSaisi
    );
    row.grandTotal = roundDays(row.grandTotal + entry.tempsSaisi);

    totalByMonthStatus[mois] ??= {};
    totalByMonthStatus[mois][status] = roundDays(
      (totalByMonthStatus[mois][status] ?? 0) + entry.tempsSaisi
    );
    totalByMonth[mois] = roundDays((totalByMonth[mois] ?? 0) + entry.tempsSaisi);
    grandTotal = roundDays(grandTotal + entry.tempsSaisi);
  }

  const monthGroups: SyntheseRessourceMonthGroup[] = [...monthStatusesMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([mois, statuses]) => ({
      mois,
      statuses: sortStatuses(statuses),
    }));

  const rows = [...rowsMap.values()].sort((a, b) => {
    const u = a.unite.localeCompare(b.unite, 'fr');
    return u !== 0 ? u : a.ressource.localeCompare(b.ressource, 'fr');
  });

  return {
    monthGroups,
    rows,
    totalByMonthStatus,
    totalByMonth,
    grandTotal,
    availableSites: [...sitesSet].sort((a, b) => a.localeCompare(b, 'fr')),
    availableResourceTypes: [...typesSet].sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
  };
}
