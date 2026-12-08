import * as THREE from 'three';
import {CROPS, SOURCE, FOV_H} from '../aussicht-photo.js';
import {atUv, REF} from './index.js';
import {uDepthAB, DEPTH_GLSL, SET_DEFINES} from './tiefe.js';
import {AUSSICHT_GLSL} from '../aussicht-glsl.js';
import {birkeFiles} from './regel.js';

// A3-2: die verschneite Birke vor dem linken Fenster als echtes 3D-Objekt (Bilder: web/tools/kulisse_birke.py).
// Stamm und Hauptäste sind Röhren entlang der gemalten Linien, mit der Rinde aus dem Gemälde (vom Bezugspunkt aus projiziert).
// Das feine Astwerk besteht aus ≈ 270 Stücken, entlang der Äste geschnitten (zusammenhängende Abschnitte, keine Kacheln); jedes
// Stück ist eine Karte, deren vier Ecken auf den Sehstrahlen ihrer Bildecken liegen, in eigener Tiefe (Ast neigt sich nach vorn
// oder hinten, Krone ≈ 3 m tief). Vom Bezugspunkt aus deckt sich alles mit dem Gemälde; wer sich bewegt, sieht die Äste
// gegeneinander und gegen den See wandern. Die Astspitzen wiegen sich kaum merklich; bei reduzierter Bewegung stehen sie still.

export const BIRCH_DIST = 14;               // Horizontalentfernung der Krone vom Bezugspunkt (m), wie die Tafel aus Aufgabe 1
const SWAY = 0.03;                          // Wind: Ausschlag (m) an den äussersten Spitzen
const PX_PER_RAD = CROPS.links.w / FOV_H * 3612 / SOURCE.w;   // Gemäldepixel je Radiant
const uOfF = f => (f * SOURCE.w - CROPS.links.x) / CROPS.links.w;

// Ecken eines Stücks (unten links, unten rechts, oben rechts, oben links) in Weltkoordinaten
export function pieceCorners(p) {
  const [f0, v0, f1, v1] = p.r;
  return [[f0, v0], [f1, v0], [f1, v1], [f0, v1]].map(([f, v], i) => atUv('links', uOfF(f), v, BIRCH_DIST + p.dz[i]));
}

// proj: Projektions-Uniforms der Kulisse, look: Uniforms des gemeinsamen Bausteins (Tageszeit, Wetter, Uhr)
export function createBirke({season = 'winter', base = '/', proj, look}) {
  const group = new THREE.Group(); group.name = 'birke';
  const files = birkeFiles(season, base), loader = new THREE.TextureLoader(), loads = [];
  const tex = url => {
    let ok, fail; loads.push(new Promise((a, b) => { ok = a; fail = b; }));
    const t = loader.load(url, ok, undefined, fail); t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;   // aus der Nähe gesehen, kaum verkleinert: Bildspeicher sparen
    return t;
  };
  const uniforms = {uAtlas: {value: tex(files.aeste)}, uBark: {value: tex(files.rinde)}, uBarkRect: {value: new THREE.Vector4()},
    uRef: {value: REF}, uSway: {value: 1}, uCropF: {value: new THREE.Vector2(CROPS.links.x / SOURCE.w, CROPS.links.w / SOURCE.w)}, uDepthAB, ...proj, ...look};
  const json = fetch(files.json).then(r => { if (!r.ok) throw new Error(`${files.json}: ${r.status}`); return r.json(); });
  const ready = Promise.all([json, ...loads]).then(([data]) => build(data));

  function build(data) {
    uniforms.uBarkRect.value.set(...data.rinde);
    // Röhren: Ring aus 10 Punkten; Radius aus der gemalten Breite in der jeweiligen Entfernung
    const pos = [], idx = [], SEG = 10;
    for (const line of data.linien) {
      const n = line.p.length, pts = line.p.map(([f, v, r], i) => {
        const p = atUv('links', uOfF(f), v, BIRCH_DIST + line.dz[0] + (line.dz[1] - line.dz[0]) * i / (n - 1));
        return {p, r: r * 3612 / PX_PER_RAD * p.distanceTo(REF)};
      });
      if (line.name === 'stamm_links' || line.name === 'stamm_rechts') {   // Fuß bis zum Ufer verlängern (hinter den Büschen)
        const f = pts[0].p.clone(); f.y -= 2.5; pts.unshift({p: f, r: pts[0].r * 1.1});
      }
      const start = pos.length / 3, t = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3();
      pts.forEach(({p, r}, i) => {
        t.subVectors(pts[Math.min(i + 1, pts.length - 1)].p, pts[Math.max(i - 1, 0)].p).normalize();
        x.set(0, 1, 0).cross(t); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); y.crossVectors(t, x);
        for (let s = 0; s < SEG; s++) { const a = s / SEG * Math.PI * 2; pos.push(...p.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).toArray()); }
      });
      for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < SEG; s++) {
        const a = start + i * SEG + s, b = start + i * SEG + (s + 1) % SEG; idx.push(a, a + SEG, b, b, a + SEG, b + SEG);
      }
      // Kappe an der Spitze (sonst sieht man von schräg in die Röhre)
      const tip = pts[pts.length - 1].p, c = pos.length / 3; pos.push(tip.x, tip.y, tip.z);
      for (let s = 0; s < SEG; s++) idx.push(start + (pts.length - 1) * SEG + s, start + (pts.length - 1) * SEG + (s + 1) % SEG, c);
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx);
    const trunk = new THREE.Mesh(tg, new THREE.ShaderMaterial({uniforms, vertexShader: barkVS, fragmentShader: barkFS, defines: {...SET_DEFINES}, side: THREE.DoubleSide, toneMapped: false}));
    trunk.name = 'birke_stamm'; trunk.frustumCulled = false; group.add(trunk);

    // Aststücke: je Stück eine Karte (zwei Dreiecke), Atlasfeld als uv, Wind nach Lage am Ast (0 am Stamm … 1 an den Spitzen)
    const [AW, AH] = data.atlas, P = [], UV = [], SW = [], I = [];
    data.stuecke.forEach((p, k) => {
      const s = P.length / 3, [ax0, ay0, ax1, ay1] = p.a;
      pieceCorners(p).forEach(c => P.push(c.x, c.y, c.z));
      UV.push(ax0 / AW, ay0 / AH, ax1 / AW, ay0 / AH, ax1 / AW, ay1 / AH, ax0 / AW, ay1 / AH);
      const ph = (Math.sin(k * 127.1) * 43758.5453) % 1 * 6.28, amp = SWAY * p.g * p.g;
      for (let i = 0; i < 4; i++) SW.push(ph, amp);
      I.push(s, s + 1, s + 2, s, s + 2, s + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(SW, 2)); g.setIndex(I);
    const twigs = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms, vertexShader: twigVS, fragmentShader: twigFS, defines: {...SET_DEFINES}, side: THREE.DoubleSide, toneMapped: false}));
    twigs.name = 'birke_aeste'; twigs.frustumCulled = false; group.add(twigs);
    return {stuecke: data.stuecke.length, dreiecke: (idx.length + I.length) / 3};
  }
  return {group, uniforms, ready};
}

const barkVS = /* glsl */`
varying vec3 vWorld;
${DEPTH_GLSL}
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = project(w); }`;
// Rinde: Gemälde vom Bezugspunkt aus auf die Röhre projiziert (wie die Kulisse), aus dem Rindenausschnitt (Gemäldeanteile)
export const barkFS = /* glsl */`
precision highp float;
varying vec3 vWorld;
uniform sampler2D uBark; uniform vec4 uBarkRect; uniform vec3 uRef; uniform vec2 uCropF;
uniform float uFovV, uHorizon, uAzC;
${AUSSICHT_GLSL}
void main(){
  vec3 d = vWorld - uRef;
  vec2 raw = vec2(0.5 + (atan(d.x, -d.z) - uAzC) / uFovH, uHorizon + atan(d.y, length(d.xz)) / uFovV);
  vec2 fv = vec2(uCropF.x + raw.x * uCropF.y, raw.y);
  vec2 t = (fv - uBarkRect.xy) / (uBarkRect.zw - uBarkRect.xy);
  vec3 col = texture2D(uBark, clamp(t, 0.0, 1.0)).rgb;
  gl_FragColor = vec4(worldLook(col, vWorld, 0.0, vec3(0.0)), 1.0);
}`;
const twigVS = /* glsl */`
attribute vec2 aSway;
uniform float uTime, uSway;
varying vec2 vUv;
varying vec3 vWorld;
${DEPTH_GLSL}
void main(){
  vec3 p = position;
  float s = sin(uTime * 1.1 + aSway.x) * 0.7 + sin(uTime * 2.3 + aSway.x * 1.7) * 0.3;
  p += vec3(s, 0.3 * s, 0.5 * cos(uTime * 0.9 + aSway.x)) * aSway.y * uSway;
  vUv = uv;
  vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz;
  gl_Position = project(w);
}`;
// Ungeleuchtet: Farben wie gemalt. Kanten per Alphatest scharf (weicher Alpharand im Atlas gibt glatte Kurven).
export const twigFS = /* glsl */`
precision highp float;
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec3 vWorld;
${AUSSICHT_GLSL}
void main(){
  vec4 c = texture2D(uAtlas, vUv);
  if(c.a < 0.5) discard;
  vec3 col = c.rgb;
  gl_FragColor = vec4(worldLook(col, vWorld, 0.0, vec3(0.0)), 1.0);
}`;
