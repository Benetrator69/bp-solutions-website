// Ausblick: Standard seit W1 ist das Achensee-Panorama für beide Fenster; ?ausblick=alt bringt die alte Landschaft zurück.
// Hier nur die reine Rechenlogik (Schalter, Sonnenbahn, Morgen/Abend), der Shader liegt in landscape-achensee.js.
// Winkel wie im Shader: az = atan(x, -z), also 0 = Rückwand, +π/2 = rechtes Fenster (Alpen), −π/2 = linkes Fenster (See).

export const ausblickMode = (search = location.search) => (new URLSearchParams(search).get('ausblick') === 'alt' ? null : 'achensee');

const RISE = 5.8, SET = 19.4;              // Stunden, grob passend zu daylight/warmth aus time.js
const RISE_AZ = 1.55, SWEEP = 2.6;         // Aufgang rechts über den Alpen, Untergang über dem See links
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Sonnenstand: bleibt bis über Mittag rechts vom Hauptgipfel (Licht von rechts), wandert am Nachmittag zum See.
export function sunPath(hour) {
  const t = (hour - RISE) / (SET - RISE);
  const c = Math.min(1, Math.max(0, t));
  const az = RISE_AZ - SWEEP * smooth(0.45, 1, c);
  const h = t < 0 ? -0.04 + 0.5 * t : t > 1 ? -0.04 - 0.5 * (t - 1) : 0.9 * Math.sin(Math.PI * c) - 0.04;
  return {az, h};
}

// Die Wärme aus roomTime gilt vormittags als Morgenrot (kühles Rosa, Gold), nachmittags als Abendrot (Orange, Violett).
export function ausblickState({hour, warmth}) {
  const morning = hour < 12.5;
  const sun = sunPath(hour);
  return {dawn: morning ? warmth : 0, dusk: morning ? 0 : warmth, sunAz: sun.az, sunH: sun.h};
}

// Uhr für die Bewegung draußen (Wasser, Wolken, Nebel): steht bei prefers-reduced-motion still,
// und nach langen Pausen (Tab im Hintergrund) läuft sie ohne Sprung weiter.
const MAX_STEP = 0.5;
export const advanceTime = (t, dt, reduced) => (reduced ? t : t + Math.min(Math.max(dt, 0), MAX_STEP));
