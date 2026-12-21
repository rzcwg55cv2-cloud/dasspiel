import { useRef, useState, type FormEvent } from 'react';
import { GLASS_LITERS, type BeerEstimate } from '../game/beer';
import type { AddPlayerError, StartBlocker } from '../game/engine';
import { formatLiters } from '../game/format';
import { MAX_NAME_LENGTH, SLOW_ROUND_DURATION, FAST_ROUND_DURATION, getRoundDuration, getRoundsInPhase } from '../game/rules';
import { getNewYear } from '../game/season';
import type { GameMode, GroupId, Player } from '../game/types';
import { Avatar } from './Avatar';
import { AvatarPicker } from './AvatarPicker';
import { Beacon } from './Beacon';
import { ColorGlow } from './Decor';
import { KoelschGlass } from './KoelschGlass';
import { CheckIcon, CloseIcon, MenuIcon, PlusIcon } from './icons';

interface Props {
  players: Player[];
  mode: GameMode;
  onAddPlayer: (name: string) => AddPlayerError | null;
  onRemovePlayer: (id: string) => void;
  onModeChange: (mode: GameMode) => void;
  slowGroupEnabled: boolean;
  onSlowGroupChange: (enabled: boolean) => void;
  onPlayerGroupChange: (id: string, group: GroupId) => void;
  onPlayerAvatarChange: (id: string, avatar: string | null) => void;
  startBlocker: StartBlocker | null;
  beer: BeerEstimate;
  onOpenGuide: () => void;
  onStart: () => void;
  onOpenMenu: () => void;
}

const BLOCKER_TEXT: Record<StartBlocker, string> = {
  'no-players': 'Mindestens ein Teilnehmer wird benötigt.',
  'no-main-players': 'Mindestens eine Person muss im 10-Minuten-Takt spielen.',
};

const ERROR_TEXT: Record<AddPlayerError, (name: string) => string> = {
  empty: () => 'Bitte einen Namen eingeben.',
  duplicate: (name) => `„${name.trim()}“ ist schon dabei.`,
  'too-long': () => `Der Name ist zu lang (höchstens ${MAX_NAME_LENGTH} Zeichen).`,
  locked: () => 'Während eines Spiels können keine Teilnehmer hinzugefügt werden.',
};

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function SetupScreen({
  players,
  mode,
  onAddPlayer,
  onRemovePlayer,
  onModeChange,
  slowGroupEnabled,
  onSlowGroupChange,
  onPlayerGroupChange,
  onPlayerAvatarChange,
  startBlocker,
  beer,
  onOpenGuide,
  onStart,
  onOpenMenu,
}: Props) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const picking = players.find((p) => p.id === pickingFor);
  const inputRef = useRef<HTMLInputElement>(null);
  const malte = mode === 'malte';
  const roundMinutes = getRoundDuration(mode) / 60;
  const rounds = getRoundsInPhase(getRoundDuration(mode), 0);
  // Malte Spezial bleibt extra: Die Spezialtakte (7,5 und 15 Minuten) gibt es nur im Modus Normal.
  const showGroups = slowGroupEnabled && !malte;
  const slowCount = showGroups ? players.filter((p) => p.group === 'slow').length : 0;
  const fastCount = showGroups ? players.filter((p) => p.group === 'fast').length : 0;
  const specialSummary = [
    fastCount > 0 && `${fastCount} im 7,5-Minuten-Takt`,
    slowCount > 0 && `${slowCount} im 15-Minuten-Takt`,
  ]
    .filter(Boolean)
    .join(', ');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = onAddPlayer(name);
    if (result) {
      setError(ERROR_TEXT[result](name));
    } else {
      setName('');
      setError(null);
    }
    inputRef.current?.focus();
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <ColorGlow />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-safe pb-2">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onOpenMenu}
            className="-mr-2 grid size-11 place-items-center rounded-full text-slate-500 transition hover:bg-white/70 hover:text-slate-900"
            aria-label="Einstellungen"
          >
            <MenuIcon className="size-6" />
          </button>
        </div>

        <header className="relative mt-6 animate-fade-up sm:mt-10">
          {/* Weihnachtsversion: Tannenzweig mit zwei Kugeln */}
          <svg viewBox="0 0 120 80" className="xmas-only pointer-events-none absolute -top-2 right-0 w-24 sm:w-32" aria-hidden="true">
            <path d="M8 22C40 30 72 34 116 30" fill="none" stroke="#7c4a1e" strokeWidth="3" strokeLinecap="round" />
            {[14, 26, 38, 50, 62, 74, 86, 98, 108].map((x, i) => (
              <g key={x} stroke="#15803d" strokeWidth="2.6" strokeLinecap="round">
                <path d={`M${x} ${24 + i * 0.7}l-6 -11`} />
                <path d={`M${x} ${24 + i * 0.7}l-7 9`} />
                <path d={`M${x + 4} ${25 + i * 0.7}l-3 -12`} stroke="#16a34a" />
                <path d={`M${x + 4} ${25 + i * 0.7}l-4 10`} stroke="#16a34a" />
              </g>
            ))}
            <path d="M44 31v14" stroke="#ca8a04" strokeWidth="1.5" />
            <circle cx="44" cy="52" r="8" fill="#dc2626" />
            <circle cx="41" cy="49" r="2.2" fill="#fff" opacity="0.6" />
            <path d="M84 33v22" stroke="#ca8a04" strokeWidth="1.5" />
            <circle cx="84" cy="61" r="7" fill="#f59e0b" />
            <circle cx="81.5" cy="58.5" r="2" fill="#fff" opacity="0.6" />
            <path d="M20 18c10-4 30-2 40 4M70 22c12-4 28-4 40 2" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          </svg>
          {/* Karnevalsversion: Wimpelkette „ALAAF!“ */}
          <svg viewBox="0 0 130 70" className="karneval-only pointer-events-none absolute -top-3 right-0 w-28 sm:w-36" aria-hidden="true">
            <path d="M4 10Q65 34 126 10" fill="none" stroke="#7c4a1e" strokeWidth="1.8" />
            {['A', 'L', 'A', 'A', 'F', '!'].map((letter, i) => {
              const x = 14 + i * 20.4;
              const t = (x - 4) / 122;
              const y = 10 + 2 * t * (1 - t) * 24;
              const colors = ['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#ec4899', '#a855f7'];
              return (
                <g key={i} transform={`translate(${x} ${y}) rotate(${(t - 0.5) * 24})`}>
                  <path d="M-8 0H8L0 22Z" fill={colors[i]} />
                  <text y="10" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" fontFamily="Inter Variable, sans-serif">
                    {letter}
                  </text>
                </g>
              );
            })}
          </svg>
          {/* Silvesterversion: goldene Ballons mit der neuen Jahreszahl */}
          <svg viewBox="0 0 130 76" className="silvester-only pointer-events-none absolute -top-5 right-0 w-28 sm:w-36" aria-hidden="true">
            {[...String(getNewYear(new Date()))].map((digit, i) => {
              const x = 17 + i * 32;
              const y = i % 2 === 0 ? 24 : 18;
              return (
                <g key={i}>
                  <path d={`M${x} ${y + 19}q5 9 0 17t2 14`} fill="none" stroke="#b45309" strokeWidth="1" />
                  <path d={`M${x} ${y + 16}l-3.5 5h7z`} fill="#d97706" />
                  <ellipse cx={x} cy={y} rx="14.5" ry="17" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
                  <ellipse cx={x - 6} cy={y - 8} rx="2.4" ry="4" fill="#fff" opacity="0.6" transform={`rotate(25 ${x - 6} ${y - 8})`} />
                  <text x={x} y={y + 6.5} textAnchor="middle" fontSize="18" fontWeight="900" fill="#78350f" fontFamily="Inter Variable, sans-serif">
                    {digit}
                  </text>
                </g>
              );
            })}
          </svg>
          <h1 className="relative brand-text w-fit pb-1 text-[clamp(2.5rem,15.5vw,5.5rem)] leading-[0.92] font-black tracking-[-0.04em]">
            DAS
            <br />
            BIERSPIEL
            <span className="season-hat relative ml-[0.12em] inline-block h-[0.9em] w-[0.45em] align-[-0.02em]">
              <KoelschGlass className="block size-full" />
            </span>
          </h1>
          <p className="mt-4 text-xl font-bold text-slate-800 italic">60 Minuten. Alle müssen liefern!</p>
          <p className="mt-1.5 text-base font-medium text-slate-500">Das zeitbasierte Gruppenspiel zum Vorwärtskommen.</p>
          <button
            type="button"
            onClick={onOpenGuide}
            className="mt-5 inline-flex items-center gap-2 rounded-full border-2 border-slate-200 bg-white/70 py-1.5 pr-4 pl-1.5 text-xs font-black tracking-[0.2em] text-slate-700 transition hover:border-slate-300 hover:bg-white/70 active:scale-[0.97]"
          >
            <span className="grid size-6 place-items-center rounded-full bg-yellow-400 text-sm tracking-normal text-yellow-950">
              ?
            </span>
            SO GEHT'S
          </button>
        </header>

        <section className="mt-12" aria-labelledby="players-heading">
          <div className="flex items-baseline justify-between">
            <h2 id="players-heading" className="text-xs font-bold tracking-[0.25em] text-slate-500">
              TEILNEHMER
            </h2>
            {players.length > 0 && (
              <span className="tabular rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-700">
                {players.length}
              </span>
            )}
          </div>

          <form onSubmit={submit} className="mt-3 flex gap-2">
            <label htmlFor="player-name" className="sr-only">
              Name des Teilnehmers
            </label>
            <input
              ref={inputRef}
              id="player-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Name eingeben"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              maxLength={MAX_NAME_LENGTH}
              aria-invalid={error !== null}
              aria-describedby={error ? 'player-error' : undefined}
              className="h-14 min-w-0 flex-1 rounded-2xl border-2 border-slate-200 bg-white px-4 text-[17px] text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-green-500 focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-14 shrink-0 items-center gap-2 rounded-2xl bg-yellow-400 px-5 font-bold text-yellow-950 shadow-md shadow-yellow-500/30 transition hover:brightness-105 active:scale-[0.97]"
            >
              <PlusIcon className="size-5" strokeWidth={2.5} />
              <span>Hinzufügen</span>
            </button>
          </form>
          <p id="player-error" role="alert" className="mt-2 min-h-5 text-sm font-medium text-red-600">
            {error}
          </p>

          {players.length === 0 ? (
            <p className="mt-2 rounded-2xl border-2 border-dashed border-slate-200 bg-white/70 px-5 py-6 text-center text-slate-500">
              Noch niemand dabei. Füge mindestens einen Teilnehmer hinzu.
            </p>
          ) : (
            <ol className="mt-2 space-y-2">
              {players.map((player, index) => (
                <li
                  key={player.id}
                  className="relative flex animate-fade-up items-center gap-3 rounded-2xl border border-slate-100 bg-white py-2 pr-2 pl-3 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setPickingFor(player.id)}
                    className="relative shrink-0 rounded-full transition active:scale-95"
                    aria-label={`Avatar für ${player.name} wählen`}
                  >
                    <Avatar name={player.name} index={index} avatar={player.avatar} className="size-10 text-base" />
                    <span
                      className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-white text-[9px] shadow ring-1 ring-slate-200"
                      aria-hidden="true"
                    >
                      ✏️
                    </span>
                  </button>
                  <span className="min-w-0 flex-1 truncate text-lg font-semibold" title={player.name}>
                    {player.name}
                  </span>
                  {showGroups && (
                    <GroupToggle
                      name={player.name}
                      group={player.group}
                      onChange={(group) => onPlayerGroupChange(player.id, group)}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onRemovePlayer(player.id)}
                    className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                    aria-label={`${player.name} entfernen`}
                  >
                    <CloseIcon className="size-5" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="mt-12" aria-labelledby="mode-heading">
          <h2 id="mode-heading" className="text-xs font-bold tracking-[0.25em] text-slate-500">
            SPIELMODUS
          </h2>
          <label
            className={`relative mt-3 flex items-start gap-4 rounded-2xl border-2 p-5 transition ${
              malte
                ? 'cursor-not-allowed border-slate-200 bg-white opacity-50'
                : slowGroupEnabled
                  ? 'cursor-pointer border-green-400 bg-linear-to-br from-green-50 to-lime-50 shadow-md shadow-green-500/10'
                  : 'cursor-pointer border-slate-200 bg-white hover:border-green-300'
            }`}
          >
            <input
              type="checkbox"
              className="peer sr-only"
              checked={showGroups}
              disabled={malte}
              onChange={(e) => onSlowGroupChange(e.target.checked)}
            />
            <span
              className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border-2 transition peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-500 ${
                showGroups ? 'border-green-500 bg-green-500 text-white' : 'border-slate-300 bg-white'
              }`}
              aria-hidden="true"
            >
              {showGroups && <CheckIcon className="size-5 animate-pop" strokeWidth={3} />}
            </span>
            <span>
              <span
                className={`block text-lg font-extrabold tracking-[0.12em] ${
                  showGroups ? 'text-green-700' : 'text-slate-900'
                }`}
              >
                SPEZIALTAKTE
              </span>
              <span className="mt-1 block text-slate-500 italic">
                {malte
                  ? 'Nicht bei Malte Spezial.'
                  : 'Einzelne spielen im 7,5- oder 15-Minuten-Takt mit.'}
              </span>
              {showGroups && (
                <span className="mt-2 block text-sm font-semibold text-green-700">
                  {specialSummary === ''
                    ? 'Tippe oben bei einzelnen Teilnehmern auf „7,5“ oder „15“.'
                    : `${specialSummary}.`}
                </span>
              )}
            </span>
          </label>
          {/* Malte Spezial: links und rechts vom Schriftzug je eine Rundumleuchte – sie drehen sich, sobald es an ist. */}
          <label
            className={`relative mt-3 flex cursor-pointer items-start gap-4 rounded-2xl border-2 p-5 transition ${
              malte
                ? 'border-red-400 bg-linear-to-br from-red-50 to-yellow-50 shadow-md shadow-red-500/10'
                : 'border-slate-200 bg-white hover:border-red-200'
            }`}
          >
            <input
              type="checkbox"
              className="peer sr-only"
              checked={malte}
              onChange={(e) => onModeChange(e.target.checked ? 'malte' : 'normal')}
            />
            <span
              className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border-2 transition peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-500 ${
                malte ? 'border-red-600 bg-red-600 text-white' : 'border-slate-300 bg-white'
              }`}
              aria-hidden="true"
            >
              {malte && <CheckIcon className="size-5 animate-pop" strokeWidth={3} />}
            </span>
            <span>
              <span
                className={`flex items-center gap-1.5 text-lg font-extrabold tracking-[0.12em] max-[359px]:text-base max-[359px]:tracking-[0.06em] ${
                  malte ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                <Beacon active={malte} className="size-6 shrink-0 max-[359px]:size-5" />
                MALTE SPEZIAL
                <Beacon active={malte} delay={0.5} className="size-6 shrink-0 max-[359px]:size-5" />
              </span>
              <span className="mt-1 block text-slate-500 italic">Doppelt so viele Runden. Halb so viel Zeit.</span>
            </span>
          </label>
          <p className="mt-3 flex flex-wrap items-center gap-2 px-1 text-sm text-slate-500">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold tracking-[0.15em] ${
                malte ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
              }`}
            >
              {malte ? 'MALTE SPEZIAL' : 'NORMAL'}
            </span>
            <span className="tabular font-medium">
              {rounds} Runden à {roundMinutes} Minuten
            </span>
            {fastCount > 0 && (
              <>
                <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-bold tracking-[0.15em] text-orange-700">
                  7,5 MIN.
                </span>
                <span className="tabular font-medium">
                  {getRoundsInPhase(FAST_ROUND_DURATION, 0)} Runden à 7,5 Minuten
                </span>
              </>
            )}
            {slowCount > 0 && (
              <>
                <span className="rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-bold tracking-[0.15em] text-green-700">
                  15 MIN.
                </span>
                <span className="tabular font-medium">
                  {getRoundsInPhase(SLOW_ROUND_DURATION, 0)} Runden à {SLOW_ROUND_DURATION / 60} Minuten
                </span>
              </>
            )}
          </p>
        </section>

        {!isStandalone() && (
          <p className="mt-12 px-1 text-xs leading-relaxed text-slate-400">
            Tipp: Über „Teilen“ bzw. das Browsermenü → „Zum Home-Bildschirm“ wird Das Bierspiel zur App und
            funktioniert auch ohne Internet.
          </p>
        )}
      </main>

      {/*
        Startleiste: sticky statt fixed – iOS-Safari lässt fixierte Leisten nach dem Schließen
        der Tastatur sonst mitten auf dem Bildschirm hängen.
      */}
      <div className="pointer-events-none sticky inset-x-0 bottom-0 z-10 bg-linear-to-t from-(--page-bg) from-60% to-transparent pt-10">
        <div className="pointer-events-auto mx-auto w-full max-w-xl px-5 pb-safe">
          <button
            type="button"
            onClick={onStart}
            disabled={startBlocker !== null}
            className={`relative h-16 w-full rounded-2xl bg-green-600 text-lg font-extrabold tracking-[0.14em] text-white shadow-lg shadow-green-600/30 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none ${
              malte && startBlocker === null ? 'hazard' : ''
            }`}
          >
            {malte ? (
              <span className="flex items-center justify-center gap-2.5">
                <Beacon active className="size-7 max-[359px]:hidden" />
                BRACE FOR IMPACT
                <Beacon active delay={0.5} className="size-7 max-[359px]:hidden" />
              </span>
            ) : (
              'SPIEL STARTEN'
            )}
          </button>
          {startBlocker ? (
            <p className="mt-2 h-4 text-center text-xs text-slate-400">{BLOCKER_TEXT[startBlocker]}</p>
          ) : (
            <p className="tabular mt-2 text-center text-xs leading-4 text-slate-400">
              <KoelschGlass className="mr-1 mb-0.5 inline-block h-3.5 w-[0.4375rem] align-middle" />
              Bierbedarf für 60 Minuten:{' '}
              <span className="font-semibold text-slate-500">{formatLiters(beer.glasses * GLASS_LITERS)}</span> (
              {beer.glasses} × 0,2 l)
            </p>
          )}
        </div>
      </div>
      {picking && (
        <AvatarPicker
          name={picking.name}
          index={players.indexOf(picking)}
          current={picking.avatar}
          taken={players.filter((p) => p.id !== picking.id && p.avatar).map((p) => p.avatar!)}
          onSelect={(avatar) => onPlayerAvatarChange(picking.id, avatar)}
          onClose={() => setPickingFor(null)}
        />
      )}
    </div>
  );
}

/** Umschalter „7,5 | 10 | 15“: In welchem Takt spielt diese Person? */
function GroupToggle({ name, group, onChange }: { name: string; group: GroupId; onChange: (group: GroupId) => void }) {
  const option = (value: GroupId, label: string, active: string) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={group === value}
      aria-label={`${name}: ${label}-Minuten-Takt`}
      className={`tabular h-9 w-10 rounded-lg text-sm font-black transition ${
        group === value ? active : 'text-slate-400 hover:text-slate-700'
      }`}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label={`Takt für ${name}`} className="flex shrink-0 rounded-xl bg-slate-100 p-0.5">
      {option('fast', '7,5', 'bg-orange-500 text-white shadow-sm')}
      {option('main', '10', 'bg-yellow-400 text-yellow-950 shadow-sm')}
      {option('slow', '15', 'bg-green-500 text-white shadow-sm')}
    </div>
  );
}
