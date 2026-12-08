// W9/N1: Wann ist ein Druck auf die 3D-Fläche ein Klick, und was bewirkt er? Eine Stelle für alle Zeigerarten.
// Benedikt 07.12.2026: Maus-Umschauen wie im Spiel. Klick ins Leere fängt die Maus (Umschauen), der nächste Klick gibt sie
// frei; zielt das Fadenkreuz auf ein Ding, öffnet der Klick es. Ziehen dreht den Blick weiterhin; Finger tippen und wischen wie bisher.
export const CLICK_SLOP = 6;     // Pixel (Maus): bis hier ein Klick, darüber ein Ziehen zum Umsehen
export const TOUCH_SLOP = 10;    // Pixel (Finger, Stift): Finger zittern mehr

// Strecke eines Drucks: Weg des Zeigers plus (bei gefangener Maus) die Summe der Mausbewegung, die den Blick gedreht hat.
// Manche Browser melden unter Zeigersperre einzelne Riesensprünge: verwerfen, sonst springt der Blick.
export const saneMovement = (x, y) => Math.abs(x) <= 300 && Math.abs(y) <= 300;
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
  if (mouse && locked) return 'release';
  if (upHit || downHit) return 'none';
  return mouse && canCapture ? 'capture' : 'none';
}
