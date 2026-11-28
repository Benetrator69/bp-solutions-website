// R1 Boden (G1): Fischgrät-Parkett als Muster im Bodenshader (keine Geometrie). Stäbe 7 × 42 cm, 90-Grad-Fischgrät,
// diagonal (45 Grad) zu den Wänden verlegt. Die Rechnung steht hier zweimal: als JS (getestet, parkett.test.js) und als
// GLSL (PARKETT_GLSL, im Shader von surfaces.js) – beide Fassungen folgen Zeile für Zeile derselben Herleitung.
//
// Herleitung (Einheit = Stabbreite, n = Länge/Breite, ganzzahlig): Im um 45 Grad gedrehten System (a entlang, b quer)
// liegen die liegenden Stäbe H in Zeile r = floor(b) bei a ∈ [r + 2tn, r + 2tn + n); die Lücke daneben, a ∈ [r + 2tn + n,
// r + 2(t+1)n), füllen n stehende Stäbe V der Spalte X = floor(a), die bei b = X − (2n − 1) − 2tn beginnen. Gitter der
// Wiederholung: (1, 1) und (n, −n), Fläche 2n = zwei Stäbe.
export const PARKETT = {
  width: .07, length: .42,
  // Honig bis Kastanie; dunkler und röter als die Bernstein-Tischplatte (#C98A3C), damit der Tisch vorne bleibt.
  base: '#94613A', honey: '#A97441', chestnut: '#87542F',
};
const S = Math.SQRT1_2;

export function herringbone(x, z, {width = PARKETT.width, length = PARKETT.length} = {}) {
  const n = Math.round(length / width);
  const a = (x + z) * S / width, b = (z - x) * S / width;          // gedrehtes System in Stabbreiten
  const r = Math.floor(b), q = a - r, t = Math.floor(q / (2 * n)), f = q - 2 * t * n;
  const U = [S, S], V = [-S, S];                                     // Richtungen von a und b in (x, z)
  if (f < n) return {vertical: false, id: [r, t], along: f * width, across: (b - r) * width, dirAlong: U, dirAcross: V};
  const X = Math.floor(a), start = X - (2 * n - 1) - 2 * t * n;
  return {vertical: true, id: [X, t], along: (b - start) * width, across: (a - X) * width, dirAlong: V, dirAcross: U};
}

// Fugenkontrast je nach Pixelgröße auf dem Boden (Meter je Pixel, im Shader aus fwidth): nah voll, ab einem Sechstel der
// Stabbreite je Pixel aus. Sonst flimmern die 1-mm-Fugen in der Ferne als Moiré.
export const JOINT_FADE = [.0012, PARKETT.width / 6];
export function jointContrast(footprint, [lo, hi] = JOINT_FADE) {
  if (footprint <= lo) return 1;
  if (footprint >= hi) return 0;
  const t = (footprint - lo) / (hi - lo);
  return 1 - t * t * (3 - 2 * t);
}

const glslFloat = v => (Number.isInteger(v) ? `${v}.0` : `${v}`);
// GLSL-Fassung von herringbone und jointContrast. Liefert vec4(along, across, id) und die Lage über out-Parameter.
export const PARKETT_GLSL = /* glsl */`
const float PK_W = ${glslFloat(PARKETT.width)}, PK_N = ${glslFloat(Math.round(PARKETT.length / PARKETT.width))};
vec4 pkHerringbone(vec2 xz, out float vertical) {
  float a = (xz.x + xz.y) * 0.70710678 / PK_W, b = (xz.y - xz.x) * 0.70710678 / PK_W;
  float r = floor(b), q = a - r, t = floor(q / (2.0 * PK_N)), f = q - 2.0 * t * PK_N;
  if (f < PK_N) { vertical = 0.0; return vec4(f * PK_W, (b - r) * PK_W, r, t); }
  float X = floor(a), start = X - (2.0 * PK_N - 1.0) - 2.0 * t * PK_N;
  vertical = 1.0; return vec4((b - start) * PK_W, (a - X) * PK_W, X, t);
}
float pkJointContrast(float footprint) { return 1.0 - smoothstep(${glslFloat(JOINT_FADE[0])}, ${glslFloat(JOINT_FADE[1])}, footprint); }
`;
