/**
 * Weihnachtsversion: Vom 1. bis einschließlich 26. Dezember liegt in der App Schnee.
 * Ab dem 27. Dezember sieht sie automatisch wieder aus wie immer – nach dem Datum auf dem Handy.
 */
export function isChristmas(date: Date): boolean {
  return date.getMonth() === 11 && date.getDate() <= 26;
}
