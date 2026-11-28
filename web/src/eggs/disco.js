// Egg 7: Diskomodus (Licht). Sanfter Farbwechsel im Takt (112 BPM): vier Viertel je Farbe, halten und zwei Viertel überblenden.
// Kein Blitzen: Farben von ähnlicher Helligkeit, langsame Übergänge. Grenzen stehen in DISCO_LIMITS und werden getestet.
export const BPM = 112;
export const DISCO_PALETTE = ['#2FA6A0', '#9A80E0', '#C58A2A', '#D96BAE', '#5A8AE0'];   // türkis, violett, bernstein, rosa, blau; kein hartes Rot
export const DISCO_LIMITS = {maxFlashHz: 1, maxLumaStep: 0.08, maxLumaPerSecond: 0.1, opacity: 0.3};   // weit unter der 3-Hz-Grenze

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const relLuma = hex => { const [r, g, b] = rgb(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const toHex = c => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const smooth = x => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

// t in Sekunden seit dem Start. Je Farbe 4 Viertel: 2 halten, 2 überblenden.
export function discoColor(t, {bpm = BPM, palette = DISCO_PALETTE} = {}) {
  const beat = 60 / bpm, pos = Math.max(0, t) / beat, step = Math.floor(pos / 4), phase = pos - step * 4;
  const index = step % palette.length, a = rgb(palette[index]), b = rgb(palette[(index + 1) % palette.length]);
  const mix = phase < 2 ? 0 : smooth((phase - 2) / 2);
  return {color: toHex(a.map((v, i) => v + (b[i] - v) * mix)), index, mix};
}

// Misst Helligkeitsänderungen über `seconds` mit 60 Abtastungen je Sekunde.
export function measure(seconds = 30, opts = {}) {
  const hz = 60, n = seconds * hz, luma = Array.from({length: n}, (_, i) => relLuma(discoColor(i / hz, opts).color));
  // Änderungsrate über 0,25 s (die 8-Bit-Rundung der Farbwerte würde bei Einzelbildern Sprünge vortäuschen)
  const win = hz / 4; let maxPerSecond = 0;
  for (let i = win; i < n; i++) maxPerSecond = Math.max(maxPerSecond, Math.abs(luma[i] - luma[i - win]) * 4);
  // Wendepunkte der Helligkeit mit merklichem Ausschlag: zwei Wendepunkte = ein Hell-Dunkel-Zyklus
  let extrema = 0, dir = 0, ref = luma[0];
  for (let i = 1; i < n; i++) {
    const d = luma[i] - ref;
    if (dir <= 0 && d >= 0.02) { if (dir < 0) extrema++; dir = 1; ref = luma[i]; }
    else if (dir >= 0 && d <= -0.02) { if (dir > 0) extrema++; dir = -1; ref = luma[i]; }
    else if ((dir > 0 && luma[i] > ref) || (dir < 0 && luma[i] < ref)) ref = luma[i];
  }
  const palette = opts.palette ?? DISCO_PALETTE, ls = palette.map(relLuma);
  let step = 0; for (let i = 0; i < ls.length; i++) step = Math.max(step, Math.abs(ls[i] - ls[(i + 1) % ls.length]));
  return {maxLumaPerSecond: maxPerSecond, maxLumaStep: step, flashHz: extrema / 2 / seconds};
}

// Steuerung mit austauschbarem Anschluss an den Raum (adapter: snapshot, apply(color, opacity), restore(snapshot)).
export function createDisco({adapter, reduced = false}) {
  let snapshot = null, running = false;
  return {
    start() { if (running) return; running = true; if (!reduced) snapshot = adapter.snapshot(); },
    update(t) { if (!running || reduced) return; adapter.apply(discoColor(t).color, DISCO_LIMITS.opacity); },
    stop() { if (!running) return; running = false; if (snapshot) { adapter.restore(snapshot); snapshot = null; } },
    get running() { return running; },
  };
}
