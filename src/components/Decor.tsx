/**
 * Weiche, bunte Lichtflecken hinter dem oberen Bildschirmbereich. Rein dekorativ.
 * Bewusst nur Farbverläufe (siehe .color-glow): Unscharf gefilterte Kreise setzte Safari
 * auf dem iPhone teils fehlerhaft zusammen, dann blieben dunkle Rechtecke stehen.
 */
export function ColorGlow() {
  return <div aria-hidden="true" className="color-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem]" />;
}
