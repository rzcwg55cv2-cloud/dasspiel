import { useEffect, useState } from 'react';
import { getSeason, type Season } from '../game/season';
import { sounds } from '../audio/sounds';

/** Aktuelle Saison-Deko (Weihnachten, Silvester, Karneval oder keine) – wird jede Sekunde neu geprüft. */
export function useSeason(): Season | null {
  const [season, setSeason] = useState(() => getSeason(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setSeason(getSeason(new Date())), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (season) root.dataset.season = season;
    else delete root.dataset.season;
    sounds.setTusch(season === 'karneval');
  }, [season]);
  return season;
}
