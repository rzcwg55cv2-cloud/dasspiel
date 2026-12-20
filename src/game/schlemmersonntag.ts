/**
 * Schlemmersonntag: Einmal pro Spiel – garantiert – taucht zu einem zufälligen Zeitpunkt in
 * der ersten Stunde ein kleines Pop-up auf („Kennen Sie schon den Schlemmersonntag?“) und
 * die ersten 20 Sekunden der Hymne laufen.
 *
 * Der Zeitpunkt wird aus dem Spielstart abgeleitet – nach dem Neuladen bleibt er gleich.
 * Er liegt immer 30 Sekunden nach einer vollen Minute und damit nie auf einem Rundenende.
 * War die App zu dem Zeitpunkt nicht offen (Display aus, andere App), wird das Pop-up
 * nachgeholt, sobald sie wieder offen ist – aber nur mitten in einer Minute, denn Runden
 * enden immer zur vollen Minute.
 */
import { alignToNextMinute } from './engine';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Frühestens nach 3, spätestens nach 56 Minuten der ersten Spielphase. */
const FIRST_MINUTE = 3;
const LAST_MINUTE = 56;

/** So lange bleibt das Pop-up stehen: Pop-Geräusch und 20 Sekunden Hymne. */
export const SCHLEMMER_DURATION_MS = 20_500;
/** Nachgeholt wird nur zwischen Sekunde 5 und 35 einer Minute (Ende spätestens bei :56) – mit Abstand zu jedem Rundenende. */
const CATCH_UP_FROM = 5 * SECOND;
const CATCH_UP_UNTIL = 35 * SECOND;

/** Rundenlänge des 7,5-Minuten-Takts – seine Runden enden auch zur halben Minute. */
const FAST_ROUND_MS = 450 * SECOND;

/** Ob ein Pop-up, das `offset` ms nach Beginn einer 7,5er-Phase aufgeht, sauber zwischen zwei Rundenenden liegt. */
function clearOfFastRoundEnds(offset: number): boolean {
  const sinceEnd = ((offset % FAST_ROUND_MS) + FAST_ROUND_MS) % FAST_ROUND_MS;
  return sinceEnd >= CATCH_UP_FROM && FAST_ROUND_MS - sinceEnd >= SCHLEMMER_DURATION_MS + 4 * SECOND;
}

export interface SchlemmerOptions {
  /** Ob im Spiel ein 7,5-Minuten-Takt läuft (dann nie auf dessen Rundenende). */
  fast?: boolean;
  /** Beginn der laufenden Spielphase – für die 7,5er-Rundenenden beim Nachholen; null bei der Verlängerungsfrage. */
  phaseStartedAt?: number | null;
}

export function getSchlemmerTime(startedAt: number, options: SchlemmerOptions = {}): number {
  const anchor = alignToNextMinute(startedAt);
  const span = LAST_MINUTE - FIRST_MINUTE + 1;
  const minutes = Array.from({ length: span }, (_, i) => FIRST_MINUTE + i).filter(
    (minute) => !options.fast || clearOfFastRoundEnds(minute * MINUTE + 30 * SECOND),
  );
  const minute = minutes[hash(Math.floor(startedAt / SECOND)) % minutes.length];
  return anchor + minute * MINUTE + 30 * SECOND;
}

export function isSchlemmerDue(startedAt: number, now: number, options: SchlemmerOptions = {}): boolean {
  if (now < getSchlemmerTime(startedAt, options)) return false;
  const second = now % MINUTE;
  if (second < CATCH_UP_FROM || second > CATCH_UP_UNTIL) return false;
  const { fast, phaseStartedAt } = options;
  return !fast || phaseStartedAt == null || clearOfFastRoundEnds(now - phaseStartedAt);
}

/** Ganzzahl-Hash, damit aufeinanderfolgende Startzeiten gut gestreute Minuten ergeben. */
function hash(value: number): number {
  let h = value | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}
