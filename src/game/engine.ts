/**
 * Zentrale Spiellogik als reine Funktionen.
 *
 * Jede Aktion erhält den aktuellen Zustand und den Zeitpunkt `now` (ms seit Epoch)
 * und liefert einen neuen Zustand zurück. Die Zeit wird nie heruntergezählt,
 * sondern immer aus dem Startzeitpunkt der laufenden Spielphase abgeleitet.
 * Dadurch lässt sich der Spielstand nach Standby, Hintergrund oder Neuladen
 * exakt rekonstruieren.
 *
 * Es gibt bis zu zwei Rundenspuren, die parallel laufen: den Haupttakt (10 bzw. 5 Minuten)
 * und optional die 15-Minuten-Gruppe. Beide beginnen und enden mit der Spielphase.
 */
import { getOpenPenalties } from './penalties';
import {
  MAX_NAME_LENGTH,
  getGroupRoundDuration,
  getPhaseDuration,
  getPhaseOffset,
  getRoundsBeforePhase,
  getRoundsInPhase,
  getTotalDuration,
} from './rules';
import type {
  GameMode,
  GameState,
  GroupId,
  Player,
  RoundEvent,
  RoundResult,
  SpecialGroupId,
  TrackState,
  Transition,
} from './types';

export function createInitialState(
  players: Player[] = [],
  mode: GameMode = 'normal',
  slowGroupEnabled = false,
): GameState {
  return {
    version: 2,
    status: 'setup',
    mode,
    players,
    slowGroupEnabled,
    extensionCount: 0,
    phaseStartedAt: null,
    completedPlaySeconds: 0,
    currentRound: 0,
    currentConfirmations: {},
    currentConfirmedAt: {},
    currentPenaltiesPaid: {}, currentPenaltyPaidAt: {},
    roundHistory: [],
    slow: null,
    fast: null,
    startedAt: null,
    finishedAt: null,
  };
}

const unchanged = (state: GameState): Transition => ({ state, events: [] });

/** Leere Haken für eine neue Runde. */
const EMPTY_ROUND = {
  currentConfirmations: {},
  currentConfirmedAt: {},
  currentPenaltiesPaid: {},
  currentPenaltyPaidAt: {},
} as const satisfies Partial<TrackState>;

const MINUTE_MS = 60_000;

/**
 * Eine Spielphase beginnt immer zur nächsten vollen Minute. Die erste Runde wird dadurch
 * um bis zu 59 Sekunden länger, danach enden alle Runden zur vollen Minute – passend zur
 * Uhr im Spiel, bei der dann der Sekundenzeiger auf 12 steht.
 */
export function alignToNextMinute(time: number): number {
  return Math.ceil(time / MINUTE_MS) * MINUTE_MS;
}

/**
 * Eine Verlängerung setzt den ursprünglichen Rundenrhythmus fort: Sie beginnt zum nächsten
 * Zeitpunkt im Raster der ersten Phase (alle 10 bzw. bei Malte Spezial alle 5 Minuten ab dem
 * Spielbeginn). Die Runden enden also weiter zu denselben Minuten wie vorher.
 */
export function alignToRoundGrid(now: number, state: GameState): number {
  const anchor = alignToNextMinute(state.startedAt ?? now);
  const roundMs = getGroupRoundDuration(state.mode, 'main') * 1000;
  if (now <= anchor) return anchor;
  return anchor + Math.ceil((now - anchor) / roundMs) * roundMs;
}

// ---------------------------------------------------------------------------
// Taktgruppen
// ---------------------------------------------------------------------------

const SPECIAL_GROUPS: readonly SpecialGroupId[] = ['fast', 'slow'];

/** Taktgruppen, die im laufenden bzw. beendeten Spiel eine eigene Rundenspur haben (Haupttakt zuerst). */
export function activeGroups(state: GameState): GroupId[] {
  return ['main', ...SPECIAL_GROUPS.filter((group) => state[group] !== null)];
}

/** Ob die Spezialtakte vor Spielbeginn überhaupt wirken (Haken gesetzt, Modus Normal). */
export function areSpecialGroupsEnabled(state: GameState): boolean {
  return state.slowGroupEnabled && state.mode === 'normal';
}

/** Ob vor Spielbeginn eine Gruppe im gegebenen Spezialtakt zustande kommt. */
export function isGroupPlanned(state: GameState, group: SpecialGroupId): boolean {
  return areSpecialGroupsEnabled(state) && state.players.some((p) => p.group === group);
}

/** Ob vor Spielbeginn irgendein Spezialtakt zustande kommt. */
export function isSlowGroupPlanned(state: GameState): boolean {
  return SPECIAL_GROUPS.some((group) => isGroupPlanned(state, group));
}

/** Taktgruppe eines Teilnehmers. Ohne passende Spezialtakt-Spur spielt er im Haupttakt. */
export function groupOf(state: GameState, player: Player): GroupId {
  if (player.group === 'main') return 'main';
  const active = state.status === 'setup' ? isGroupPlanned(state, player.group) : state[player.group] !== null;
  return active ? player.group : 'main';
}

export function playersOf(state: GameState, group: GroupId): Player[] {
  return state.players.filter((p) => groupOf(state, p) === group);
}

export function getTrack(state: GameState, group: GroupId): TrackState | null {
  if (group !== 'main') return state[group];
  return {
    currentRound: state.currentRound,
    currentConfirmations: state.currentConfirmations,
    currentConfirmedAt: state.currentConfirmedAt,
    currentPenaltiesPaid: state.currentPenaltiesPaid,
    currentPenaltyPaidAt: state.currentPenaltyPaidAt,
    roundHistory: state.roundHistory,
  };
}

/** Offene Strafbiere der Taktgruppe – während des Spiels die der laufenden Runde. */
export function getPenalties(state: GameState, group: GroupId): Record<string, number> {
  return getOpenPenalties(getTrack(state, group)?.roundHistory ?? []);
}

function withTrack(state: GameState, group: GroupId, track: TrackState): GameState {
  return group === 'main' ? { ...state, ...track } : { ...state, [group]: track };
}

// ---------------------------------------------------------------------------
// Rundenauswertung
// ---------------------------------------------------------------------------

/**
 * Wertet alle Runden aus, deren Ende bis `now` erreicht wurde.
 *
 * - Jede Runde wird genau einmal ausgewertet.
 * - Haken gelten nur für die Runde, in der sie gesetzt wurden.
 * - Endet eine Spielphase, wird keine neue Runde gestartet, sondern auf die
 *   Verlängerungsentscheidung gewartet.
 */
export function advance(state: GameState, now: number): Transition {
  if (state.status !== 'running' || state.phaseStartedAt === null) return unchanged(state);

  let next = state;
  const events: RoundEvent[] = [];
  for (const group of activeGroups(state)) {
    const result = advanceTrack(next, group, state.phaseStartedAt, now);
    next = result.state;
    events.push(...result.events);
  }

  const phaseEndsAt = state.phaseStartedAt + getPhaseDuration(state.extensionCount) * 1000;
  if (now >= phaseEndsAt) {
    next = {
      ...next,
      status: 'extension-decision',
      phaseStartedAt: null,
      completedPlaySeconds: getTotalDuration(state.extensionCount),
      currentConfirmations: {},
      currentConfirmedAt: {},
      currentPenaltiesPaid: {}, currentPenaltyPaidAt: {},
      slow: next.slow && { ...next.slow, ...EMPTY_ROUND },
      fast: next.fast && { ...next.fast, ...EMPTY_ROUND },
    };
  }

  // Chronologisch; bei gleichzeitigem Rundenende zuerst der Haupttakt, dann 15 und 7,5 Minuten.
  const rank: Record<GroupId, number> = { main: 0, slow: 1, fast: 2 };
  events.sort((a, b) => a.endedAt - b.endedAt || rank[a.group] - rank[b.group]);
  return { state: next, events };
}

function advanceTrack(state: GameState, group: GroupId, phaseStartedAt: number, now: number): Transition {
  const roundDuration = getGroupRoundDuration(state.mode, group);
  const roundMs = roundDuration * 1000;
  const roundsBefore = getRoundsBeforePhase(roundDuration, state.extensionCount);
  const roundsInPhase = getRoundsInPhase(roundDuration, state.extensionCount);
  const players = playersOf(state, group);
  const events: RoundEvent[] = [];
  let track = getTrack(state, group);
  if (!track) return unchanged(state);
  let changed = false;

  for (;;) {
    const indexInPhase = track.currentRound - roundsBefore - 1;
    const endedAt = phaseStartedAt + (indexInPhase + 1) * roundMs;
    if (now < endedAt) break;
    if (track.roundHistory.some((r) => r.roundNumber === track!.currentRound)) break;

    const open = getOpenPenalties(track.roundHistory);
    const playerResults: Record<string, boolean> = {};
    const penaltiesPaid: Record<string, boolean> = {};
    const confirmedAt: Record<string, number> = {};
    const penaltyPaidAt: Record<string, number> = {};
    for (const player of players) {
      playerResults[player.id] = track.currentConfirmations[player.id] === true;
      if (playerResults[player.id]) confirmedAt[player.id] = track.currentConfirmedAt[player.id] ?? endedAt;
      if (open[player.id] && track.currentPenaltiesPaid[player.id]) {
        penaltiesPaid[player.id] = true;
        penaltyPaidAt[player.id] = track.currentPenaltyPaidAt[player.id] ?? endedAt;
      }
    }
    const result: RoundResult = {
      roundNumber: track.currentRound,
      playerResults,
      completedAt: endedAt,
      penaltiesPaid,
      confirmedAt,
      penaltyPaidAt,
    };
    const roundHistory: RoundResult[] = [...track.roundHistory, result];
    const phaseEnded = indexInPhase + 1 >= roundsInPhase;
    events.push({
      group,
      roundNumber: track.currentRound,
      endedAt,
      failedPlayerIds: players.filter((p) => !playerResults[p.id]).map((p) => p.id),
      doubledPenaltyIds: players.filter((p) => open[p.id] && !penaltiesPaid[p.id]).map((p) => p.id),
      penalties: getOpenPenalties(roundHistory),
      phaseEnded,
    });
    changed = true;

    if (phaseEnded) {
      // Die letzte Runde der Phase bleibt die aktuelle, bis verlängert wird.
      track = { ...track, roundHistory, currentConfirmations: {}, currentConfirmedAt: {}, currentPenaltiesPaid: {}, currentPenaltyPaidAt: {} };
      break;
    }
    track = {
      currentRound: track.currentRound + 1,
      currentConfirmations: {},
      currentConfirmedAt: {},
      currentPenaltiesPaid: {}, currentPenaltyPaidAt: {},
      roundHistory,
    };
  }

  return { state: changed ? withTrack(state, group, track) : state, events };
}

// ---------------------------------------------------------------------------
// Teilnehmerverwaltung (nur vor Spielbeginn)
// ---------------------------------------------------------------------------

export type AddPlayerError = 'empty' | 'duplicate' | 'too-long' | 'locked';

export function normalizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function nameKey(name: string): string {
  return normalizeName(name).toLocaleLowerCase('de-DE');
}

export function validatePlayerName(players: Player[], raw: string): AddPlayerError | null {
  const name = normalizeName(raw);
  if (name === '') return 'empty';
  if (name.length > MAX_NAME_LENGTH) return 'too-long';
  if (players.some((p) => nameKey(p.name) === nameKey(name))) return 'duplicate';
  return null;
}

export function addPlayer(
  state: GameState,
  raw: string,
  createId: () => string = createPlayerId,
): { state: GameState; error: AddPlayerError | null } {
  if (state.status !== 'setup') return { state, error: 'locked' };
  const error = validatePlayerName(state.players, raw);
  if (error) return { state, error };
  const player: Player = { id: createId(), name: normalizeName(raw), group: 'main' };
  return { state: { ...state, players: [...state.players, player] }, error: null };
}

export function removePlayer(state: GameState, playerId: string): GameState {
  if (state.status !== 'setup') return state;
  const players = state.players.filter((p) => p.id !== playerId);
  return players.length === state.players.length ? state : { ...state, players };
}

export function setMode(state: GameState, mode: GameMode): GameState {
  if (state.status !== 'setup' || state.mode === mode) return state;
  return { ...state, mode };
}

export function setSlowGroupEnabled(state: GameState, enabled: boolean): GameState {
  if (state.status !== 'setup' || state.slowGroupEnabled === enabled) return state;
  return { ...state, slowGroupEnabled: enabled };
}

/** Schiebt einen Teilnehmer in den Haupttakt oder in einen Spezialtakt (7,5 bzw. 15 Minuten). */
export function setPlayerGroup(state: GameState, playerId: string, group: GroupId): GameState {
  if (state.status !== 'setup') return state;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.group === group) return state;
  return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, group } : p)) };
}

/** Setzt den Avatar eines Teilnehmers (Emoji) oder entfernt ihn (null → Initiale). */
export function setPlayerAvatar(state: GameState, playerId: string, avatar: string | null): GameState {
  if (state.status !== 'setup') return state;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || (player.avatar ?? null) === avatar) return state;
  return {
    ...state,
    players: state.players.map((p) => {
      if (p.id !== playerId) return p;
      if (avatar === null) {
        const { avatar: _removed, ...rest } = p;
        return rest;
      }
      return { ...p, avatar };
    }),
  };
}

export type StartBlocker = 'no-players' | 'no-main-players';

/** Warum das Spiel (noch) nicht starten kann; null, wenn alles passt. */
export function getStartBlocker(state: GameState): StartBlocker | null {
  if (state.players.length === 0) return 'no-players';
  if (state.players.every((p) => groupOf(state, p) !== 'main')) return 'no-main-players';
  return null;
}

export function createPlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ---------------------------------------------------------------------------
// Spielablauf
// ---------------------------------------------------------------------------

/** Startet ein neues Spiel mit den vorhandenen Teilnehmern, Modus und Taktgruppen. */
export function startGame(state: GameState, now: number): Transition {
  if (state.status !== 'setup' && state.status !== 'finished') return unchanged(state);
  const setup = createInitialState(state.players, state.mode, state.slowGroupEnabled);
  if (getStartBlocker(setup) !== null) return unchanged(state);
  return {
    state: {
      ...setup,
      status: 'running',
      phaseStartedAt: alignToNextMinute(now),
      currentRound: 1,
      slow: isGroupPlanned(setup, 'slow') ? { currentRound: 1, ...EMPTY_ROUND, roundHistory: [] } : null,
      fast: isGroupPlanned(setup, 'fast') ? { currentRound: 1, ...EMPTY_ROUND, roundHistory: [] } : null,
      startedAt: now,
    },
    events: [],
  };
}

/** Setzt oder entfernt den Haken eines Teilnehmers in der laufenden Runde seiner Gruppe. */
export function toggleConfirmation(state: GameState, playerId: string, now: number): Transition {
  const { state: current, events } = advance(state, now);
  if (current.status !== 'running') return { state: current, events };
  const player = current.players.find((p) => p.id === playerId);
  if (!player) return { state: current, events };

  const group = groupOf(current, player);
  const track = getTrack(current, group)!;
  const currentConfirmations = { ...track.currentConfirmations };
  const currentConfirmedAt = { ...track.currentConfirmedAt };
  // Wird ein Haken zurückgenommen und neu gesetzt, zählt der zuletzt gesetzte.
  if (currentConfirmations[playerId]) {
    delete currentConfirmations[playerId];
    delete currentConfirmedAt[playerId];
  } else {
    currentConfirmations[playerId] = true;
    currentConfirmedAt[playerId] = now;
  }

  return { state: withTrack(current, group, { ...track, currentConfirmations, currentConfirmedAt }), events };
}

/**
 * Hakt das offene Strafbier eines Teilnehmers für die laufende Runde ab – oder nimmt den
 * Haken wieder weg. Ohne offenes Strafbier passiert nichts.
 */
export function togglePenalty(state: GameState, playerId: string, now: number): Transition {
  const { state: current, events } = advance(state, now);
  if (current.status !== 'running') return { state: current, events };
  const player = current.players.find((p) => p.id === playerId);
  if (!player) return { state: current, events };

  const group = groupOf(current, player);
  if (!getPenalties(current, group)[playerId]) return { state: current, events };
  const track = getTrack(current, group)!;
  const currentPenaltiesPaid = { ...track.currentPenaltiesPaid };
  const currentPenaltyPaidAt = { ...track.currentPenaltyPaidAt };
  // Wird der Haken zurückgenommen und neu gesetzt, zählt der zuletzt gesetzte.
  if (currentPenaltiesPaid[playerId]) {
    delete currentPenaltiesPaid[playerId];
    delete currentPenaltyPaidAt[playerId];
  } else {
    currentPenaltiesPaid[playerId] = true;
    currentPenaltyPaidAt[playerId] = now;
  }

  return { state: withTrack(current, group, { ...track, currentPenaltiesPaid, currentPenaltyPaidAt }), events };
}

/** Startet eine weitere 30-Minuten-Phase. Nur während der Verlängerungsentscheidung möglich. */
export function extendGame(state: GameState, now: number): Transition {
  const { state: current, events } = advance(state, now);
  if (current.status !== 'extension-decision') return { state: current, events };

  const extensionCount = current.extensionCount + 1;
  const firstRound = (group: GroupId) =>
    getRoundsBeforePhase(getGroupRoundDuration(current.mode, group), extensionCount) + 1;
  return {
    state: {
      ...current,
      status: 'running',
      extensionCount,
      phaseStartedAt: alignToRoundGrid(now, current),
      completedPlaySeconds: getPhaseOffset(extensionCount),
      currentRound: firstRound('main'),
      currentConfirmations: {},
      currentConfirmedAt: {},
      currentPenaltiesPaid: {}, currentPenaltyPaidAt: {},
      slow: current.slow && { ...current.slow, currentRound: firstRound('slow'), ...EMPTY_ROUND },
      fast: current.fast && { ...current.fast, currentRound: firstRound('fast'), ...EMPTY_ROUND },
    },
    events,
  };
}

/** Beendet das Spiel endgültig. Nur während der Verlängerungsentscheidung möglich. */
export function finishGame(state: GameState, now: number): Transition {
  const { state: current, events } = advance(state, now);
  if (current.status !== 'extension-decision') return { state: current, events };
  return { state: { ...current, status: 'finished', finishedAt: now }, events };
}

/** Bricht das laufende Spiel ab. Teilnehmer, Modus und Gruppen bleiben für ein neues Spiel erhalten. */
export function cancelGame(state: GameState): GameState {
  if (state.status !== 'running' && state.status !== 'extension-decision') return state;
  return createInitialState(state.players, state.mode, state.slowGroupEnabled);
}

/** Zurück zum Startbildschirm mit leerer Teilnehmerliste. */
export function newGame(state: GameState): GameState {
  if (state.status !== 'finished') return state;
  return createInitialState();
}

/** Neues Spiel mit denselben Teilnehmern, demselben Modus und denselben Gruppen. */
export function restartWithSameGroup(state: GameState, now: number): Transition {
  if (state.status !== 'finished') return unchanged(state);
  return startGame(state, now);
}

// ---------------------------------------------------------------------------
// Abgeleitete Zeitwerte für die Anzeige
// ---------------------------------------------------------------------------

export interface GameClock {
  group: GroupId;
  roundNumber: number;
  /** 1-basierte Nummer der Runde innerhalb der aktuellen Spielphase. */
  roundInPhase: number;
  roundsInPhase: number;
  /** Letzte Runde der aktuellen Spielphase (über alle Phasen gezählt). */
  lastRoundOfPhase: number;
  roundEndsAt: number;
  roundRemainingMs: number;
  roundDurationMs: number;
  /** Restzeit der Runde in ganzen Sekunden (aufgerundet, wie bei einer Stoppuhr). */
  roundRemainingSeconds: number;
  phaseElapsedMs: number;
  phaseDurationMs: number;
  phaseProgress: number;
  /** Gesamte bisherige Spielzeit in Sekunden. */
  playedSeconds: number;
  /** Geplante Gesamtspielzeit bis zum Ende der aktuellen Phase in Sekunden. */
  plannedSeconds: number;
}

/** Liefert die Uhrwerte einer Taktgruppe in einer laufenden Spielphase, sonst null. */
export function getClock(state: GameState, now: number, group: GroupId = 'main'): GameClock | null {
  if (state.status !== 'running' || state.phaseStartedAt === null) return null;
  const track = getTrack(state, group);
  if (!track) return null;

  const roundDuration = getGroupRoundDuration(state.mode, group);
  const roundDurationMs = roundDuration * 1000;
  const roundsBefore = getRoundsBeforePhase(roundDuration, state.extensionCount);
  const roundsInPhase = getRoundsInPhase(roundDuration, state.extensionCount);
  const phaseDurationMs = getPhaseDuration(state.extensionCount) * 1000;
  const roundInPhase = track.currentRound - roundsBefore;
  const roundEndsAt = state.phaseStartedAt + roundInPhase * roundDurationMs;
  const phaseElapsedMs = clamp(now - state.phaseStartedAt, 0, phaseDurationMs);
  // Die erste Runde einer Phase kann bis zu 59 Sekunden länger sein (Start zur vollen Minute).
  const roundRemainingMs = Math.max(0, roundEndsAt - now);

  return {
    group,
    roundNumber: track.currentRound,
    roundInPhase,
    roundsInPhase,
    lastRoundOfPhase: roundsBefore + roundsInPhase,
    roundEndsAt,
    roundRemainingMs,
    roundDurationMs,
    roundRemainingSeconds: Math.ceil(roundRemainingMs / 1000),
    phaseElapsedMs,
    phaseDurationMs,
    phaseProgress: phaseElapsedMs / phaseDurationMs,
    playedSeconds: state.completedPlaySeconds + Math.floor(phaseElapsedMs / 1000),
    plannedSeconds: getTotalDuration(state.extensionCount),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
