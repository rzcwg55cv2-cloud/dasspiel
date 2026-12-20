import { useRef, type ReactNode } from 'react';
import { activeGroups, getClock, getPenalties, getTrack, playersOf, type GameClock } from '../game/engine';
import { getGroupLabel, getGroupRoundDuration, getModeLabel } from '../game/rules';
import type { GameState, GroupId, Player, RoundEvent, RoundResult } from '../game/types';
import { AnalogClock } from './AnalogClock';
import { Avatar } from './Avatar';
import { CheckIcon, MenuIcon, StatusMark, type MarkState } from './icons';
import { KoelschGlass } from './KoelschGlass';

/** So lange wird ein rotes X nach Rundenende angezeigt, bevor der graue Kreis zurückkehrt. */
const MISSED_FLASH_MS = 4500;
/** Schutz gegen versehentliches Doppeltippen auf dieselbe Zeile. */
const TAP_GUARD_MS = 350;

interface Props {
  state: GameState;
  errorCounts: Record<string, number>;
  liveRounds: RoundEvent[];
  now: number;
  onToggle: (playerId: string) => void;
  onTogglePenalty: (playerId: string) => void;
  onOpenMenu: () => void;
}

export function GameScreen({ state, errorCounts, liveRounds, now, onToggle, onTogglePenalty, onOpenMenu }: Props) {
  const lastTap = useRef<Record<string, number>>({});
  const malte = state.mode === 'malte';
  const groups = activeGroups(state);
  const twoGroups = groups.length > 1;
  const missedIds = new Set(
    liveRounds.filter((e) => now - e.endedAt < MISSED_FLASH_MS).flatMap((e) => e.failedPlayerIds),
  );
  const colorIndex = new Map(state.players.map((p, i) => [p.id, i]));

  const handleTap = (key: string, action: () => void) => {
    const time = performance.now();
    if (time - (lastTap.current[key] ?? -Infinity) < TAP_GUARD_MS) return;
    lastTap.current[key] = time;
    try {
      navigator.vibrate?.(8);
    } catch {
      // nicht unterstützt
    }
    action();
  };

  return (
    <div
      className={`mx-auto min-h-dvh w-full px-safe pt-safe pb-safe quer:grid quer:max-w-6xl quer:grid-cols-2 quer:items-start quer:gap-6 quer:lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] ${
        twoGroups ? 'max-w-5xl' : 'max-w-2xl'
      }`}
    >
      {/* Querformat: Uhr und Gläser links (bleiben stehen), Takte und Namen rechts */}
      <section aria-label="Uhrzeit" className="quer:sticky quer:top-0 quer:flex quer:min-h-dvh quer:flex-col quer:justify-center quer:py-3">
        <header className="relative flex flex-col items-center pt-1 text-center">
          <span className="flex items-end gap-0.5">
            <span className="brand-text text-[1.512rem] leading-[2.1rem] font-black tracking-[0.16em] max-[389px]:text-[1.3rem] max-[359px]:text-[1.1rem] quer:max-lg:text-[1.15rem] quer:max-lg:leading-7"><span className="season-text season-text-tracked relative">DAS</span> <span className="season-text season-text-tracked relative">BIERSPIEL</span></span>
            <span className="season-hat relative mb-[0.22rem] inline-block quer:max-lg:mb-[0.1rem]">
              <KoelschGlass className="block h-[2.376rem] w-[1.188rem] max-[389px]:h-[2.05rem] max-[389px]:w-[1.025rem] max-[359px]:h-[1.75rem] max-[359px]:w-[0.875rem]" />
            </span>
          </span>
          <span
            className={`mt-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.25em] ${
              malte ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
            }`}
          >
            {getModeLabel(state.mode).toUpperCase()}
          </span>
          <button
            type="button"
            onClick={onOpenMenu}
            className="absolute top-0 -right-2 grid size-11 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="Menü"
          >
            <MenuIcon className="size-6" />
          </button>
        </header>

        {/* Uhrzeit in der Mitte, daneben je Takt ein Kölschglas, das sich mit der Runde leert. */}
        <div className="mt-5 flex items-center justify-center gap-3 sm:gap-8 quer:mt-3 quer:gap-3">
          <RoundGlass state={state} group={groups[0]} now={now} />
          <AnalogClock
            now={now}
            className="block size-[min(52vw,15rem)] shrink-0 drop-shadow-sm sm:size-72 quer:size-[min(54vh,calc(50vw-10rem),22rem)] quer:lg:size-[min(54vh,calc(40vw-11rem),22rem)]"
          />
          {twoGroups ? (
            <RoundGlass state={state} group={groups[1]} now={now} />
          ) : (
            <div className="w-12 shrink-0 sm:w-16 quer:max-lg:w-10" aria-hidden="true" />
          )}
        </div>
      </section>

      <div
        className={`mt-6 grid grid-cols-1 gap-4 quer:mt-0 quer:py-3 ${twoGroups ? 'md:grid-cols-2 quer:grid-cols-1 quer:lg:grid-cols-2' : ''}`}
      >
        {groups.map((group) => {
          const clock = getClock(state, now, group);
          const track = getTrack(state, group);
          if (!clock || !track) return null;
          const players = playersOf(state, group);
          const penalties = getPenalties(state, group);
          return (
            <GroupPanel
              key={group}
              group={group}
              title={`${getGroupRoundDuration(state.mode, group) / 60}-Minuten-Takt`}
              clock={clock}
              history={track.roundHistory}
              labelled={twoGroups}
            >
              <DeliveryStatus confirmations={track.currentConfirmations} players={players} />
              <ul className={`mt-3 grid grid-cols-1 gap-2 ${twoGroups ? '' : 'md:grid-cols-2 quer:grid-cols-1 quer:lg:grid-cols-2'}`}>
                {players.map((player) => {
                  const isConfirmed = track.currentConfirmations[player.id] === true;
                  const missed = !isConfirmed && missedIds.has(player.id);
                  const markState: MarkState = isConfirmed ? 'confirmed' : missed ? 'missed' : 'pending';
                  return (
                    <li key={player.id}>
                      <PlayerRow
                        name={player.name}
                        avatar={player.avatar}
                        index={colorIndex.get(player.id) ?? 0}
                        errors={errorCounts[player.id] ?? 0}
                        mark={markState}
                        penalty={penalties[player.id] ?? 0}
                        penaltyPaid={track.currentPenaltiesPaid[player.id] === true}
                        onTap={() => handleTap(player.id, () => onToggle(player.id))}
                        onPenaltyTap={() => handleTap(`strafbier:${player.id}`, () => onTogglePenalty(player.id))}
                      />
                    </li>
                  );
                })}
              </ul>
            </GroupPanel>
          );
        })}
      </div>
    </div>
  );
}

interface GroupPanelProps {
  group: GroupId;
  /** z. B. „10-Minuten-Takt“ */
  title: string;
  clock: GameClock;
  history: RoundResult[];
  /** Bei zwei Gruppen: beschriftet und gleich groß nebeneinander bzw. untereinander. */
  labelled: boolean;
  children: ReactNode;
}

/** Farben der Takte: 10 Minuten gelb, 15 Minuten grün. */
function GroupPanel({ group, title, clock, history, labelled, children }: GroupPanelProps) {
  const slow = group === 'slow';
  const frame = slow
    ? 'border-green-300 bg-green-50/60'
    : labelled
      ? 'border-yellow-300 bg-yellow-50/70'
      : 'border-transparent';
  return (
    <section
      aria-label={labelled ? title : 'Teilnehmer'}
      className={`relative rounded-3xl border-2 p-3 transition-colors sm:p-4 ${labelled ? 'season-cap' : ''} ${frame}`}
    >
      <div className="flex items-center justify-between gap-3 px-1 pb-2">
        <div>
          {labelled && (
            <p className={`text-[11px] font-black tracking-[0.25em] ${slow ? 'text-green-700' : 'text-yellow-800'}`}>
              {title.toUpperCase()}
            </p>
          )}
          <p className={`font-bold text-slate-400 ${labelled ? 'mt-1 text-xs tracking-[0.25em]' : 'text-sm tracking-[0.3em]'}`}>
            RUNDE{' '}
            <span
              className={`tabular inline-block ${slow ? 'text-green-600' : 'text-yellow-700'} ${
                isNewRound(clock) ? 'animate-round-blink' : ''
              }`}
            >
              {clock.roundNumber}
            </span>
            <span className="tabular ml-2 text-slate-300">/ {clock.lastRoundOfPhase}</span>
          </p>
        </div>
      </div>
      <RoundStrip clock={clock} history={history} />
      {children}
    </section>
  );
}

/** Kölschglas eines Takts: leert sich mit der laufenden Runde und ist zum Rundenende leer. */
function RoundGlass({ state, group, now }: { state: GameState; group: GroupId; now: number }) {
  const clock = getClock(state, now, group);
  if (!clock) return <div className="w-12 shrink-0 sm:w-16 quer:max-lg:w-10" aria-hidden="true" />;
  // Die erste Runde einer Phase kann bis zu 59 s länger sein – so lange bleibt das Glas voll.
  const level = Math.min(1, clock.roundRemainingMs / clock.roundDurationMs);
  const slow = group === 'slow';
  const minutes = getGroupRoundDuration(state.mode, group) / 60;
  return (
    <div className="flex w-12 shrink-0 flex-col items-center gap-2 sm:w-16 quer:max-lg:w-10">
      <span className="season-cap season-cap-sm relative block">
        <KoelschGlass
          level={level}
          className="block h-24 w-12 drop-shadow-sm sm:h-32 sm:w-16 quer:max-lg:h-20 quer:max-lg:w-10"
          role="img"
          aria-hidden={false}
          aria-label={`${minutes}-Minuten-Takt: Glas noch zu ${Math.round(level * 100)} % voll`}
        />
      </span>
      <span
        className={`tabular rounded-full px-2 py-0.5 text-[10px] font-black tracking-[0.06em] whitespace-nowrap ${
          slow ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-800'
        }`}
      >
        {getGroupLabel(state.mode, group).toUpperCase()}
      </span>
    </div>
  );
}

/** Ein Segment pro Runde der Spielphase: grün = alle haben geliefert, rot = mindestens ein X. */
/** Die ersten Sekunden einer neuen Runde blinkt deren Anzeige, damit man sieht, welche Runde läuft. */
const NEW_ROUND_BLINK_MS = 8000;

function isNewRound(clock: GameClock): boolean {
  const elapsed = clock.roundDurationMs - clock.roundRemainingMs;
  return elapsed >= 0 && elapsed < NEW_ROUND_BLINK_MS;
}

function RoundStrip({ clock, history }: { clock: GameClock; history: RoundResult[] }) {
  const phaseRounds = history.slice(clock.lastRoundOfPhase - clock.roundsInPhase);
  const blink = isNewRound(clock);
  return (
    <div className="mt-1 mb-3 flex gap-1 px-1" aria-hidden="true">
      {Array.from({ length: clock.roundsInPhase }, (_, index) => {
        let fill = 'bg-slate-100';
        if (index < clock.roundInPhase - 1) {
          const perfect = Object.values(phaseRounds[index]?.playerResults ?? {}).every(Boolean);
          fill = perfect ? 'bg-ok-400' : 'bg-red-400';
        } else if (index === clock.roundInPhase - 1) {
          // Laufende Runde ohne Füllstand – die Restzeit bleibt geheim. Zu Rundenbeginn blinkt sie.
          fill = blink ? 'bg-amber-400 animate-round-blink' : 'bg-slate-300';
        }
        return <div key={index} className={`h-2 flex-1 rounded-full ${fill}`} />;
      })}
    </div>
  );
}

/** „3 VON 4 HABEN GELIEFERT“ bzw. „ALLE HABEN GELIEFERT“ für eine Gruppe. */
function DeliveryStatus({ confirmations, players }: { confirmations: Record<string, boolean>; players: Player[] }) {
  const confirmed = players.filter((p) => confirmations[p.id]).length;
  const total = players.length;
  const allConfirmed = confirmed === total;
  return (
    <p
      className={`rounded-2xl px-3 py-2.5 text-center text-xs font-bold tracking-[0.12em] transition-colors sm:text-sm ${
        allConfirmed
          ? 'bg-linear-to-r from-ok-600 to-ok-400 text-white shadow-md shadow-ok-600/25'
          : 'bg-white/80 text-slate-500'
      }`}
      aria-live="polite"
    >
      {allConfirmed ? (
        'ALLE HABEN GELIEFERT'
      ) : (
        <>
          <span className="tabular font-black text-slate-900">{confirmed}</span> VON{' '}
          <span className="tabular font-black text-slate-900">{total}</span> {confirmed === 1 ? 'HAT' : 'HABEN'}{' '}
          GELIEFERT
        </>
      )}
    </p>
  );
}

interface PlayerRowProps {
  name: string;
  avatar?: string;
  index: number;
  errors: number;
  mark: MarkState;
  /** Offene Strafbiere in dieser Runde. */
  penalty: number;
  penaltyPaid: boolean;
  onTap: () => void;
  onPenaltyTap: () => void;
}

/**
 * Die ganze Zeile ist ein Knopf zum Abhaken der Lieferung. Das Strafbier neben dem Namen
 * ist ein eigener Knopf, der über der Zeile liegt.
 */
function PlayerRow({ name, avatar, index, errors, mark, penalty, penaltyPaid, onTap, onPenaltyTap }: PlayerRowProps) {
  const tone =
    mark === 'confirmed'
      ? 'border-ok-300 bg-ok-50'
      : mark === 'missed'
        ? 'border-red-300 bg-red-50'
        : 'border-slate-100 bg-white shadow-sm hover:border-slate-200';
  return (
    <div
      className={`season-cap relative flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border-2 py-2.5 pr-3 pl-3 text-left transition [&:has(>button:active)]:scale-[0.985] ${tone}`}
    >
      <button
        type="button"
        onClick={onTap}
        aria-pressed={mark === 'confirmed'}
        aria-label={`${name}: ${mark === 'confirmed' ? 'geliefert' : 'noch nicht geliefert'}, ${errors} X`}
        className="absolute -inset-0.5 rounded-2xl"
      />
      <Avatar name={name} index={index} avatar={avatar} className="pointer-events-none size-11 text-lg" />
      <span className="pointer-events-none min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="min-w-0 truncate text-xl font-bold text-slate-900" aria-hidden="true">
            {name}
          </span>
          {penalty > 0 && <PenaltyBadge name={name} count={penalty} paid={penaltyPaid} onTap={onPenaltyTap} />}
        </span>
        <span
          className={`tabular mt-0.5 block text-sm ${errors > 0 ? 'font-semibold text-red-500' : 'text-slate-400'}`}
          aria-hidden="true"
        >
          {errors === 0 ? 'Keine X' : `${errors} X`}
        </span>
      </span>
      <StatusMark key={mark} state={mark} className="pointer-events-none size-12 shrink-0" />
    </div>
  );
}

/**
 * „STRAFBIER“ in Rot mit Umrandung, verdoppelte Strafbiere ausgefüllt. Muss in der
 * laufenden Runde abgehakt werden, sonst verdoppelt es sich zum Rundenende.
 */
function PenaltyBadge({ name, count, paid, onTap }: { name: string; count: number; paid: boolean; onTap: () => void }) {
  const label = count > 1 ? `${count} Strafbiere` : 'Strafbier';
  const tone = paid
    ? 'border-ok-500 bg-ok-50 text-ok-700'
    : count > 1
      ? 'border-red-600 bg-red-600 text-white shadow-md shadow-red-600/30'
      : 'border-red-500 bg-white text-red-600';
  return (
    <button
      type="button"
      onClick={onTap}
      aria-pressed={paid}
      aria-label={`${name}: ${label} ${paid ? 'abgehakt' : 'abhaken'}`}
      className={`pointer-events-auto relative z-10 inline-flex shrink-0 items-center gap-1 rounded-lg border-2 py-0.5 pr-1 pl-1.5 text-[11px] font-black tracking-[0.12em] whitespace-nowrap transition before:absolute before:-inset-2 before:content-[''] active:scale-95 ${tone}`}
    >
      <KoelschGlass className="h-4 w-2" />
      {count > 1 && <span className="tabular">{count}×</span>}
      STRAFBIER
      {/* Kreis zum Abhaken – wie bei der Lieferung */}
      <span
        className={`ml-0.5 grid size-[18px] place-items-center rounded-full border-2 ${
          paid ? 'border-ok-500 bg-ok-500 text-white' : 'border-current bg-white/90'
        }`}
        aria-hidden="true"
      >
        {paid && <CheckIcon className="size-3 animate-pop" strokeWidth={4} />}
      </span>
    </button>
  );
}
