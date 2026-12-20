import { describe, expect, it } from 'vitest';
import { isChristmas } from './season';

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
