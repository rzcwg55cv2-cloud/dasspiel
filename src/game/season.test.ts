import { describe, expect, it } from 'vitest';
import { ashWednesday, easterSunday, getNewYear, getSeason, isChristmas, isKarneval, isMidnightFinale } from './season';

describe('Weihnachtsversion', () => {
  it('gilt vom 1. bis 26. Dezember, ab dem 27. nicht mehr', () => {
    expect(isChristmas(new Date(2026, 10, 30, 23, 59))).toBe(false);
    expect(isChristmas(new Date(2026, 11, 1, 0, 0))).toBe(true);
    expect(isChristmas(new Date(2026, 11, 20, 18, 0))).toBe(true);
    expect(isChristmas(new Date(2026, 11, 26, 23, 59))).toBe(true);
    expect(isChristmas(new Date(2026, 11, 27, 0, 0))).toBe(false);
    expect(isChristmas(new Date(2027, 0, 1))).toBe(false);
  });
});

describe('Silvesterversion', () => {
  it('gilt am 31.12. und bis Neujahr 6 Uhr', () => {
    expect(getSeason(new Date(2026, 11, 30, 23, 59))).toBeNull();
    expect(getSeason(new Date(2026, 11, 31, 0, 0))).toBe('silvester');
    expect(getSeason(new Date(2026, 11, 31, 23, 59))).toBe('silvester');
    expect(getSeason(new Date(2027, 0, 1, 5, 59))).toBe('silvester');
    expect(getSeason(new Date(2027, 0, 1, 6, 0))).toBeNull();
  });

  it('feiert vor und nach Mitternacht dasselbe Jahr, großes Feuerwerk ab 0 Uhr', () => {
    expect(getNewYear(new Date(2026, 11, 31, 23, 59))).toBe(2027);
    expect(getNewYear(new Date(2027, 0, 1, 0, 1))).toBe(2027);
    expect(isMidnightFinale(new Date(2026, 11, 31, 23, 59))).toBe(false);
    expect(isMidnightFinale(new Date(2027, 0, 1, 0, 0))).toBe(true);
    expect(isMidnightFinale(new Date(2027, 0, 1, 0, 10))).toBe(false);
  });
});

describe('Karnevalsversion', () => {
  it('berechnet Ostern und Aschermittwoch richtig', () => {
    expect(easterSunday(2026).toDateString()).toBe(new Date(2026, 3, 5).toDateString());
    expect(easterSunday(2027).toDateString()).toBe(new Date(2027, 2, 28).toDateString());
    expect(easterSunday(2028).toDateString()).toBe(new Date(2028, 3, 16).toDateString());
    expect(ashWednesday(2027).toDateString()).toBe(new Date(2027, 1, 10).toDateString());
    expect(ashWednesday(2028).toDateString()).toBe(new Date(2028, 2, 1).toDateString());
  });

  it('gilt 2027 von Weiberfastnacht (4.2.) bis Veilchendienstag (9.2.)', () => {
    expect(isKarneval(new Date(2027, 1, 3, 23, 59))).toBe(false);
    expect(isKarneval(new Date(2027, 1, 4, 0, 0))).toBe(true);
    expect(isKarneval(new Date(2027, 1, 8, 11, 11))).toBe(true);
    expect(isKarneval(new Date(2027, 1, 9, 23, 59))).toBe(true);
    expect(isKarneval(new Date(2027, 1, 10, 0, 0))).toBe(false);
  });

  it('gilt am 11.11., aber nicht am Tag davor oder danach', () => {
    expect(isKarneval(new Date(2026, 10, 10, 23, 59))).toBe(false);
    expect(isKarneval(new Date(2026, 10, 11, 11, 11))).toBe(true);
    expect(isKarneval(new Date(2026, 10, 12, 0, 0))).toBe(false);
  });

  it('liefert die passende Saison', () => {
    expect(getSeason(new Date(2026, 11, 20))).toBe('xmas');
    expect(getSeason(new Date(2027, 1, 6))).toBe('karneval');
    expect(getSeason(new Date(2027, 5, 1))).toBeNull();
  });
});
