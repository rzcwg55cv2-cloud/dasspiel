import { useCallback, useEffect, useRef, useState } from 'react';
import { sounds } from '../audio/sounds';
import { BIERWISSEN, KARNEVAL_QUATSCH, getDueFact, getFactDuration, shuffledIndices } from '../game/bierwissen';
import type { GameState } from '../game/types';

const STORAGE_KEY = 'das-spiel/bierwissen/v1';

interface Memory {
  /** Abschnitte, deren Pop-up schon kam (nach dem Neuladen nicht noch einmal). */
  shown: string[];
  /** Noch nicht gezeigte Fakten in zufälliger Reihenfolge – erst wenn alle durch sind, neu mischen. */
  bag: number[];
  /** Karnevalsversion: eigener Beutel für den Karnevals-Quatsch. */
  karnevalBag: number[];
}

function validBag(value: unknown, length: number): number[] {
  return Array.isArray(value) ? value.filter((i) => Number.isInteger(i) && i >= 0 && i < length) : [];
}

function load(): Memory {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Memory> | null;
    const bag = validBag(data?.bag, BIERWISSEN.length);
    const karnevalBag = validBag(data?.karnevalBag, KARNEVAL_QUATSCH.length);
    const shown = Array.isArray(data?.shown) ? data.shown.filter((id) => typeof id === 'string') : [];
    return { shown, bag, karnevalBag };
  } catch {
    return { shown: [], bag: [], karnevalBag: [] };
  }
}

function save(memory: Memory): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch {
    // Ohne Speicher kann sich ein Fakt früher wiederholen – nicht schlimm.
  }
}

/**
 * Einmal pro 10-Minuten-Abschnitt ein Pop-up mit unnützem Bierwissen und Plopp.
 * `blocked`: Der Schlemmersonntag hat Vorrang – solange er zu sehen ist, kommt kein Fakt.
 * `karneval`: In der Karnevalsversion kommt in jedem zweiten Abschnitt Karnevals-Quatsch.
 */
export function useBierwissen(state: GameState, now: number, soundEnabled: boolean, blocked: boolean, karneval = false) {
  const [fact, setFact] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  /** Gerade gezeigter Fakt – falls der Schlemmersonntag dazwischenkommt, wird er zurückgelegt. */
  const showing = useRef<{ slotId: string; index: number; fromKarneval: boolean } | null>(null);
  const running = state.status === 'running';
  const due = running && !blocked ? getDueFact(state, now) : null;
  const dueId = due?.id ?? null;

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    showing.current = null;
    setFact(null);
  }, []);

  useEffect(() => {
    if (dueId === null) return;
    const memory = load();
    if (memory.shown.includes(dueId)) return;
    const shown = [...memory.shown, dueId].slice(-60);
    // Abschnitts-Nummer steht am Ende der Id; ungerade Abschnitte bekommen im Karneval Karnevals-Quatsch.
    const fromKarneval = karneval && Number(dueId.split('-').pop()) % 2 === 1;
    let next: number;
    let text: string;
    if (fromKarneval) {
      const bag = memory.karnevalBag.length > 0 ? memory.karnevalBag : shuffledIndices(KARNEVAL_QUATSCH.length);
      next = bag[0];
      save({ ...memory, shown, karnevalBag: bag.slice(1) });
      text = KARNEVAL_QUATSCH[next];
    } else {
      const bag = memory.bag.length > 0 ? memory.bag : shuffledIndices(BIERWISSEN.length);
      next = bag[0];
      save({ ...memory, shown, bag: bag.slice(1) });
      text = BIERWISSEN[next];
    }
    showing.current = { slotId: dueId, index: next, fromKarneval };
    setFact(text);
    if (soundEnabled) sounds.playPop();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(close, getFactDuration(text));
  }, [dueId, soundEnabled, karneval, close]);

  // Spielende, Verlängerungsfrage oder Schlemmersonntag: sofort weg.
  useEffect(() => {
    if (blocked && showing.current) {
      // Vom Schlemmersonntag verdrängt: Fakt zurücklegen, er kommt danach im selben Abschnitt.
      const { slotId, index, fromKarneval } = showing.current;
      const memory = load();
      const shown = memory.shown.filter((id) => id !== slotId);
      if (fromKarneval) save({ ...memory, shown, karnevalBag: [index, ...memory.karnevalBag] });
      else save({ ...memory, shown, bag: [index, ...memory.bag] });
    }
    if (!running || blocked) close();
  }, [running, blocked, close]);
  useEffect(() => close, [close]);

  return { fact, close };
}
