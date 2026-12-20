/**
 * Saisonale Deko – richtet sich nach dem Datum auf dem Handy, Spiel und Farben bleiben gleich.
 *
 * - Weihnachtsversion: 1. bis einschließlich 26. Dezember (Schnee).
 * - Karnevalsversion: am 11.11. und von Weiberfastnacht bis Veilchendienstag (Konfetti,
 *   Luftschlangen, Narrenkappe, Tusch). Ab Aschermittwoch ist alles wieder wie immer.
 */
export type Season = 'xmas' | 'karneval';

export function isChristmas(date: Date): boolean {
  return date.getMonth() === 11 && date.getDate() <= 26;
}

/** Ostersonntag (gregorianisch, anonymer Algorithmus nach Meeus/Jones/Butcher). */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** Aschermittwoch: 46 Tage vor Ostern. */
export function ashWednesday(year: number): Date {
  const easter = easterSunday(year);
  return new Date(year, easter.getMonth(), easter.getDate() - 46);
}

/** Straßenkarneval: Weiberfastnacht (6 Tage vor Aschermittwoch) bis einschließlich Veilchendienstag. */
export function isKarneval(date: Date): boolean {
  if (date.getMonth() === 10 && date.getDate() === 11) return true;
  const ash = ashWednesday(date.getFullYear());
  const start = new Date(ash.getFullYear(), ash.getMonth(), ash.getDate() - 6);
  return date >= start && date < ash;
}

export function getSeason(date: Date): Season | null {
  if (isChristmas(date)) return 'xmas';
  if (isKarneval(date)) return 'karneval';
  return null;
}
