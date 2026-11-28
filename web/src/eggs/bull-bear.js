// Egg 1: Bulle und Bär. Kleine Karte mit einer selbst gezeichneten, erfundenen Kurve (Skizze), Überschrift, einem kurzen,
// bewusst rätselhaften Text und einem Knopf zum Kontaktformular. Keine echten Kurse, keine Ergebnisse, kein Logo.
// W9: Wortlaut vom Nutzer (kann sich noch ändern, deshalb nur hier).
export const BULL_BEAR = Object.freeze({
  heading: 'Bulle oder Bär?',
  text: 'Ich frage die Daten, Minute für Minute. Die Antwort steht noch aus.',
  button: 'Mitrechnen?',
});
export const SKETCH_CAPTION = 'Skizze mit erfundenen Werten.';

// Deterministischer Zufall (mulberry32), damit die Skizze immer gleich aussieht.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function sketchSeries(seed, n) {
  const r = rng(seed); const raw = []; let v = 0;
  for (let i = 0; i < n; i++) { v += (r() - 0.48) * 2; raw.push(v + Math.sin(i / 3) * 0.8); }
  const lo = Math.min(...raw), hi = Math.max(...raw);
  return raw.map(x => (x - lo) / (hi - lo));
}

export function sketchPath(series, w, h, pad = 6) {
  return series.map((v, i) => `${i ? 'L' : 'M'}${(pad + i / (series.length - 1) * (w - 2 * pad)).toFixed(1)} ${(pad + (1 - v) * (h - 2 * pad)).toFixed(1)}`).join(' ');
}
