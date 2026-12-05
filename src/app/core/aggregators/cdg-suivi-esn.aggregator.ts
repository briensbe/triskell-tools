import {
  CdgEsnFilters,
  CdgEsnResult,
  CdgEsnRow,
  TimesheetEntry,
  roundDays,
} from '../models';

export const DEFAULT_ETP_DIVISOR = 206;
const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function buildCdgSuiviEsn(
  entries: readonly TimesheetEntry[],
  filters: CdgEsnFilters
): CdgEsnResult {
  const resourcesSet = new Set<string>();
  const rootActivitiesSet = new Set<string>();
  const resourceTypesSet = new Set<string>();

  for (const e of entries) {
    if (e.ressource) resourcesSet.add(e.ressource);
    if (e.activiteRacine) rootActivitiesSet.add(e.activiteRacine);
    if (e.typeRessource) resourceTypesSet.add(e.typeRessource);
  }

  const divisor = filters.etpDivisor > 0 ? filters.etpDivisor : DEFAULT_ETP_DIVISOR;
  const rowsMap = new Map<
    string,
    { dpt: string; unite: string; months: Record<number, number>; total: number }
  >();

  const totalByMonth: Record<number, number> = {};
  for (const m of ALL_MONTHS) totalByMonth[m] = 0;
  let grandTotal = 0;

  for (const entry of entries) {
    if (
      filters.typeRessource !== 'ALL' &&
      entry.typeRessource !== filters.typeRessource
    ) {
      continue;
    }
    if (filters.ressource !== 'ALL' && entry.ressource !== filters.ressource) {
      continue;
    }
    if (
      filters.activiteRacine !== 'ALL' &&
      entry.activiteRacine !== filters.activiteRacine
    ) {
      continue;
    }
    if (
      filters.excludeNonProductive &&
      (entry.activiteRacine === 'Activité Non Productive' ||
        entry.typeParentDirect === 'Activité Non Productive')
    ) {
      continue;
    }

    const dpt = entry.dpt || '(vide)';
    const unite = entry.unite || '(vide)';
    const key = `${dpt}||${unite}`;

    let row = rowsMap.get(key);
    if (!row) {
      const months: Record<number, number> = {};
      for (const m of ALL_MONTHS) months[m] = 0;
      row = { dpt, unite, months, total: 0 };
      rowsMap.set(key, row);
    }

    const m = entry.mois;
    if (m >= 1 && m <= 12) {
      row.months[m] = roundDays((row.months[m] ?? 0) + entry.tempsSaisi);
      totalByMonth[m] = roundDays((totalByMonth[m] ?? 0) + entry.tempsSaisi);
    }
    row.total = roundDays(row.total + entry.tempsSaisi);
    grandTotal = roundDays(grandTotal + entry.tempsSaisi);
  }

  const rows: CdgEsnRow[] = [...rowsMap.values()]
    .sort((a, b) => {
      const d = a.dpt.localeCompare(b.dpt, 'fr');
      return d !== 0 ? d : a.unite.localeCompare(b.unite, 'fr');
    })
    .map((r) => {
      const etpMonths: Record<number, number> = {};
      for (const m of ALL_MONTHS) {
        etpMonths[m] = roundDays((r.months[m] ?? 0) / divisor);
      }
      return {
        ...r,
        etpMonths,
        etpTotal: roundDays(r.total / divisor),
      };
    });

  const etpTotalByMonth: Record<number, number> = {};
  for (const m of ALL_MONTHS) {
    etpTotalByMonth[m] = roundDays((totalByMonth[m] ?? 0) / divisor);
  }

  return {
    months: ALL_MONTHS,
    rows,
    totalByMonth,
    grandTotal,
    etpTotalByMonth,
    etpGrandTotal: roundDays(grandTotal / divisor),
    availableResources: [...resourcesSet].sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
    availableRootActivities: [...rootActivitiesSet].sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
    availableResourceTypes: [...resourceTypesSet].sort((a, b) =>
      a.localeCompare(b, 'fr')
    ),
  };
}
