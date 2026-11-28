// W9/N1: Wann ist ein Druck auf die 3D-Fläche ein Klick, und was bewirkt er? Eine Stelle für alle Zeigerarten.
// N1 (Website-Stil): keine Zeigersperre mehr. Ziehen dreht den Blick, ein Klick unter der Schwelle wählt aus, ein Klick
// ins Leere tut nichts. ('capture' bleibt nur für gefangene Mäuse älterer Stände und wird nicht mehr erzeugt.)
export const CLICK_SLOP = 6;     // Pixel (Maus): bis hier ein Klick, darüber ein Ziehen zum Umsehen
export const TOUCH_SLOP = 10;    // Pixel (Finger, Stift): Finger zittern mehr

// Strecke eines Drucks: Weg des Zeigers plus (bei gefangener Maus) die Summe der Mausbewegung, die den Blick gedreht hat.
export const pressMoved = (down, up, lockedTravel = 0) => Math.hypot(up.x - down.x, up.y - down.y) + lockedTravel;

// press: {pointerType, locked, dialogOpen, moved, downHit, upHit, dismissed, canCapture}
//   downHit/upHit: Kennung des Dings unter dem Zeiger (gefangen: unter dem Fadenkreuz) beim Drücken/Loslassen, sonst null
//   dismissed: dieser Druck hat eine Karte geschlossen (Klick daneben)
// Ergebnis: 'activate' (upHit auslösen), 'capture' (Maus fangen), 'close' (Nahansicht schließen) oder 'none'.
export function decideClick({pointerType = 'mouse', locked = false, dialogOpen = false, moved = 0, downHit = null, upHit = null, dismissed = false, canCapture = true}) {
  const mouse = pointerType === 'mouse';
  if (moved > (mouse ? CLICK_SLOP : TOUCH_SLOP)) return 'none';
  if (dialogOpen) return 'close';                    // Druck neben dem Bildschirm (die Nahansicht selbst liegt als HTML darüber)
  if (dismissed) return 'none';
  if (upHit && upHit === downHit) return 'activate';
  if (upHit || downHit) return 'none';
  return 'none';
}
