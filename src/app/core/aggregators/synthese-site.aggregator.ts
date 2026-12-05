import {
  KNOWN_PARENT_TYPES,
  SyntheseSiteFilters,
  SyntheseSiteResult,
  SyntheseSiteRow,
  TimesheetEntry,
  roundDays,
} from '../models';

const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function buildSyntheseSite(
  entries: readonly TimesheetEntry[],
  filters: SyntheseSiteFilters
): SyntheseSiteResult {
  const parentTypesSet = new Set<string>();
  for (const e of entries) {
    if (e.typeParentDirect) parentTypesSet.add(e.typeParentDirect);
  }

  const availableParentTypes = [...parentTypesSet].sort((a, b) => {
    const ia = KNOWN_PARENT_TYPES.indexOf(a as never);
    const ib = KNOWN_PARENT_TYPES.indexOf(b as never);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'fr');
  });

  const needle = filters.search.trim().toLowerCase();
  const activeTypes =
    filters.parentTypes.length > 0 ? new Set(filters.parentTypes) : null;

  const rowsMap = new Map<string, SyntheseSiteRow>();
  const totalByMonth: Record<number, number> = {};
  for (const m of ALL_MONTHS) totalByMonth[m] = 0;
  let grandTotal = 0;

  for (const entry of entries) {
    if (activeTypes && !activeTypes.has(entry.typeParentDirect)) {
      continue;
    }
    if (
      needle &&
      !entry.unite.toLowerCase().includes(needle) &&
      !entry.codeActiviteRacine.toLowerCase().includes(needle) &&
      !entry.activiteRacine.toLowerCase().includes(needle) &&
      !entry.codeParentDirect.toLowerCase().includes(needle) &&
      !entry.libelleParentDirect.toLowerCase().includes(needle) &&
      !entry.typeParentDirect.toLowerCase().includes(needle)
    ) {
      continue;
    }

    const unite = entry.unite || '(vide)';
    const codeActiviteRacine = entry.codeActiviteRacine || '';
    const activiteRacine = entry.activiteRacine || '(vide)';
    const codeParentDirect = entry.codeParentDirect || '';
    const libelleParentDirect = entry.libelleParentDirect || '(vide)';
    const typeParentDirect = entry.typeParentDirect || '(vide)';

    const key = [
      unite,
      codeActiviteRacine,
      activiteRacine,
      codeParentDirect,
      libelleParentDirect,
      typeParentDirect,
    ].join('||');

    let row = rowsMap.get(key);
    if (!row) {
      const months: Record<number, number> = {};
      for (const m of ALL_MONTHS) months[m] = 0;
      row = {
        unite,
        codeActiviteRacine,
        activiteRacine,
        codeParentDirect,
        libelleParentDirect,
        typeParentDirect,
        months,
        total: 0,
      };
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

  const rows = [...rowsMap.values()].sort((a, b) => {
    return (
      a.unite.localeCompare(b.unite, 'fr') ||
      a.codeActiviteRacine.localeCompare(b.codeActiviteRacine, 'fr') ||
      a.activiteRacine.localeCompare(b.activiteRacine, 'fr') ||
      a.codeParentDirect.localeCompare(b.codeParentDirect, 'fr') ||
      a.libelleParentDirect.localeCompare(b.libelleParentDirect, 'fr')
    );
  });

  return {
    months: ALL_MONTHS,
    rows,
    totalByMonth,
    grandTotal,
    availableParentTypes,
  };
}
