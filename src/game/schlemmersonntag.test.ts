import { describe, expect, it } from 'vitest';
import { getSchlemmerTime, isSchlemmerDue } from './schlemmersonntag';
import { MIN, SEC, T0 } from './test-utils';

describe('Schlemmersonntag', () => {
  it('kommt einmal in der ersten Stunde, nie auf einem Rundenende', () => {
    const minutes = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const startedAt = T0 + i * 7 * SEC;
      const phaseStart = Math.ceil(startedAt / MIN) * MIN;
      const offset = getSchlemmerTime(startedAt) - phaseStart;
      expect(offset).toBeGreaterThanOrEqual(3 * MIN + 30 * SEC);
      expect(offset).toBeLessThanOrEqual(56 * MIN + 30 * SEC);
      // 30 Sekunden nach der vollen Minute: Rundenenden (immer zur vollen Minute) sind weit weg.
      expect(offset % MIN).toBe(30 * SEC);
      minutes.add(offset / MIN);
    }
    // Zufällig verteilt statt immer zur selben Minute
    expect(minutes.size).toBeGreaterThan(40);
  });

  it('bleibt für dasselbe Spiel gleich', () => {
    expect(getSchlemmerTime(T0 + 12 * SEC)).toBe(getSchlemmerTime(T0 + 12 * SEC));
  });

  it('ist ab dem Zeitpunkt fällig und wird nachgeholt, wenn die App zu war', () => {
    const at = getSchlemmerTime(T0);
    expect(isSchlemmerDue(T0, at - 1)).toBe(false);
    expect(isSchlemmerDue(T0, at)).toBe(true);
    // Später nachgeholt – auch noch in der Verlängerung
    expect(isSchlemmerDue(T0, at + 7 * MIN)).toBe(true);
    expect(isSchlemmerDue(T0, at + 90 * MIN)).toBe(true);
  });

  it('wird nie kurz vor oder nach einem Rundenende nachgeholt', () => {
    const fullMinute = Math.ceil(getSchlemmerTime(T0) / MIN) * MIN + 5 * MIN;
    for (const offset of [-14 * SEC, -10 * SEC, -1, 0, 2 * SEC, 4 * SEC]) {
      expect(isSchlemmerDue(T0, fullMinute + offset)).toBe(false);
    }
    for (const offset of [5 * SEC, 20 * SEC, 35 * SEC]) {
      expect(isSchlemmerDue(T0, fullMinute + offset)).toBe(true);
    }
  });

  it('mit 7,5-Minuten-Takt nie auf oder kurz vor dessen Rundenende (auch zur halben Minute)', () => {
    for (let i = 0; i < 300; i++) {
      const startedAt = T0 + i * 7919 * SEC;
      const phaseStart = Math.ceil(startedAt / MIN) * MIN;
      const sinceEnd = (getSchlemmerTime(startedAt, { fast: true }) - phaseStart) % (450 * SEC);
      expect(sinceEnd).toBeGreaterThanOrEqual(5 * SEC);
      expect(450 * SEC - sinceEnd).toBeGreaterThanOrEqual(24 * SEC);
    }
    // Nachholen: nicht um 7:30, wohl aber zwischen zwei 7,5er-Rundenenden
    const phaseStartedAt = Math.ceil(T0 / MIN) * MIN;
    const later = phaseStartedAt + 58 * MIN;
    expect(isSchlemmerDue(T0, phaseStartedAt + 52 * MIN + 30 * SEC, { fast: true, phaseStartedAt })).toBe(false);
    expect(isSchlemmerDue(T0, phaseStartedAt + 52 * MIN + 20 * SEC, { fast: true, phaseStartedAt })).toBe(false);
    expect(isSchlemmerDue(T0, later + 20 * SEC, { fast: true, phaseStartedAt })).toBe(true);
  });
});
