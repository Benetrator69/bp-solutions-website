// Gemeinsame Rausch- und Gratfunktionen für die gemalten Landschaften (bisheriger Ausblick und Designprobe I).
export const NOISE_GLSL = /* glsl */`
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i = 0; i < 4; i++){ s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
float ridge(vec2 p){ float a = 0.5, s = 0.0; for(int i = 0; i < 4; i++){ float n = 1.0 - abs(noise(p) * 2.0 - 1.0); s += a * n * n; p = p * 2.1 + vec2(5.3, 1.7); a *= 0.5; } return s; }
float pines(float x, float seed){
  float a = pow(1.0 - abs(fract(x) - 0.5) * 2.0, 1.25) * (0.35 + 0.65 * hash(vec2(floor(x), seed)));
  float y = x * 1.73 + 0.37;
  float b = pow(1.0 - abs(fract(y) - 0.5) * 2.0, 1.25) * (0.35 + 0.65 * hash(vec2(floor(y), seed + 7.0)));
  return max(a, b);
}
`;
