import { describe, expect, it } from 'vitest';
import { advance, extendGame, finishGame, toggleConfirmation, togglePenalty } from './engine';
import { formatClock, formatList, formatPercent } from './format';
import { computeSummary, getErrorCounts, getPlayerStats } from './stats';
import { MIN, SEC, T0, confirm, startedGame } from './test-utils';
import type { GameState } from './types';

/**
 * Spielt ein komplettes Spiel im normalen Modus mit einer Verlängerung (9 Runden).
 * Simon: 0 Fehler, Marvin: 1, Tino: 3, Malte: 4.
 */
function finishedExample(): GameState {
  const confirmations: string[][] = [
    ['p1', 'p2', 'p4'], // R1: Tino fehlt
    ['p1', 'p2', 'p3'], // R2: Malte fehlt
    ['p1', 'p2', 'p3', 'p4'], // R3: perfekt
    ['p1', 'p3'], // R4: Marvin, Malte fehlen
    ['p1', 'p2', 'p4'], // R5: Tino fehlt
    ['p1', 'p2', 'p3', 'p4'], // R6: perfekt
    ['p1', 'p2', 'p3'], // R7: Malte fehlt
    ['p1', 'p2', 'p4'], // R8: Tino fehlt
    ['p1', 'p2', 'p3'], // R9: Malte fehlt
  ];
  let state = startedGame(['Simon', 'Marvin', 'Tino', 'Malte']);
  confirmations.slice(0, 6).forEach((ids, i) => {
    state = confirm(state, ids, T0 + i * 10 * MIN + 30 * SEC);
  });
  state = advance(state, T0 + 60 * MIN).state;

  const extensionStart = T0 + 70 * MIN;
  state = extendGame(state, extensionStart).state;
  confirmations.slice(6).forEach((ids, i) => {
    state = confirm(state, ids, extensionStart + i * 10 * MIN + 30 * SEC);
  });
  state = advance(state, extensionStart + 30 * MIN).state;
  return finishGame(state, extensionStart + 31 * MIN).state;
}

describe('Statistik', () => {
  const state = finishedExample();
  const summary = computeSummary(state);

  it('zählt Fehler korrekt aus der Rundenhistorie', () => {
    expect(getErrorCounts(state)).toEqual({ p1: 0, p2: 1, p3: 3, p4: 4 });
    expect(summary.totalErrors).toBe(8);
  });

  it('berechnet Erfolgsquoten', () => {
    const rates = Object.fromEntries(summary.ranking.map((s) => [s.player.name, formatPercent(s.successRate)]));
    expect(rates).toEqual({
      Simon: '100 %',
      Marvin: '88,9 %',
      Tino: '66,7 %',
      Malte: '55,6 %',
    });
  });

  it('sortiert nach Gesamtzeit (Liefern plus Strafbiere)', () => {
    const ranking = summary.ranking;
    expect(ranking.map((s) => [s.rank, s.player.name, s.successes, s.errors])).toEqual([
      [1, 'Simon', 9, 0],
      [2, 'Marvin', 8, 1],
      [3, 'Malte', 5, 4],
      [4, 'Tino', 6, 3],
    ]);
    for (const stats of ranking) expect(stats.totalMs).toBe(stats.deliveryMs + stats.penaltyMs);
    for (let i = 1; i < ranking.length; i++) expect(ranking[i].totalMs).toBeGreaterThanOrEqual(ranking[i - 1].totalMs);
  });

  it('berücksichtigt die Verlängerung', () => {
    expect(summary.roundsPlayed).toBe(9);
    expect(summary.extensionCount).toBe(1);
    expect(summary.playedSeconds).toBe(90 * 60);
    expect(summary.ranking[0].results.map((r) => r.roundNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('zählt perfekte Runden und findet die fehlerhafteste Runde', () => {
    expect(summary.perfectRounds).toBe(2);
    expect(summary.worstRound).toEqual({ rounds: [{ group: 'main', roundNumber: 4 }], errors: 2 });
    expect(summary.bestPlayers.map((p) => p.name)).toEqual(['Simon']);
    expect(summary.mostErrorPlayers.map((p) => p.name)).toEqual(['Malte']);
  });

  it('Gleichstände: gleicher Rang und mehrere beste bzw. schlechteste Teilnehmer', () => {
    let game = startedGame(['Anna', 'Ben', 'Cem', 'Dana']);
    game = confirm(game, ['p1', 'p2'], T0 + MIN); // Cem, Dana: je 1 Fehler
    game = confirm(game, ['p1', 'p2', 'p3', 'p4'], T0 + 11 * MIN);
    game = confirm(game, ['p1', 'p2', 'p3', 'p4'], T0 + 21 * MIN);
    game = confirm(game, ['p3', 'p4', 'p1', 'p2'], T0 + 31 * MIN);
    game = confirm(game, ['p1', 'p2', 'p3', 'p4'], T0 + 41 * MIN);
    game = confirm(game, ['p1', 'p2'], T0 + 51 * MIN); // Cem, Dana: je 1 weiterer Fehler
    game = finishGame(advance(game, T0 + 60 * MIN).state, T0 + 60 * MIN).state;

    const tie = computeSummary(game);
    expect(tie.ranking.map((s) => [s.rank, s.player.name])).toEqual([
      [1, 'Anna'],
      [1, 'Ben'],
      [3, 'Cem'],
      [3, 'Dana'],
    ]);
    expect(tie.bestPlayers.map((p) => p.name)).toEqual(['Anna', 'Ben']);
    expect(tie.mostErrorPlayers.map((p) => p.name)).toEqual(['Cem', 'Dana']);
    expect(tie.worstRound).toEqual({
      rounds: [
        { group: 'main', roundNumber: 1 },
        { group: 'main', roundNumber: 6 },
      ],
      errors: 2,
    });
    expect(tie.perfectRounds).toBe(4);
  });

  it('fehlerfreies Spiel: keine fehlerhafteste Runde und niemand mit meisten Fehlern', () => {
    let game = startedGame(['Anna', 'Ben'], 'malte');
    for (let i = 0; i < 12; i += 1) game = confirm(game, ['p1', 'p2'], T0 + i * 5 * MIN + SEC);
    game = finishGame(advance(game, T0 + 60 * MIN).state, T0 + 60 * MIN).state;
    const perfect = computeSummary(game);
    expect(perfect.totalErrors).toBe(0);
    expect(perfect.perfectRounds).toBe(12);
    expect(perfect.worstRound).toBeNull();
    expect(perfect.mostErrorPlayers).toEqual([]);
    expect(getPlayerStats(game).every((s) => s.rank === 1 && s.successRate === 1)).toBe(true);
  });

  it('mehrere Verlängerungen im Malte-Spezial-Modus', () => {
    let game = advance(startedGame(['Anna'], 'malte'), T0 + 60 * MIN).state;
    // Verlängerungen starten im 5-Minuten-Raster: T0 + 65 bzw. T0 + 100
    game = advance(extendGame(game, T0 + 61 * MIN).state, T0 + 95 * MIN).state;
    game = advance(extendGame(game, T0 + 96 * MIN).state, T0 + 130 * MIN).state;
    game = finishGame(game, T0 + 131 * MIN).state;
    const result = computeSummary(game);
    expect(result.roundsPlayed).toBe(24);
    expect(result.extensionCount).toBe(2);
    expect(result.playedSeconds).toBe(120 * 60);
    expect(result.totalErrors).toBe(24);
  });
});

describe('Formatierung', () => {
  it('Zeit im Format MM:SS, auch über 60 Minuten', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(582)).toBe('09:42');
    expect(formatClock(3600)).toBe('60:00');
    expect(formatClock(74 * 60 + 12)).toBe('74:12');
  });

  it('Aufzählungen', () => {
    expect(formatList(['Simon'])).toBe('Simon');
    expect(formatList(['Simon', 'Tino'])).toBe('Simon und Tino');
    expect(formatList(['Simon', 'Marvin', 'Tino'])).toBe('Simon, Marvin und Tino');
  });
});

describe('Rangliste nach Zeit bis zum Haken', () => {
  it('summiert die Zeit bis zum Haken; X zählt die volle Runde; der letzte Haken zählt', () => {
    let game = startedGame(['Simon', 'Marvin', 'Tino']);
    // Runde 1: Simon nach 2 min, Marvin nach 5 min, Tino gar nicht
    game = toggleConfirmation(game, 'p1', T0 + 2 * MIN).state;
    game = toggleConfirmation(game, 'p2', T0 + 5 * MIN).state;
    // Runde 2: Simon hakt versehentlich nach 1 min ab, nimmt zurück und hakt nach 8 min neu ab
    game = advance(game, T0 + 10 * MIN).state;
    game = toggleConfirmation(game, 'p1', T0 + 11 * MIN).state;
    game = toggleConfirmation(game, 'p1', T0 + 11 * MIN + 30 * SEC).state;
    game = toggleConfirmation(game, 'p1', T0 + 18 * MIN).state;
    game = toggleConfirmation(game, 'p2', T0 + 13 * MIN).state;
    game = toggleConfirmation(game, 'p3', T0 + 19 * MIN).state;
    game = advance(game, T0 + 20 * MIN).state;

    const stats = getPlayerStats(game);
    const delivery = Object.fromEntries(stats.map((s) => [s.player.name, s.deliveryMs / MIN]));
    expect(delivery).toEqual({ Simon: 2 + 8, Marvin: 5 + 3, Tino: 10 + 9 });
    // Tino: Strafbier in Runde 2 nicht abgehakt (+10 min), danach 2 offen (+2 × 10 min)
    const penalty = Object.fromEntries(stats.map((s) => [s.player.name, s.penaltyMs / MIN]));
    expect(penalty).toEqual({ Simon: 0, Marvin: 0, Tino: 10 + 20 });
    expect(stats.map((s) => [s.rank, s.player.name, s.totalMs / MIN])).toEqual([
      [1, 'Marvin', 8],
      [2, 'Simon', 10],
      [3, 'Tino', 49],
    ]);
  });

  it('zählt die Zeit bis zum Strafbier-Haken; der letzte Haken zählt', () => {
    let game = startedGame(['Simon', 'Marvin']);
    game = toggleConfirmation(game, 'p1', T0 + MIN).state; // Marvin bekommt ein X
    game = advance(game, T0 + 10 * MIN).state;
    // Runde 2: Strafbier nach 1 min abgehakt, zurückgenommen, nach 3 min wieder abgehakt
    game = togglePenalty(game, 'p2', T0 + 11 * MIN).state;
    game = togglePenalty(game, 'p2', T0 + 12 * MIN).state;
    game = togglePenalty(game, 'p2', T0 + 13 * MIN).state;
    game = toggleConfirmation(game, 'p1', T0 + 11 * MIN).state;
    game = toggleConfirmation(game, 'p2', T0 + 14 * MIN).state;
    game = advance(game, T0 + 20 * MIN).state;
    const marvin = getPlayerStats(game).find((s) => s.player.name === 'Marvin')!;
    expect(marvin.results.map((r) => r.penaltyMs / MIN)).toEqual([0, 3]);
    expect(marvin.deliveryMs / MIN).toBe(10 + 4);
    expect(marvin.penaltyMs / MIN).toBe(3);
    expect(marvin.totalMs / MIN).toBe(17);
  });
});
