// Kamerastandpunkt und Buchbewegung für Notizbuch, Lebenslauf-Buch und Leseliste (W6). Reine Rechnung.

// W6: Ziele der Kamera für Notizbuch (3), Lebenslauf-Buch (4) und Leseliste (5): Objekt, Blick vom Raum her, Abstand, Anhebung.
export const OBJECT_VIEWS = {
  3: {name: 'interactive_notebook_page', toward: [0, 1.3, -.4], distance: .3, lift: .62},
  4: {name: 'interactive_cv_book', toward: [-.3, 1.2, -.5], distance: 1.0, lift: .45},
  5: {name: 'interactive_reading_list', toward: [0, 1.3, -2.1], distance: .9, lift: .7},
};

// Standpunkt: vom Objektmittelpunkt aus ein Stück in Richtung `toward` (waagrecht zum Raum hin), dann um `lift` angehoben.
export function objectViewpoint({center, toward, distance, lift = 0}) {
  let dx = toward[0] - center[0], dz = toward[2] - center[2];
  let len = Math.hypot(dx, dz);
  if (len < 1e-6) { dx = 0; dz = 1; len = 1; }
  const k = distance / len;
  return [center[0] + dx * k, center[1] + lift, center[2] + dz * k];
}

const smooth = t => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
// Buch gleitet heraus (pull, Meter) und dreht sich zum Betrachter (turn, Radiant): weicher Verlauf 0 bis 1.
// Paket K: Lebenslauf und Leseliste: die Seite erscheint erst, wenn das Objekt im Raum herausgeglitten ist.
export const SLIDE_DELAY_MS = 1000;
export function bookPose(progress, {pull = 0.18, turn = 0.5} = {}) {
  const e = smooth(progress);
  return {pull: pull * e, turn: turn * e};
}

// Fortschritt in Richtung Ziel (0 oder 1) in `duration` Sekunden; bei reduzierter Bewegung sofort.
export function stepProgress(current, target, dt, duration, reduced = false) {
  if (reduced) return target;
  const step = dt / duration;
  return target > current ? Math.min(target, current + step) : Math.max(target, current - step);
}
