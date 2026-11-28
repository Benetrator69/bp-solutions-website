// L1: Wie eine Grundfarbe unter gebackenem Licht am Bildschirm erscheint, und welche Grundfarbe man braucht, damit ein
// gewünschter Farbton herauskommt. Nachbau der Kette im Browser (three 0.180):
//   Strahldichte = Grundfarbe (linear) * Lightmap-Wert (baked-light.js, Lambert: irradiance * albedo / PI, irradiance = Wert * PI)
//   -> ACESFilmicToneMapping mit toneMappingExposure (= 2^exposure der Stimmung) -> sRGB.
// Ursache des zu roten Rostbrauns: Das gebackene Licht an der Rückwand ist warm (G/R 0,63, B/R 0,29), das multipliziert
// sich mit dem ohnehin roten Farbwert, und der dunkle Fuß der ACES-Kurve drückt die kleinen Grün- und Blauwerte fast auf 0.
export const srgbToLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const linearToSrgb = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export const hexToLinear = hex => [1, 3, 5].map(i => srgbToLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
export const linearToHex = rgb => '#' + rgb.map(c => Math.round(Math.min(1, Math.max(0, linearToSrgb(c))) * 255).toString(16).padStart(2, '0')).join('');
export const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// three/src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js (ACESFilmicToneMapping), Matrizen spaltenweise.
const IN = [[0.59719, 0.07600, 0.02840], [0.35458, 0.90834, 0.13383], [0.04823, 0.01566, 0.83777]];
const OUT = [[1.60475, -0.10208, -0.00327], [-0.53108, 1.10813, -0.07276], [-0.07367, -0.00605, 1.07602]];
const mul = (cols, v) => [0, 1, 2].map(r => cols[0][r] * v[0] + cols[1][r] * v[1] + cols[2][r] * v[2]);
const fit = v => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
export function acesFilmic(rgb, exposure) {
  const v = mul(IN, rgb.map(c => c * exposure / 0.6)).map(fit);
  return mul(OUT, v).map(c => Math.min(1, Math.max(0, c)));
}

// Angezeigte Farbe (sRGB 0..1, mit linear = true die lineare Ausgabe vor der sRGB-Kurve)
export function displayColor(albedo, light, exposure, linear = false) {
  const out = acesFilmic(albedo.map((a, k) => a * light[k]), exposure);
  return linear ? out : out.map(linearToSrgb);
}

// Grundfarbe (linear), die unter diesem Licht den Farbton von targetHex zeigt, mit der angezeigten Helligkeit targetLum
// (lineare Leuchtdichte). Feste-Punkt-Iteration je Kanal; Ergebnis auf (0, 1] begrenzt.
export function albedoFor(targetHex, light, exposure, targetLum) {
  const t = hexToLinear(targetHex), want = t.map(c => c * targetLum / luminance(t));
  let a = [...t];
  for (let i = 0; i < 60; i++) {
    const shown = displayColor(a, light, exposure, true);
    a = a.map((v, k) => Math.min(1, Math.max(1e-4, v * (want[k] / Math.max(shown[k], 1e-6)) ** 0.8)));
  }
  return a;
}
