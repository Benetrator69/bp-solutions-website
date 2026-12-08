import * as THREE from 'three';
import {uDepthAB, DEPTH_GLSL} from './tiefe.js';

// A3-4: Schnee als echte Flocken vor beiden Fenstern, in drei Tiefen. Jede Schicht ist ein Kasten ausserhalb der Seitenwand
// (x jenseits WALL_X): die Flocken fallen darin, treiben mit dem Wind und kommen oben bzw. am anderen Ende wieder herein (am
// Kastenrand weich ein- und ausgeblendet). Sie stehen in Weltkoordinaten, verschieben sich beim Bewegen also wie die Kulisse, und
// schreiben ihre Tiefe wie die Kulisse (tiefe.js), werden also von Birke, Büschen und dem Raum verdeckt. Alles rechnet die GPU aus
// der Uhr der Kuppel (uTime): bei reduzierter Bewegung steht sie, die Flocken bleiben als Standbild. Menge nach uSnow.

export const WALL_X = 2.1;                       // Seitenwände des Raums (x = ±2,1)
// x: Abstand von der Raummitte (je Seite gespiegelt), z, h: Höhe über dem See (m); dichte je m³; r Radius (m), fall (m/s), sway (m).
// Nah: Radius so, dass die Flocken vom Startplatz aus etwa doppelt so groß wirken wie die nahen gemalten (0,13/14 rad).
export const FLAKE_LAYERS = [
  {name: 'nah', x: [WALL_X + 1.8, WALL_X + 6], z: [-16, 10], h: [0, 16], dichte: 0.35, r: 0.13, fall: 0.55, sway: 0.2},
  {name: 'mitte', x: [WALL_X + 8, WALL_X + 25], z: [-50, 35], h: [0, 30], dichte: 0.1, r: 0.07, fall: 0.8, sway: 0.35},
  {name: 'fern', x: [30, 90], z: [-140, 90], h: [0, 60], dichte: 0.012, r: 0.12, fall: 1, sway: 0.5},
];
const WIND = 0.5;                                // seitlicher Zug (m/s), in beiden Fenstern nach rechts bei uWind = +1

// Ausgangslagen (fest, aus seed) für beide Seiten: position (Kasten, y relativ zur Wasserhöhe 0), flake (r, fall, sway, Zufall),
// box (y0, Höhe, z0, Länge)
export function flakeData(seed = 1, waterY = 0) {
  let t = seed >>> 0;
  const rnd = () => { t = (t + 0x6D2B79F5) >>> 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const position = [], flake = [], box = [];
  for (const L of FLAKE_LAYERS) {
    const [x0, x1] = L.x, [z0, z1] = L.z, [h0, h1] = L.h;
    const n = Math.round((x1 - x0) * (z1 - z0) * (h1 - h0) * L.dichte);
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      position.push(side * (x0 + rnd() * (x1 - x0)), waterY + h0 + rnd() * (h1 - h0), z0 + rnd() * (z1 - z0));
      flake.push(L.r * (0.7 + 0.6 * rnd()), L.fall * (0.8 + 0.4 * rnd()), L.sway, rnd());
      box.push(waterY + h0, h1 - h0, z0, z1 - z0);
    }
  }
  return {position: new Float32Array(position), flake: new Float32Array(flake), box: new Float32Array(box)};
}

export const snowVS = /* glsl */`
attribute vec4 aFlake, aBox;
uniform float uTime, uSnow, uWind, uHalfH;
varying float vAlpha;
${DEPTH_GLSL}
void main(){
  vec3 p = position;
  float ph = aFlake.w * 6.2832;
  float y = mod(p.y - aBox.x - aFlake.y * uTime, aBox.y) / aBox.y;                       // fällt, kommt oben wieder herein
  float z = mod(p.z - aBox.z + sign(p.x) * uWind * ${WIND.toFixed(2)} * uTime, aBox.w) / aBox.w;   // links nach -z, rechts nach +z
  p.y = aBox.x + y * aBox.y; p.z = aBox.z + z * aBox.w;
  p += vec3(sin(uTime * 0.7 + ph), 0.0, 0.6 * cos(uTime * 0.55 + ph * 1.3)) * aFlake.z;    // taumelt langsam
  vec4 v = viewMatrix * vec4(p, 1.0);
  float size = aFlake.x * projectionMatrix[1][1] * uHalfH * 2.0 / max(-v.z, 0.01);        // Durchmesser in Pixeln
  vAlpha = smoothstep(0.0, 0.05, y) * smoothstep(1.0, 0.9, y) * smoothstep(0.0, 0.05, z) * smoothstep(1.0, 0.95, z) * min(1.0, size / 2.0);
  gl_PointSize = clamp(size, 2.0, 96.0);
  gl_Position = project(vec4(p, 1.0));
  if(fract(aFlake.w * 7.31) >= uSnow){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; }   // Menge nach uSnow
}`;

export const snowFS = /* glsl */`
precision highp float;
uniform float uDay;
varying float vAlpha;
void main(){
  float a = smoothstep(1.0, 0.35, length(gl_PointCoord - 0.5) * 2.0) * vAlpha;
  if(a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.95) * mix(0.3, 1.0, uDay), a);   // wie der gemalte Schnee: nachts gedämpft
}`;

// look: Uniforms des Bausteins (uTime, uSnow, uWind, uDay der Kuppel)
export function createSchnee({look, waterY}) {
  const d = flakeData(1, waterY), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
  g.setAttribute('aFlake', new THREE.BufferAttribute(d.flake, 4));
  g.setAttribute('aBox', new THREE.BufferAttribute(d.box, 4));
  const uniforms = {uTime: look.uTime, uSnow: look.uSnow, uWind: look.uWind, uDay: look.uDay, uHalfH: {value: 450}, uDepthAB};
  const points = new THREE.Points(g, new THREE.ShaderMaterial({uniforms, vertexShader: snowVS, fragmentShader: snowFS,
    transparent: true, depthWrite: false, toneMapped: false}));
  // durchsichtig: nach der Kulisse, vor dem Fensterglas (renderOrder 2)
  points.name = 'schnee'; points.frustumCulled = false; points.renderOrder = 1;
  const size = new THREE.Vector2();
  points.onBeforeRender = renderer => { uniforms.uHalfH.value = renderer.getDrawingBufferSize(size).y / 2; };
  return points;
}
