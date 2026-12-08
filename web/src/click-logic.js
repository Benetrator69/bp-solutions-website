// Wann ist ein Druck auf die 3D-Fläche ein Klick, und was bewirkt er? Eine Stelle für alle Zeigerarten.
export const CLICK_SLOP = 6;     // Pixel (Maus): bis hier ein Klick, darüber ein Ziehen
export const TOUCH_SLOP = 10;    // Pixel (Finger, Stift): Finger zittern mehr

export const pressMoved = (down, up) => Math.hypot(up.x - down.x, up.y - down.y);

// press: {pointerType, dialogOpen, moved, downHit, upHit, dismissed}
//   downHit/upHit: Kennung des Dings unter dem Zeiger beim Drücken/Loslassen, sonst null
//   dismissed: dieser Druck hat eine Karte geschlossen (Klick daneben)
// Ergebnis: 'activate' (upHit auslösen), 'close' (Nahansicht schließen) oder 'none'.
export function decideClick({pointerType = 'mouse', dialogOpen = false, moved = 0, downHit = null, upHit = null, dismissed = false}) {
  if (moved > (pointerType === 'mouse' ? CLICK_SLOP : TOUCH_SLOP)) return 'none';
  if (dialogOpen) return 'close';                    // Druck neben dem Bildschirm (die Nahansicht selbst liegt als HTML darüber)
  if (dismissed) return 'none';
  return upHit && upHit === downHit ? 'activate' : 'none';
}
