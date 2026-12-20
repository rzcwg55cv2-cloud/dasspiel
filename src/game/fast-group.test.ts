import { describe, expect, it } from 'vitest';
import { estimateBeer } from './beer';
import {
  advance,
  activeGroups,
  extendGame,
  getClock,
  getStartBlocker,
  groupOf,
  setMode,
  setPlayerGroup,
  setSlowGroupEnabled,
  startGame,
  toggleConfirmation,
} from './engine';
import { getGroupLabel, getGroupTitle } from './rules';
import { computeSummary } from './stats';
import { deserializeState } from './storage';
import { MIN, SEC, T0, setupState } from './test-utils';
import type { GameState } from './types';

/** Simon (p1) im 10-Minuten-Takt, Anna (p2) im 7,5-Minuten-Takt, Malte (p3) im 15-Minuten-Takt. */
function threeTakts(): GameState {
  let state = setupState(['Simon', 'Anna', 'Malte']);
  state = setSlowGroupEnabled(state, true);
  state = setPlayerGroup(state, 'p2', 'fast');
  return setPlayerGroup(state, 'p3', 'slow');
}

describe('7,5-Minuten-Takt', () => {
  it('läuft als eigene Spur neben 10 und 15 Minuten', () => {
    const game = startGame(threeTakts(), T0).state;
    expect(activeGroups(game)).toEqual(['main', 'fast', 'slow']);
    expect(game.fast?.currentRound).toBe(1);
    expect(getClock(game, T0, 'fast')?.roundRemainingSeconds).toBe(450);
    expect(getClock(game, T0, 'fast')?.roundsInPhase).toBe(8);
    expect(groupOf(game, game.players[1])).toBe('fast');
  });

  it('heißt „7,5 Min.“ bzw. „7,5-MINUTEN-TAKT“', () => {
    expect(getGroupLabel('normal', 'fast')).toBe('7,5 Min.');
    expect(getGroupTitle('normal', 'fast')).toBe('7,5-MINUTEN-TAKT');
  });

  it('wertet alle 7,5 Minuten aus – jede zweite Runde endet zur halben Minute', () => {
    let game = startGame(threeTakts(), T0).state;
    game = toggleConfirmation(game, 'p2', T0 + 3 * MIN).state;
    const first = advance(game, T0 + 7 * MIN + 30 * SEC);
    expect(first.events.map((e) => [e.group, e.roundNumber])).toEqual([['fast', 1]]);
    expect(first.events[0].failedPlayerIds).toEqual([]);

    const second = advance(first.state, T0 + 15 * MIN);
    expect(second.events.map((e) => [e.group, e.roundNumber])).toEqual([
      ['main', 1],
      ['slow', 1],
      ['fast', 2],
    ]);
    expect(second.events[2].failedPlayerIds).toEqual(['p2']);
    expect(second.state.fast?.currentRound).toBe(3);
  });

  it('hat nach 60 Minuten 8 Runden und je Verlängerung 4 weitere', () => {
    let game = startGame(threeTakts(), T0).state;
    game = advance(game, T0 + 60 * MIN).state;
    expect(game.status).toBe('extension-decision');
    expect(game.fast?.roundHistory).toHaveLength(8);
    game = extendGame(game, T0 + 61 * MIN).state;
    expect(getClock(game, T0 + 70 * MIN, 'fast')?.roundsInPhase).toBe(4);
    game = advance(game, T0 + 100 * MIN).state;
    expect(game.fast?.roundHistory).toHaveLength(12);
  });

  it('wirkt nur mit Haken „Spezialtakte“ und nicht bei Malte Spezial', () => {
    expect(startGame(setSlowGroupEnabled(threeTakts(), false), T0).state.fast).toBeNull();
    expect(startGame(setMode(threeTakts(), 'malte'), T0).state.fast).toBeNull();
  });

  it('mindestens eine Person muss im 10-Minuten-Takt spielen', () => {
    const state = setPlayerGroup(threeTakts(), 'p1', 'fast');
    expect(getStartBlocker(state)).toBe('no-main-players');
  });

  it('rechnet 0,2 l je Runde: 8 Kölsch pro Stunde, 4 je Verlängerung', () => {
    expect(estimateBeer(threeTakts())).toEqual({ glasses: 6 + 8 + 4, extensionGlasses: 3 + 4 + 2 });
  });

  it('bleibt beim Neuladen erhalten und hat eine eigene Rangliste', () => {
    let game = startGame(threeTakts(), T0).state;
    game = toggleConfirmation(game, 'p2', T0 + MIN).state;
    game = advance(game, T0 + 8 * MIN).state;
    const restored = deserializeState(JSON.stringify(game));
    expect(restored.recovered).toBe(false);
    expect(restored.state.fast).toEqual(game.fast);
    expect(computeSummary(advance(game, T0 + 60 * MIN).state).groups.map((g) => g.group)).toEqual(['main', 'fast', 'slow']);
  });
});
