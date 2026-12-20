import { useMemo, type CSSProperties } from 'react';

/** Leise rieselnder Schnee hinter den Karten (Weihnachtsversion). Rein dekorativ. */
export function Snowfall() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 3 + Math.random() * 5,
        duration: 9 + Math.random() * 10,
        delay: -Math.random() * 19,
        drift: (Math.random() - 0.5) * 60,
        opacity: 0.55 + Math.random() * 0.45,
      })),
    [],
  );
  return (
    <div aria-hidden="true" className="snowfall pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="snowflake"
          style={
            {
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              '--drift': `${flake.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
