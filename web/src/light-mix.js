// Gewichte der gebackenen Stimmungen aus den Tageszeit-Werten von time.js (dieselben, die den Ausblick färben):
// warmth = Morgen (vormittags) bzw. Abend (nachmittags), der Rest teilt sich nach daylight in Tag und Nacht. Stetig, weil
// warmth und daylight stetig sind und warmth beim Umschalten um 12:30 bzw. Mitternacht praktisch 0 ist (< 1e-4).
// L1: Morgen ist die vierte Stimmung (H5, Sonnenaufgang über den Alpen). Die Reihenfolge ist der Kanal im Shader.
export const MOODS = ['day', 'dusk', 'night', 'dawn'];
const MORNING_UNTIL = 12.5;          // wie ausblick.js (ausblickState): vor 12:30 ist Wärme Morgenrot
const clamp01 = x => Math.min(1, Math.max(0, x));
export function moodWeights({daylight, warmth, hour}) {
  const warm = clamp01(warmth), d = clamp01(daylight);
  const morning = hour !== undefined && hour < MORNING_UNTIL;
  return {day: (1 - warm) * d, dusk: morning ? 0 : warm, night: (1 - warm) * (1 - d), dawn: morning ? warm : 0};
}
// Die n Stimmungen mit dem größten Gewicht, größtes zuerst.
export function topMoods(weights, n = 2) {
  return [...MOODS].sort((a, b) => weights[b] - weights[a]).slice(0, n);
}
// L1 Ladegröße: Beim Start nur die Stimmungen laden, die sichtbar mitzählen (Gewicht ab START_MIN, höchstens zwei),
// alle anderen erst, wenn ihr Gewicht steigt (baked-light.js). Um 13 Uhr ist das nur der Tag.
const START_MIN = 0.1;
export function startMoods(weights, max = 2) {
  const top = topMoods(weights, max);
  return [top[0], ...top.slice(1).filter(m => weights[m] >= START_MIN)];
}
// Nachgeladen wird eine Stimmung erst ab 1 % Gewicht (darunter ist sie im Bild nicht zu sehen; beim Zuschalten springt
// das Licht um höchstens 1 %). Vorher (0,2 %) lud um 13:30 schon die Abend-Lightmap mit.
const LAZY_MIN = 0.01;
export const wantedMoods = weights => MOODS.filter(m => weights[m] >= LAZY_MIN);
// Gewichte auf die bereits geladenen Stimmungen umlegen (fehlende zählen 0, Rest neu normiert).
export function renormalize(weights, loaded) {
  const sum = MOODS.reduce((s, m) => s + (loaded.has(m) ? weights[m] : 0), 0);
  const out = {};
  for (const m of MOODS) out[m] = loaded.has(m) && sum > 0 ? weights[m] / sum : 0;
  if (sum === 0 && loaded.size) out[[...loaded][0]] = 1;
  return out;
}
