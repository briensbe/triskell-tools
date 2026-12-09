export interface IsoWeek {
  year: number;
  week: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Construit une date locale à midi pour éviter les décalages de fuseau et d'heure d'été. */
export function localNoon(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/** Interprète un `tri` au format YYYYMMDD ; renvoie null si invalide. */
export function parseTri(tri: string): Date | null {
  if (!/^\d{8}$/.test(tri)) return null;
  const year = Number(tri.slice(0, 4));
  const month = Number(tri.slice(4, 6));
  const day = Number(tri.slice(6, 8));
  const date = localNoon(year, month, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatTri(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number): Date {
  return localNoon(date.getFullYear(), date.getMonth() + 1, date.getDate() + days);
}

/** Semaine ISO 8601 (le jeudi détermine l'année de la semaine). */
export function isoWeekOf(date: Date): IsoWeek {
  const dow = (date.getDay() + 6) % 7; // lundi = 0
  const thursday = addDays(date, 3 - dow);
  const year = thursday.getFullYear();
  const firstThursday = localNoon(year, 1, 4);
  const firstDow = (firstThursday.getDay() + 6) % 7;
  const week1Thursday = addDays(firstThursday, 3 - firstDow);
  const week = Math.round((thursday.getTime() - week1Thursday.getTime()) / DAY_MS / 7) + 1;
  return { year, week };
}

export function mondayOf(year: number, week: number): Date {
  const jan4 = localNoon(year, 1, 4);
  const dow = (jan4.getDay() + 6) % 7;
  const week1Monday = addDays(jan4, -dow);
  return addDays(week1Monday, (week - 1) * 7);
}

/** Clé triable de la forme `2026-W07`. */
export function weekKey(week: IsoWeek): string {
  return `${week.year}-W${pad(week.week)}`;
}

export function parseWeekKey(key: string): IsoWeek | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(key);
  return match ? { year: Number(match[1]), week: Number(match[2]) } : null;
}

export function compareWeeks(a: IsoWeek, b: IsoWeek): number {
  return a.year - b.year || a.week - b.week;
}

/** Liste les semaines de `start` à `end` incluses ; les bornes inversées sont permutées. */
export function listWeeks(start: IsoWeek, end: IsoWeek): IsoWeek[] {
  const [from, to] = compareWeeks(start, end) <= 0 ? [start, end] : [end, start];
  const weeks: IsoWeek[] = [];
  let cursor = mondayOf(from.year, from.week);
  const last = weekKey(to);
  for (;;) {
    const current = isoWeekOf(cursor);
    weeks.push(current);
    if (weekKey(current) === last) break;
    cursor = addDays(cursor, 7);
  }
  return weeks;
}
