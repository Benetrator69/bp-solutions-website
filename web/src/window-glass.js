import * as THREE from 'three';
import {roomTime} from './time.js';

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

const vertexShader = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
void main() {
  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const fragmentShader = /* glsl */`
uniform vec3 tint; uniform float baseAlpha, fresnelAlpha, streakAlpha, haze;
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 4.0);
  float s = vUv.x * 0.8 + vUv.y;                                     // schräger Glanzstreifen
  float streak = smoothstep(0.06, 0.0, abs(s - 0.95)) + 0.5 * smoothstep(0.03, 0.0, abs(s - 1.12));
  float corner = min(length(vec2(vUv.x, vUv.y) * vec2(1.6, 2.2)), length(vec2(1.0 - vUv.x, vUv.y) * vec2(1.6, 2.2)));
  float mist = haze * smoothstep(0.55, 0.0, corner);
  float a = baseAlpha + fresnelAlpha * f + streakAlpha * streak + mist;
  gl_FragColor = vec4(tint, clamp(a, 0.0, 0.5));
}`;

// Rückgabe: {material, setTime(state)}; setTime mit roomTime(...) (time.js), wie displayGlass.setTime.
export function createWindowGlass(model, date = new Date()) {
  const uniforms = {tint: {value: new THREE.Color(GLASS.tint)}, baseAlpha: {value: GLASS.baseAlpha}, fresnelAlpha: {value: GLASS.fresnelAlpha},
    streakAlpha: {value: streakLevel(roomTime(date))}, haze: {value: glassHaze(date.getHours() + date.getMinutes() / 60)}};
  const material = new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide});
  model.traverse(o => { if (o.isMesh && /^window_glass_/.test(o.name)) { o.material = material; o.renderOrder = 2; o.castShadow = o.receiveShadow = false; } });
  return {material, setTime(state) { uniforms.streakAlpha.value = streakLevel(state); }};
}
