import * as THREE from 'three';
import {roomTime} from './time.js';
import {advanceTime} from './ausblick.js';

// R3 (D2/E2): Glasscheiben window_glass_l/_r aus Blender. Fast durchsichtig; Spiegelung nur bei flachem Blickwinkel
// (Fresnel), ein schräger Glanzstreifen, an den unteren Ecken ein Hauch Dunst (morgens stärker). Kein Echtzeit-Spiegel,
// keine Transmission: ein kleiner Shader, durchsichtig gezeichnet, schreibt keine Tiefe.
export const GLASS = {baseAlpha: .025, fresnelAlpha: .28, streakAlpha: .05, streakNight: .012, tint: '#FBEBD0'};
// Befund D (2026-11-24): Der Glanzstreifen folgt dem Tageslicht wie das Displayglas (display-glass.js): tagsüber
// unverändert (streakAlpha), nachts fast weg (streakNight) – im Dunkeln gibt es nichts, was ihn spiegeln könnte.
export const streakLevel = state => GLASS.streakNight + (GLASS.streakAlpha - GLASS.streakNight) * state.daylight;
export function glassHaze(hour) {
  const morning = Math.exp(-(((hour - 7) / 1.6) ** 2));          // Gipfel um 7 Uhr
  const evening = Math.exp(-(((hour - 21) / 2.5) ** 2)) * .4;
  return .06 + .24 * morning + .06 * evening;
}

// Teil A: Regentropfen nur bei Regen und nicht auf kleinen Touch-Geräten (zu teuer, Scheibe dort klein).
export const dropLevel = (kind, small) => (kind === 'regen' && !small ? 1 : 0);

const vertexShader = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
void main() {
  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const fragmentShader = /* glsl */`
uniform vec3 tint; uniform float baseAlpha, fresnelAlpha, streakAlpha, haze, drops, gTime;
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Teil A: Regentropfen, fast alle stehend, jeder zehnte rinnt langsam (mit gTime, steht bei reduced-motion)
float dropsAt(vec2 uv){
  vec2 g = uv * vec2(22.0, 14.0), id = floor(g), f = fract(g) - 0.5;
  f.y += step(0.9, h21(id + 5.5)) * (fract(gTime * 0.04 + h21(id)) - 0.5) * 0.9;
  vec2 o = (vec2(h21(id), h21(id + 3.7)) - 0.5) * 0.6;
  float r = 0.05 + 0.07 * h21(id + 9.1);
  return step(0.45, h21(id + 1.9)) * smoothstep(r, r * 0.6, length((f - o) * vec2(1.0, 0.8)));
}
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 4.0);
  float s = vUv.x * 0.8 + vUv.y;                                     // schräger Glanzstreifen
  float streak = smoothstep(0.06, 0.0, abs(s - 0.95)) + 0.5 * smoothstep(0.03, 0.0, abs(s - 1.12));
  float corner = min(length(vec2(vUv.x, vUv.y) * vec2(1.6, 2.2)), length(vec2(1.0 - vUv.x, vUv.y) * vec2(1.6, 2.2)));
  float mist = haze * smoothstep(0.55, 0.0, corner);
  float a = baseAlpha + fresnelAlpha * f + streakAlpha * streak + mist;
  a += drops * dropsAt(vUv) * 0.22;
  gl_FragColor = vec4(tint, clamp(a, 0.0, 0.5));
}`;

// Rückgabe: {material, setTime(state)}; setTime mit roomTime(...) (time.js), wie displayGlass.setTime.
export function createWindowGlass(model, date = new Date(), {small = false} = {}) {
  const uniforms = {tint: {value: new THREE.Color(GLASS.tint)}, baseAlpha: {value: GLASS.baseAlpha}, fresnelAlpha: {value: GLASS.fresnelAlpha},
    streakAlpha: {value: streakLevel(roomTime(date))}, haze: {value: glassHaze(date.getHours() + date.getMinutes() / 60)}, drops: {value: 0}, gTime: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide});
  model.traverse(o => { if (o.isMesh && /^window_glass_/.test(o.name)) { o.material = material; o.renderOrder = 2; o.castShadow = o.receiveShadow = false; } });
  let last = performance.now();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return {material,
    setTime(state) { uniforms.streakAlpha.value = streakLevel(state); },
    setWeather(kind) { uniforms.drops.value = dropLevel(kind, small); },
    tick() { const now = performance.now(); uniforms.gTime.value = advanceTime(uniforms.gTime.value, (now - last) / 1000, reduced.matches); last = now; }};
}
