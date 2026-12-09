import { describe, expect, it } from 'vitest';
import {
  addDays,
  compareWeeks,
  formatTri,
  isoWeekOf,
  listWeeks,
  localNoon,
  mondayOf,
  parseTri,
  parseWeekKey,
  weekKey,
} from './iso-week.utils';

describe('iso-week.utils', () => {
  it('calcule la semaine ISO, y compris autour du changement d\'année', () => {
    expect(isoWeekOf(localNoon(2026, 1, 1))).toEqual({ year: 2026, week: 1 });
    expect(isoWeekOf(localNoon(2025, 12, 29))).toEqual({ year: 2026, week: 1 });
    expect(isoWeekOf(localNoon(2026, 12, 9))).toEqual({ year: 2026, week: 50 });
    expect(isoWeekOf(localNoon(2026, 12, 28))).toEqual({ year: 2026, week: 53 });
    expect(isoWeekOf(localNoon(2027, 1, 3))).toEqual({ year: 2026, week: 53 });
    expect(isoWeekOf(localNoon(2027, 1, 4))).toEqual({ year: 2027, week: 1 });
  });

  it('retrouve le lundi d\'une semaine ISO', () => {
    expect(formatTri(mondayOf(2026, 1))).toBe('20251229');
    expect(formatTri(mondayOf(2026, 50))).toBe('20261207');
    expect(formatTri(mondayOf(2026, 53))).toBe('20261228');
  });

  it('liste les semaines à cheval sur deux années et permute les bornes inversées', () => {
    const keys = listWeeks({ year: 2026, week: 52 }, { year: 2027, week: 1 }).map(weekKey);
    expect(keys).toEqual(['2026-W52', '2026-W53', '2027-W01']);
    expect(
      listWeeks({ year: 2027, week: 1 }, { year: 2026, week: 52 }).map(weekKey)
    ).toEqual(keys);
  });

  it('parse un tri valide et rejette les valeurs invalides', () => {
    expect(formatTri(parseTri('20260105')!)).toBe('20260105');
    expect(parseTri('20260230')).toBeNull();
    expect(parseTri('05/01/2026')).toBeNull();
    expect(parseTri('')).toBeNull();
  });

  it('gère les clés et comparaisons de semaines', () => {
    expect(weekKey({ year: 2026, week: 7 })).toBe('2026-W07');
    expect(parseWeekKey('2026-W07')).toEqual({ year: 2026, week: 7 });
    expect(parseWeekKey('x')).toBeNull();
    expect(compareWeeks({ year: 2026, week: 53 }, { year: 2027, week: 1 })).toBeLessThan(0);
    expect(formatTri(addDays(localNoon(2026, 12, 31), 1))).toBe('20270101');
  });
});
