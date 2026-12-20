import { useEffect, useState } from 'react';
import { isChristmas } from '../game/season';

/** Ob gerade die Weihnachtsversion gilt – wird jede Minute neu geprüft (z. B. in der Nacht zum 27.12.). */
export function useChristmas(): boolean {
  const [christmas, setChristmas] = useState(() => isChristmas(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setChristmas(isChristmas(new Date())), 60_000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (christmas) root.dataset.season = 'xmas';
    else delete root.dataset.season;
  }, [christmas]);
  return christmas;
}
