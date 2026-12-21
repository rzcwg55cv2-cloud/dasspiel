import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { isMidnightFinale } from '../game/season';

const COLORS = ['#f59e0b', '#ec4899', '#3b82f6', '#22c55e', '#ef4444', '#a855f7'];
const SPARKS = 12;
const BURSTS = 6;
/** In den ersten zehn Minuten des neuen Jahres. */
const FINALE_BURSTS = 16;

/** Feuerwerk hinter den Karten (Silvesterversion), nach Mitternacht deutlich mehr. Rein dekorativ. */
export function Fireworks() {
  const [finale, setFinale] = useState(() => isMidnightFinale(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setFinale(isMidnightFinale(new Date())), 1000);
    return () => window.clearInterval(id);
  }, []);
  const bursts = useMemo(
    () =>
      Array.from({ length: FINALE_BURSTS }, (_, i) => {
        const duration = 3.5 + Math.random() * 3;
        return {
          id: i,
          left: 8 + Math.random() * 84,
          top: 6 + Math.random() * 80,
          radius: 34 + Math.random() * 40,
          color: COLORS[i % COLORS.length],
          duration,
          delay: -Math.random() * duration,
        };
      }),
    [],
  );
  return (
    <div aria-hidden="true" className="fireworks pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {bursts.slice(0, finale ? FINALE_BURSTS : BURSTS).map((burst) => (
        <span
          key={burst.id}
          className="firework"
          style={{ left: `${burst.left}%`, top: `${burst.top}%`, color: burst.color, '--radius': `${-burst.radius}px` } as CSSProperties}
        >
          {Array.from({ length: SPARKS }, (_, i) => (
            <span
              key={i}
              className="firework-spark"
              style={
                {
                  '--angle': `${(i * 360) / SPARKS}deg`,
                  animationDuration: `${burst.duration}s`,
                  animationDelay: `${burst.delay}s`,
                } as CSSProperties
              }
            />
          ))}
        </span>
      ))}
    </div>
  );
}
