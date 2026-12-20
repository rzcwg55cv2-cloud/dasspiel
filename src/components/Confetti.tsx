import { useMemo, type CSSProperties } from 'react';

const COLORS = ['#ec4899', '#facc15', '#3b82f6', '#22c55e', '#ef4444', '#a855f7', '#f97316'];

/** Konfettiregen mit ein paar Kamellen hinter den Karten (Karnevalsversion). Rein dekorativ. */
export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        id: i,
        kamelle: i % 9 === 0,
        left: Math.random() * 100,
        width: 5 + Math.random() * 4,
        height: 3 + Math.random() * 3,
        color: COLORS[i % COLORS.length],
        duration: 8 + Math.random() * 9,
        delay: -Math.random() * 17,
        drift: (Math.random() - 0.5) * 80,
        spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540),
        flutter: 0.9 + Math.random() * 1.2,
      })),
    [],
  );
  return (
    <div aria-hidden="true" className="confetti pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {pieces.map((piece) => (
        <span
          key={piece.id}
          className="confetto"
          style={
            {
              left: `${piece.left}%`,
              animationDuration: `${piece.duration}s`,
              animationDelay: `${piece.delay}s`,
              '--drift': `${piece.drift}px`,
              '--spin': `${piece.spin}deg`,
            } as CSSProperties
          }
        >
          {piece.kamelle ? (
            <span className="block text-base leading-none">🍬</span>
          ) : (
            <span
              className="confetto-paper"
              style={{ width: piece.width, height: piece.height, background: piece.color, animationDuration: `${piece.flutter}s` }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
