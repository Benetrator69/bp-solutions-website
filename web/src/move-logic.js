// N1: reine Entscheidungen der Navigation im Website-Stil (Höhe, Mausrad, Tasten, Trägheit, zwei Finger).
export const HEIGHT = {min: 1.10, max: 1.75, phoneSpan: 0.3};
export const clampHeight = (h, range) => Math.max(range.min, Math.min(range.max, h));
// Desktop: feste Grenzen; Handy: um die Grundhöhe des Platzes, innerhalb der festen Grenzen.
export function heightRange({phone, base}) {
  if (!phone) return {min: HEIGHT.min, max: HEIGHT.max};
  const r = v => Math.round(v * 1000) / 1000;
  return {min: r(Math.max(HEIGHT.min, base - HEIGHT.phoneSpan)), max: r(Math.min(HEIGHT.max, base + HEIGHT.phoneSpan))};
}

// Mausrad und Trackpad: deltaMode 1 = Zeilen (16 px), 2 = Seiten (800 px). Nach vorn rollen (negatives deltaY) = höher (Alt + Rad).
const px = (delta, mode) => delta * (mode === 1 ? 16 : mode === 2 ? 800 : 1);
export const HEIGHT_PER_PX = 0.0012, HEIGHT_MAX = 0.08;
export const wheelHeight = (deltaY, mode = 0) => Math.max(-HEIGHT_MAX, Math.min(HEIGHT_MAX, -px(deltaY, mode) * HEIGHT_PER_PX));

// Tasten (nur, wenn der Fokus nicht in einem Eingabefeld, iframe oder einer Nahansicht liegt: inField).
const MAP = {
  arrowup: {walk: 1}, w: {walk: 1}, arrowdown: {walk: -1}, s: {walk: -1},
  pageup: {height: 1}, e: {height: 1}, pagedown: {height: -1}, q: {height: -1},
  '+': {zoom: 1}, '=': {zoom: 1}, '-': {zoom: -1}, '_': {zoom: -1},
  0: {reset: true}, '?': {help: true}, h: {help: true},
};
export function keyAction({key, inField = false, ctrlKey = false, metaKey = false, altKey = false}) {
  if (inField || ctrlKey || metaKey || altKey || typeof key !== 'string') return null;
  return MAP[key.length === 1 ? key.toLowerCase() : key.toLowerCase()] ?? null;
}

// D: Gehen mit Tasten. Ein Druck macht einen Schritt, gehaltene Tasten gehen danach gleichmäßig.
export const KEY_WALK_STEP = 0.12, KEY_WALK_SPEED = 1.2, HOLD_AFTER_MS = 150;
export const heldWalk = (heldMs, dtMs) => (heldMs < HOLD_AFTER_MS ? 0 : KEY_WALK_SPEED * dtMs / 1000);

// Trägheit nach dem Loslassen (Radiant je ms), Zeitkonstante 140 ms; bei reduzierter Bewegung keine.
export const INERTIA_TAU = 60, INERTIA_STOP = 0.00002, INERTIA_MAX = 0.0025;
// Startgeschwindigkeit begrenzt: der gesamte Nachlauf (v · τ) bleibt unter 0,3 rad, also sanft.
export const startInertia = v => Math.max(-INERTIA_MAX, Math.min(INERTIA_MAX, v));
export function decayVelocity(v, dtMs, reduced) {
  if (reduced) return 0;
  const next = v * Math.exp(-dtMs / INERTIA_TAU);
  return Math.abs(next) < INERTIA_STOP ? 0 : next;
}

// Zwei Finger: Spreizen (Abstand ändert sich) gegen senkrechtes Verschieben (Höhe). Entscheidung erst ab 14 px Bewegung,
// Höhe nur, wenn senkrecht klar überwiegt (1,6 × Abstandsänderung und 1,5 × waagrecht); im Zweifel Heranholen.
export const TWO_FINGER = {decide: 14, heightOverSpread: 1.6, heightOverSide: 1.5};
export function twoFingerKind({spread, dx, dy}) {
  const s = Math.abs(spread), ay = Math.abs(dy), ax = Math.abs(dx);
  if (Math.max(s, ay, ax) < TWO_FINGER.decide) return null;
  if (ay >= TWO_FINGER.heightOverSpread * s && ay >= TWO_FINGER.heightOverSide * ax) return 'height';
  return 'pinch';
}
