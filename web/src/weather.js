// Teil A/B: Jahreszeit und Wetter nach fester Datumsregel (keine Wetter-API). Ein Kalendertag (Ortszeit) hat ein Wetter,
// gleich für alle Besucher und bei jedem Neuladen; Bild (Aussicht) und Ton (Teil B) lesen beide nur weatherFor().
export const KINDS = ['klar', 'bewoelkt', 'regen', 'schnee', 'nebel'];
export const SEASONS = ['fruehling', 'sommer', 'herbst', 'winter'];
export const WEATHER_TABLE = {
  fruehling: {klar: 0.45, bewoelkt: 0.20, regen: 0.25, nebel: 0.10},
  winter: {klar: 0.45, bewoelkt: 0.20, schnee: 0.25, nebel: 0.10},
  sommer: {klar: 0.55, bewoelkt: 0.20, regen: 0.20, nebel: 0.05},
  herbst: {klar: 0.40, bewoelkt: 0.20, regen: 0.20, nebel: 0.20},
};

export function seasonFor(date) {
  const m = date.getMonth() + 1;
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'fruehling' : m <= 8 ? 'sommer' : 'herbst';
}
const pad = n => String(n).padStart(2, '0');
export const dayKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// FNV-1a über den Datumstext, danach ein Mischschritt (mulberry32), damit benachbarte Tage nicht ähnlich ausfallen.
function dayRandom(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  h = (h + 0x6D2B79F5) | 0;
  let t = Math.imul(h ^ (h >>> 15), 1 | h);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function weatherFor(date, search = '') {
  const q = new URLSearchParams(search);
  const season = SEASONS.includes(q.get('jahreszeit')) ? q.get('jahreszeit') : seasonFor(date);
  if (KINDS.includes(q.get('wetter'))) return {season, kind: q.get('wetter')};
  const r = dayRandom(dayKey(date));
  let acc = 0;
  for (const [kind, p] of Object.entries(WEATHER_TABLE[season])) { acc += p; if (r < acc) return {season, kind}; }
  return {season, kind: 'klar'};
}

// A2-4: Wind je Kalendertag, −1 = nach links, +1 = nach rechts; gemeinsam für Wolken, Wellen und Niederschlag.
// Aus demselben Tageswert wie das Wetter, aber aus seinem untersten Bit, damit die Richtung nicht an der Wetterart hängt.
export function windFor(date, search = '') {
  const q = new URLSearchParams(search).get('wind');
  if (q === 'links') return -1;
  if (q === 'rechts') return 1;
  return (dayRandom(dayKey(date)) * 4294967296) & 1 ? 1 : -1;
}

// Stärken je Wetter für Bild (Shader-Uniforms) und Ton (Teil B). warm = Faktor für Morgen-/Abendrot.
export const WEATHER_LEVELS = {
  klar: {cloud: 0, rain: 0, snow: 0, fog: 0, warm: 1, waves: 0.5},
  bewoelkt: {cloud: 0.85, rain: 0, snow: 0, fog: 0, warm: 0.3, waves: 0.6},
  regen: {cloud: 1, rain: 1, snow: 0, fog: 0.35, warm: 0.3, waves: 0.8},
  schnee: {cloud: 1, rain: 0, snow: 1, fog: 0.3, warm: 0.3, waves: 0.4},
  nebel: {cloud: 0.6, rain: 0, snow: 0, fog: 1, warm: 0.3, waves: 0.25},
};
export const blendLevels = (a, b, t) => {
  const k = Math.min(1, Math.max(0, t));
  return Object.fromEntries(Object.keys(a).map(n => [n, a[n] * (1 - k) + b[n] * k]));
};
