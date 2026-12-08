import * as THREE from 'three';
import {CROPS, SOURCE, FOV_H, HORIZON_V, fovV, PARALLAX_REF, shoreUniforms} from '../aussicht-photo.js';
import {AUSSICHT_GLSL} from '../aussicht-glsl.js';
import {SET_FAR, depthFor, uDepthAB, DEPTH_GLSL, SET_DEFINES} from './tiefe.js';
import {WEATHER_LEVELS} from '../weather.js';
import {createSchnee} from './schnee.js';
import {kulisseFiles} from './regel.js';
import {createBirke} from './birke.js';
export {SET_FAR, depthFor, uDepthAB};

// A3 „Kulisse“: statt des Kuppelbilds eine echte 3D-Kulisse je Fenster. Grobe Ersatzformen (Seefläche, Hang-Relief, Himmelsschale,
// nahe Ebenen), alle mit dem Gemälde bemalt, das vom Startplatz (PARALLAX_REF) aus projiziert wird wie ein Dia. Von dort deckt sich
// alles mit der Aufteilung A1 (CROPS, azC ±1,02, FOV_H, HORIZON_V); wer sich bewegt, sieht echte Parallaxe. Die beiden Hälften
// (links az < 0, rechts az > 0) treffen sich hinter der Rückwand. Bilder: web/tools/kulisse_platten.py, web/tools/kulisse_birke.py.
// A3-2: Birke als 3D-Objekt (birke.js), Büsche/Ufer als drei gestaffelte Ebenen, Boot als eigenes Stück. Jenseits des Gemäldes setzt
// die Platte Hang, See und Himmel aus Stücken desselben Stoffs fort, die nahen Ebenen aus versetzten Buschstücken (nah.json).
// A3-3: Tageszeit, Himmel, Wolken, Wetter, Niederschlag und Uferlichter mit dem Baustein der Kuppel (aussicht-glsl.js) und denselben
// Uniform-Objekten (landscape.js setzt sie einmal je Bild). Nebel nach echter Entfernung, Uferlichter an ihrem Platz auf dem Relief.
// A3-4: Wasser mit Wellenbändern fest auf der Seefläche (Baustein, Stärke nach Wetter = uWaves der Kuppel), Schnee als Flocken im Raum (schnee.js).

export const REF = new THREE.Vector3(PARALLAX_REF.x, PARALLAX_REF.y, PARALLAX_REF.z);
// Augenhöhe über dem See: Haus am Hang, zweiter Stock. 8 m legen das freie Wasser am unteren Bildrand auf ≈ 19 m Entfernung.
export const EYE_ABOVE_WATER = 8;
export const WATER_Y = REF.y - EYE_ABOVE_WATER;
export const SIDES = ['links', 'rechts'];
// Bildbereich je Fenster als Anteil der Gemäldebreite und Höhe der nahen Ebene: = RANGE, NEAR_TOP in kulisse_platten.py
export const RANGE = {links: [0, 0.6], rechts: [0.39, 1]};
const PAINT_W = 3612, PAINT_H = 1742;
export const NEAR_TOP = {links: 0.68, rechts: 0.46};
// Das Nahe reicht NEAR_BELOW Gemäldezeilen unter den Bildrand (senkrecht gespiegelte Büsche, = NEAR_BELOW in kulisse_platten.py)
const NEAR_B = 200 / 1742;
export const nearV = (side, v) => (v + NEAR_B) / (NEAR_TOP[side] + NEAR_B);
// Texturspalten (Gemäldepixel) der Platte über den ganzen Halbraum und des Nahen über den Bildbereich, = TEX_COLS in kulisse_platten.py
export const TEX_COLS = {links: [-1783, 2864], rechts: [715, 5363]};
export const NEAR_COLS = {links: [0, 2168], rechts: [1408, 3612]};
// Nahe Ebenen: Abstand vorn, Mitte, hinten (m), = RADII in kulisse_platten.py. Alpha im Nahen (geschachtelt): 255 vorn, 191 Mitte,
// 128 hinten, 64 Boot. Ebene k nimmt alles ab ihrer Schwelle: die hinteren reichen unter die vorderen, beim Bewegen keine Lücken.
export const RADII = [6.5, 9, 12];
const THR = [223 / 255, 159.5 / 255, 96 / 255];
const RANGE_A = k => k === 'boot' ? [32 / 255, 96 / 255] : [THR[k - 1], 2];
export const accepts = (a, k) => { const [lo, hi] = RANGE_A(k); return a >= lo && a < hi; };

const FOVV = fovV('links');   // beide Ausschnitte gleich hoch
const azOf = (side, u) => CROPS[side].azC + (u - 0.5) * FOV_H;
const uOfAz = (side, az) => 0.5 + (az - CROPS[side].azC) / FOV_H;
const elOf = v => (v - HORIZON_V) * FOVV;
const fOf = (side, u) => (CROPS[side].x + u * CROPS[side].w) / SOURCE.w;   // u im Ausschnitt -> Anteil der Gemäldebreite
const dirOf = (az, e) => new THREE.Vector3(Math.sin(az) * Math.cos(e), Math.sin(e), -Math.cos(az) * Math.cos(e));
// Weltpunkt auf dem Sehstrahl vom Bezugspunkt durch Bildpunkt (u, v), in Horizontalentfernung D
export const atUv = (side, u, v, D) => dirOf(azOf(side, u), 0).multiplyScalar(D).setY(Math.tan(elOf(v)) * D).add(REF);
// Umkehrung, gleiche Formel wie proj() im Shader
export function uvOf(side, p) {
  const d = p.clone().sub(REF);
  return {u: uOfAz(side, Math.atan2(d.x, -d.z)), v: HORIZON_V + Math.atan2(d.y, Math.hypot(d.x, d.z)) / FOVV};
}
// Texturspalte t = k0 + u·k1 für die Gemäldespalten cols[0] … cols[1] (Spaltenmitten auf Texelmitten)
const colK = (side, [a, b]) => [(CROPS[side].x / SOURCE.w * PAINT_W - a) / (b - a), CROPS[side].w / SOURCE.w * PAINT_W / (b - a)];
export const plateK = side => colK(side, TEX_COLS[side]);
export const nearK = side => colK(side, NEAR_COLS[side]);
// Bildpunkt (u, v) eines Stücks der nahen Ebenen an seinem Platz jenseits des Gemäldes: Gemäldepixel (x, y) des Stücks, mit seiner
// Mitte unten auf die Spalte place.x gesetzt und um den unteren Bildrand mit place.mass vergrößert
export function slabUv(side, piece, place, x, y) {
  const X = place.x + (x - piece.mitte) * place.mass, up = (PAINT_H - y) * place.mass;
  return {u: (X / PAINT_W * SOURCE.w - CROPS[side].x) / CROPS[side].w, v: up / PAINT_H};
}
// Jede Hälfte deckt ihren Halbraum: links az −π … 0, rechts 0 … π
export const U_HALF = {links: [uOfAz('links', -Math.PI), uOfAz('links', 0)], rechts: [uOfAz('rechts', 0), uOfAz('rechts', Math.PI)]};

// Uferentfernung (m) je Gemäldespalte f, für beide Fenster dieselbe Landschaft: links der nahe Hang, der Taleinschnitt (f ≈ 0,43–0,46)
// am weitesten, rechts dahinter die Berggruppe (Fuß f ≈ 0,6), das Dorf am fernen Ufer (f ≈ 0,72–0,78), am rechten Rand der Hang,
// der wieder näher ans Wasser kommt. Werte jenseits des Gemäldes (f < 0, f > 1) für die fortgesetzten Formen.
const SHORE = {f: [-0.5, -0.05, 0.15, 0.285, 0.397, 0.429, 0.456, 0.487, 0.6, 0.7, 0.75, 0.85, 1.0, 1.5],
  d: [1300, 1400, 1600, 2300, 4200, 7000, 7000, 3800, 2200, 2600, 2800, 2200, 1500, 1200]};
const SLOPE_C = 0.8;                         // Hang steigt mit ≈ 51° an (cot = 0,8): je höher, desto weiter hinten
const FAR_MAX = 18000, SKY_R = 20000;
// Uniforms des gemeinsamen Bausteins. Im Raum die Objekte der Kuppel (landscape.uniforms), sonst eigene: Mittag, klar.
const LOOK_KEYS = ['uDay', 'uWarm', 'uTime', 'uDawn', 'uDusk', 'uSunAz', 'uSunH', 'uLamps', 'uCloud', 'uRain', 'uSnow', 'uFog', 'uWind', 'uAnimate', 'uShore', 'uWaves'];
const OWN = {uDay: 1, uWind: 1, uAnimate: 1, uWaves: WEATHER_LEVELS.klar.waves};
export const lookUniforms = from => Object.fromEntries(LOOK_KEYS.map(k => [k, from ? from[k]
  : {value: k === 'uShore' ? shoreUniforms().map(a => new THREE.Vector3(...a)) : OWN[k] ?? 0}]));
export const shoreDist = f => {
  const {f: fs, d} = SHORE; if (f <= fs[0]) return d[0];
  for (let i = 1; i < fs.length; i++) if (f <= fs[i]) return d[i - 1] + (d[i] - d[i - 1]) * (f - fs[i - 1]) / (fs[i] - fs[i - 1]);
  return d[d.length - 1];
};
// Horizontalentfernung eines Hangpunkts unter dem Höhenwinkel e: Fuß am Ufer (Wasserhöhe), dann Hang mit SLOPE_C nach hinten
export const reliefDist = (f, e) => Math.min(FAR_MAX, (shoreDist(f) + SLOPE_C * EYE_ABOVE_WATER) / Math.max(0.05, 1 - SLOPE_C * Math.tan(e)));
const E_TOP = elOf(1.15);
// Reliefpunkt in Bildspalte u, b = 0 Fuß (Wasserlinie) … 1 oben
export function reliefPoint(side, u, b) {
  const f = fOf(side, u), eb = Math.atan(-EYE_ABOVE_WATER / shoreDist(f)), e = eb + (E_TOP - eb) * b, r = reliefDist(f, e);
  return dirOf(azOf(side, u), 0).multiplyScalar(r).setY(Math.tan(e) * r).add(REF);
}

// Papierboot: Wasserlinie v 0,405 bei u 0,731 (f 0,72) -> Entfernung, in der dieser Sehstrahl die Seefläche trifft
const BOAT = {u: 0.731, v: 0.405, w: 6, h: 5};
const BOAT_DIST = EYE_ABOVE_WATER / Math.tan(-elOf(BOAT.v));

const vertexShader = /* glsl */`
varying vec3 vWorld;
${DEPTH_GLSL}
#if LAYER == 5
varying vec2 vUv;
#endif
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
#if LAYER == 5
  vUv = uv;
#endif
  gl_Position = project(w);
}`;

export const fragmentShader = /* glsl */`
precision highp float;
varying vec3 vWorld;
uniform sampler2D uPlate, uNear;
uniform vec3 uRef;
uniform vec2 uTexK, uNearK, uRange;
uniform float uFovV, uHorizon, uAzC, uNearTop, uNearB;
${AUSSICHT_GLSL}
#if LAYER == 5
varying vec2 vUv;
#endif
// Projektion wie der Kuppel-Shader (cropUv), aber vom festen Bezugspunkt aus statt von der Kamera
vec2 proj(vec3 p){ vec3 d = p - uRef; return vec2(0.5 + (atan(d.x, -d.z) - uAzC) / uFovH, uHorizon + atan(d.y, length(d.xz)) / uFovV); }
// Ausschnitt -> Platte (ganzer Halbraum) bzw. Nahes (Bildbereich, untere uNearTop)
vec2 tc(vec2 raw){ return vec2(uTexK.x + raw.x * uTexK.y, raw.y); }
vec2 nc(vec2 raw){ return vec2(uNearK.x + raw.x * uNearK.y, (raw.y + uNearB) / (uNearTop + uNearB)); }
void main(){
  vec2 raw = proj(vWorld);
  vec3 col;
  float skyM = 0.0;   // 1 = Himmel (gerechneter Himmel morgens, abends, nachts; Wolken, Wolkendecke)
#if LAYER == 0   // Himmel
  col = texture2D(uPlate, tc(raw)).rgb;
  skyM = 1.0;
#elif LAYER == 1 // Hang und Berge: Himmel (Alpha 0 der Platte) freilassen, dort liegt die Himmelsschale dahinter. Kante weich wie die
  // Himmelsmaske der Kuppel: Alpha aus Mip-Stufe 1, zum Himmel hin mit dessen Aussehen, sonst stünde morgens und nachts eine Treppe
  float a = textureLod(uPlate, tc(raw), 1.0).a;
  if(a < 0.02) discard;
  col = texture2D(uPlate, tc(raw)).rgb;
  skyM = 1.0 - smoothstep(0.02, 0.98, a);
#elif LAYER == 2 // See
  vec2 d = vWorld.xz - uRef.xz;
  float r = length(d), a = ${EYE_ABOVE_WATER.toFixed(1)} / r;    // a ≈ Winkel unter dem Horizont vom Bezugspunkt
  vec2 q = vec2(atan(d.x, -d.y) - uAzC, log(r));                // Bänder auf Kreisen um den Bezugspunkt
  float strong = min(1.0, uWaves * 2.0);
  // Spiegelung von Hang und Bergen nahe dem fernen Ufer: Zeilen schwingen seitlich, höchstens ±0,002 rad (≈ 1,5 px)
  raw.x += (noise(vec2(a * 150.0, uTime * 0.9 + q.x * 3.0)) - 0.5) * 0.004 * smoothstep(0.03, 0.006, a) * strong / uFovH;
  col = texture2D(uPlate, tc(raw)).rgb;
  float lum = dot(col, vec3(0.299, 0.587, 0.114)), dim = mix(0.3, 1.0, uDay);
  vec3 light = vec3(0.84, 0.95, 0.98);                          // blasses Cyan-Weiß wie die gemalten Lichter im See
  col = bandsLook(col, q, light, lum, dim);
  col += glitter(atan(vWorld.x - cameraPosition.x, cameraPosition.z - vWorld.z), (vWorld.y - cameraPosition.y) / length(vWorld.xz - cameraPosition.xz))
       * smoothstep(0.5, 0.75, lum) * vec3(1.0, 0.97, 0.88) * 1.1;   // nur in der hellen Lichtbahn
#else            // nahe Ebenen: LAYER 3 vom Bezugspunkt projiziert (Bänder), LAYER 5 mit eigenen uv (Stücke, Boot); Alpha = Ebene
  #if LAYER == 3
  vec4 n = texture2D(uNear, nc(raw));
  #else
  vec4 n = texture2D(uNear, vUv);
  #endif
  if(n.a < uRange.x || n.a >= uRange.y) discard;
  col = n.rgb;
#endif
#if LAYER == 1 || LAYER == 2   // Uferlichter am gemalten Platz, also auf Relief und See (Licht und Streifen darunter)
  vec3 lamps = shore(proj(vWorld), uAzC > 0.0 ? 1.0 : 0.0, uFovV);
#else
  vec3 lamps = vec3(0.0);
#endif
  gl_FragColor = vec4(worldLook(col, vWorld, skyM, lamps), 1.0);
}`;

function gridMesh(nu, nv, at) {   // at(i/nu, j/nv) -> Vector3
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}

// Stücke der nahen Ebenen jenseits des Gemäldes (nah.json): je Platz ein Streifen, dessen linke und rechte Kante den dunklen
// Schnittwegen folgen; uv zeigt ins Nahe, Alpha der Ebene macht die Oberkante.
function slabGeometry(side, data, k) {
  const [c0, c1] = NEAR_COLS[side], P = [], UV = [], I = [];
  for (const place of data.plaetze) {
    if (place.ebene !== k) continue;
    const piece = data.stuecke[place.stueck], R = RADII[k - 1] + place.dr, s = P.length / 3;
    piece.y.forEach((y, i) => {
      for (const x of piece.x[i]) {
        const {u, v} = slabUv(side, piece, place, x, y), p = atUv(side, u, v, R);
        P.push(p.x, p.y, p.z); UV.push((x - c0) / (c1 - c0), nearV(side, (PAINT_H - y) / PAINT_H));
      }
      if (i) { const a = s + 2 * (i - 1); I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  return g;
}

// Eine Hälfte der Kulisse (THREE.Group, Teile 'himmel', 'relief', 'see', 'nah'). ready löst nach dem Laden der Bilder auf.
// look: Uniforms des Bausteins (lookUniforms); ohne sie läuft eine eigene Uhr.
export function createSeewelt({season = 'winter', side, base = '/', look}) {
  const ownClock = !look; look ??= lookUniforms();
  const sign = side === 'links' ? -1 : 1;
  const group = new THREE.Group(); group.name = `kulisse_${side}`;
  const files = kulisseFiles(season, side, base), loader = new THREE.TextureLoader(), loads = [];
  const tex = (url, mips) => {
    let ok, fail; loads.push(new Promise((a, b) => { ok = a; fail = b; }));
    const t = loader.load(url, ok, undefined, fail); t.colorSpace = THREE.NoColorSpace;
    // Bildspeicher: nur die Platte mit Mip-Stufen (Ferne, schräg gesehen); das Nahe wird kaum verkleinert gesehen
    if (mips) t.anisotropy = 8; else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    return t;
  };
  const uniforms = {uPlate: {value: tex(files.platte, true)}, uNear: {value: tex(files.nah, false)},
    uRef: {value: REF}, uTexK: {value: new THREE.Vector2(...plateK(side))}, uNearK: {value: new THREE.Vector2(...nearK(side))},
    uFovH: {value: FOV_H}, uFovV: {value: FOVV}, uHorizon: {value: HORIZON_V}, uAzC: {value: CROPS[side].azC},
    uNearTop: {value: NEAR_TOP[side]}, uNearB: {value: NEAR_B}, uRange: {value: new THREE.Vector2(0, 2)}, uDepthAB, ...look};
  const mat = (layer, range) => new THREE.ShaderMaterial({vertexShader, fragmentShader, defines: {LAYER: layer, ...SET_DEFINES}, side: THREE.DoubleSide, toneMapped: false,
    uniforms: range ? {...uniforms, uRange: {value: new THREE.Vector2(...range)}} : uniforms});
  const mesh = (name, geo, material, parent = group) => { const m = new THREE.Mesh(geo, material); m.name = name; m.frustumCulled = false; parent.add(m); return m; };
  const [u0, u1] = U_HALF[side];

  // Himmel: Halbkugel um den Bezugspunkt auf der eigenen Seite (Kugel phi 0…π liegt bei z ≥ 0, gedreht nach x < 0 bzw. x > 0)
  const sky = mesh('himmel', new THREE.SphereGeometry(SKY_R, 32, 16, 0, Math.PI), mat(0));
  sky.position.copy(REF); sky.rotation.y = sign * Math.PI / 2;
  // Hang/Berge: Raster über die Bildspalten, unten genau auf Wasserhöhe am Ufer, nach oben als Relief zurückweichend
  mesh('relief', gridMesh(128, 40, (a, b) => reliefPoint(side, u0 + (u1 - u0) * a, b)), mat(1));
  // See: Ebene auf Wasserhöhe, von der Hauswand bis weit hinter die Ufer (die Berge verdecken den Rest)
  const lake = mesh('see', new THREE.PlaneGeometry(FAR_MAX, 2 * FAR_MAX, 1, 1).rotateX(-Math.PI / 2), mat(2));
  lake.position.set(REF.x + sign * (2.2 + FAR_MAX / 2), WATER_Y, REF.z);
  // Nahes: drei Zylinderbänder um den Bezugspunkt (θ = π − az), vom Wasser bis über die Oberkante des Nahen
  const nah = new THREE.Group(); nah.name = 'nah'; group.add(nah);
  const azA = side === 'links' ? -Math.PI : 0;
  RADII.forEach((R, i) => {
    const top = REF.y + Math.tan(elOf(NEAR_TOP[side])) * R;
    const band = mesh(`ebene_${i + 1}`, new THREE.CylinderGeometry(R, R, top - WATER_Y, 128, 1, true, -azA, Math.PI), mat(3, RANGE_A(i + 1)), nah);
    band.position.set(REF.x, (top + WATER_Y) / 2, REF.z);
  });
  // Stücke jenseits des Gemäldes (Daten kommen mit), Boot und Birke
  const stuecke = fetch(files.stuecke).then(r => { if (!r.ok) throw new Error(`${files.stuecke}: ${r.status}`); return r.json(); }).then(data => {
    [1, 2, 3].forEach(k => mesh(`stuecke_${k}`, slabGeometry(side, data, k), mat(5, RANGE_A(k)), nah));
  });
  loads.push(stuecke);
  const animate = [];
  if (side === 'rechts') {
    // Boot: kleine Tafel quer zum Sehstrahl auf der Seefläche; uv vom Bezugspunkt aus (Ruhelage), damit es beim Schaukeln mitgeht
    const az = azOf(side, BOAT.u), c = dirOf(az, 0).multiplyScalar(BOAT_DIST).add(REF).setY(WATER_Y + BOAT.h / 2 - 1);
    const g = new THREE.PlaneGeometry(BOAT.w, BOAT.h), boat = mesh('boot', g, mat(5, RANGE_A('boot')), nah);
    boat.position.copy(c); boat.lookAt(REF.x, c.y, REF.z); boat.updateMatrixWorld();
    const [n0, n1] = nearK(side), p = g.attributes.position, uv = g.attributes.uv, w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const q = uvOf(side, w.fromBufferAttribute(p, i).applyMatrix4(boat.matrixWorld));
      uv.setXY(i, n0 + q.u * n1, nearV(side, q.v));
    }
    const rest = boat.quaternion.clone(), y0 = boat.position.y, e = new THREE.Euler(), qq = new THREE.Quaternion();
    animate.push(t => {   // leichtes Schaukeln mit den Wellen (um die Wasserlinie)
      e.set(0.035 * Math.sin(t * 1.3), 0, 0.05 * Math.sin(t * 0.9 + 1.1)); boat.quaternion.copy(rest).multiply(qq.setFromEuler(e));
      boat.position.y = y0 + 0.04 * Math.sin(t * 1.7);
    });
  } else {
    const birke = createBirke({season, base, proj: {uFovH: uniforms.uFovH, uFovV: uniforms.uFovV, uHorizon: uniforms.uHorizon, uAzC: uniforms.uAzC}, look});
    nah.add(birke.group); loads.push(birke.ready);
  }
  // Wasser, Boot und Birke bewegen sich mit der Uhr der Kuppel (bei reduzierter Bewegung steht sie)
  const started = performance.now(), reduce = matchMedia('(prefers-reduced-motion: reduce)');
  lake.onBeforeRender = () => {
    if (ownClock && !reduce.matches) look.uTime.value = (performance.now() - started) / 1000;
    animate.forEach(f => f(look.uTime.value));
  };
  return {group, uniforms, ready: Promise.all(loads)};
}

// Im Raum: beide Hälften laden und übersetzen, dann ohne Sprung gegen die Kuppel tauschen (vom Startplatz aus deckungsgleich).
// show(on) schaltet zum Vergleich im selben Tab zwischen Kulisse und Kuppel. look = landscape.uniforms (Tageszeit, Wetter, Uhr).
// compileAsync lehnt bei einem Shader-Fehler nicht ab: selbst nachsehen, sonst bliebe die Kuppel aus und die Fenster leer.
export function failedShader(group, renderer) {
  let failed = false;
  group.traverse(o => { if (o.material && renderer.properties.get(o.material)?.currentProgram?.diagnostics?.runnable === false) failed = true; });
  return failed;
}
export const hasFlakes = season => season === 'winter';
export async function attachToRoom({scene, camera, renderer, season, base, look}) {
  const halves = SIDES.map(side => createSeewelt({season, side, base, look: lookUniforms(look)}));
  await Promise.all(halves.map(h => h.ready));
  const group = new THREE.Group(); group.name = 'kulisse';
  halves.forEach(h => group.add(h.group));
  if (hasFlakes(season)) group.add(createSchnee({look: lookUniforms(look), waterY: WATER_Y}));   // ein Flockenfeld für beide Fenster
  await renderer.compileAsync(group, camera, scene);
  if (failedShader(group, renderer)) throw new Error('Kulisse: Shader nicht lauffähig, gemalte Aussicht bleibt');
  uDepthAB.value.copy(depthFor(camera.near, SET_FAR));
  const dome = scene.getObjectByName('landscape_dome');
  const show = on => { group.visible = on; if (dome) dome.visible = !on; };
  scene.add(group); show(true);
  return {group, halves, show};
}
