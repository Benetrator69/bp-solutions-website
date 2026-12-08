import * as THREE from 'three';
import {NOISE_GLSL} from './landscape-noise.js';
import {achenseeFragmentShader} from './landscape-achensee.js';
import {WEATHER_LEVELS, blendLevels} from './weather.js';
import {ausblickMode, ausblickState, advanceTime} from './ausblick.js';
import {photoFragmentShader} from './landscape-photo.js';
import {CROPS, FOV_H, HORIZON_V, fovV, photoFiles, parallaxShift, PARALLAX_REF, shoreUniforms, effectsFor} from './aussicht-photo.js';

// Ausblick aus den Fenstern: gemalter Himmel, links Bergsee, rechts Alpenpanorama.
// Standard (Teil A): Foto auf der Kuppel (landscape-photo.js); ?ausblick=shader gerechnet, ?ausblick=alt alt.
// Alles entsteht im Shader auf einer Kugel um die Kamera, damit die Ferne ohne Kanten und ohne Texturdateien auskommt.
const vertexShader = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const fragmentShader = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform float uDay, uWarm, uTime;
const float PI = 3.14159265;
const float SUN_AZ = 1.30;   // Blickrichtung zur Seemitte, vom Raum aus durchs linke Fenster

${NOISE_GLSL}
// Tageszeit-Färbung für alles, was Licht braucht
vec3 timeTint(vec3 c){
  c *= mix(vec3(0.17, 0.22, 0.46), vec3(1.0), uDay);
  return c;
}
vec3 skyBase(float az, float h){
  float t = clamp(h / 0.7, 0.0, 1.0);
  vec3 day = mix(vec3(0.56, 0.80, 0.84), vec3(0.13, 0.42, 0.67), pow(t, 0.55));
  vec3 night = mix(vec3(0.16, 0.24, 0.44), vec3(0.025, 0.04, 0.13), pow(t, 0.45));
  float c = az + SUN_AZ;
  float nearSun = exp(-c * c * 0.9);
  vec3 dusk = mix(vec3(1.0, 0.56, 0.22), vec3(0.93, 0.24, 0.42), smoothstep(0.0, 0.13, h));
  dusk = mix(dusk, vec3(0.42, 0.13, 0.46), smoothstep(0.10, 0.36, h));
  dusk = mix(dusk, vec3(0.09, 0.07, 0.27), smoothstep(0.30, 0.80, h));
  vec3 far = mix(vec3(0.97, 0.66, 0.56), vec3(0.55, 0.40, 0.68), smoothstep(0.0, 0.22, h));
  far = mix(far, vec3(0.16, 0.20, 0.46), smoothstep(0.18, 0.7, h));
  dusk = mix(far, dusk, nearSun);
  return mix(mix(night, day, uDay), dusk, uWarm * 0.92);
}
vec3 sky(float az, float h){
  vec3 col = skyBase(az, h);
  float c = az + SUN_AZ;
  float night = (1.0 - uDay) * (1.0 - uWarm);
  // Sterne
  vec2 g = vec2(az, h) * 95.0; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float star = step(0.93, hash(id)) * smoothstep(0.16, 0.0, length(f + (vec2(hash(id + 3.1), hash(id + 9.7)) - 0.5) * 0.6));
  col += star * night * (0.65 + 0.35 * sin(uTime * 1.5 + hash(id) * 40.0)) * (0.5 + hash(id + 5.0)) * vec3(0.95, 0.97, 1.0) * 1.3;
  // Mond über den Alpen
  vec2 md = vec2((c - 0.20) * 0.9, h - 0.17);
  col += night * (smoothstep(0.021, 0.017, length(md)) * vec3(1.0, 0.97, 0.88) + exp(-dot(md, md) * 160.0) * vec3(0.26, 0.32, 0.48) + exp(-dot(md, md) * 12.0) * vec3(0.05, 0.07, 0.12));
  // Sonne knapp über dem Seehorizont
  vec2 sd = vec2(c * 0.9, h - 0.035);
  col += uWarm * (exp(-dot(sd, sd) * 55.0) * vec3(1.0, 0.72, 0.30) + exp(-dot(sd, sd) * 900.0) * vec3(1.0, 0.95, 0.75));
  // Quellwolken am Tag
  vec2 p = vec2(az * 3.4 + uTime * 0.004, h * 11.0);
  float d = fbm(p) + 0.18 * fbm(p * 4.0);
  float band = smoothstep(0.05, 0.13, h) * smoothstep(0.75, 0.45, h);
  float cu = smoothstep(0.66, 0.73, d) * band;
  float top = fbm(p + vec2(0.05, 0.22)) + 0.18 * fbm(p * 4.0 + vec2(0.2, 0.9));
  float shade = smoothstep(-0.03, 0.09, d - top);
  vec3 cuLit = mix(vec3(1.0, 0.97, 0.90), vec3(1.0, 0.80, 0.62), uWarm);
  vec3 cuDark = mix(vec3(0.72, 0.68, 0.76), vec3(0.62, 0.30, 0.46), uWarm);
  vec3 cuCol = timeTint(mix(cuLit, cuDark, shade)) + night * 0.03;
  col = mix(col, cuCol, cu * (0.25 + 0.75 * uDay) * (1.0 - 0.55 * uWarm));
  // Schleierwolken, von unten angestrahlt
  vec2 q = vec2(az * 1.3 + uTime * 0.003, h * 10.0 + az * 0.6);
  float st = smoothstep(0.50, 0.78, fbm(q) + 0.12 * fbm(q * 5.0)) * smoothstep(0.03, 0.12, h);
  vec3 under = mix(vec3(1.0, 0.36, 0.26), vec3(0.95, 0.20, 0.38), smoothstep(0.05, 0.3, h));
  vec3 stCol = mix(under, vec3(0.16, 0.08, 0.26), smoothstep(0.16, 0.55, h) * 0.85 + 0.15 * (1.0 - exp(-c * c * 0.5)));
  col = mix(col, stCol, st * uWarm * 0.85);
  col = mix(col, vec3(0.03, 0.035, 0.09), st * night * 0.6);
  return col;
}
// Licht- und Schattenflanken: Grate laufen vom Kamm schräg nach unten, links davon Sonne, rechts Schatten.
float faces(float a, float depth, float f, float seed){
  float x = a + depth * (fbm(vec2(a * 3.0 + seed, depth * 5.0)) - 0.42) * 1.5;
  float d = 0.012;
  float r1 = ridge(vec2((x + d) * f + seed, 2.0)) - ridge(vec2((x - d) * f + seed, 2.0));
  float r2 = ridge(vec2((x + d) * f * 3.4 + seed, 5.0 + depth * 6.0)) - ridge(vec2((x - d) * f * 3.4 + seed, 5.0 + depth * 6.0));
  return smoothstep(-0.006, 0.006, r1 + 0.45 * r2 * smoothstep(0.0, 0.05, depth));
}
vec3 forestTint(vec3 c){
  c = timeTint(c);
  return mix(c, c * vec3(0.50, 0.30, 0.62), uWarm * 0.75);
}
// Alles oberhalb des Horizonts (rechts auch darunter: Talhang)
vec3 above(float az, float h){
  vec3 col = sky(az, h);
  vec3 haze = skyBase(az, 0.015);
  float e = 0.0022;
  if(sin(az) > 0.0){
    float a = az;
    vec3 sunTone = mix(vec3(1.0), vec3(1.0, 0.62, 0.42), uWarm);
    // ferne, blasse Schneekette
    float H0 = 0.035 + 0.11 * ridge(vec2(a * 2.6 + 3.0, 0.5));
    float s0 = faces(a, max(H0 - h, 0.0), 2.6, 3.0);
    vec3 c0 = mix(timeTint(mix(vec3(0.60, 0.76, 0.88), vec3(0.97, 0.98, 1.0) * sunTone, s0)), haze, 0.50);
    col = mix(col, c0, smoothstep(H0 + e, H0 - e, h));
    // Hauptmassiv mit Fels, Schnee und Streiflicht
    float H1 = 0.035 + 0.36 * ridge(vec2(a * 1.9 + 11.0, 2.0)) * (0.80 + 0.20 * sin(a * 2.1 + 0.6));
    float dp = max(H1 - h, 0.0);
    float lit = faces(a, dp, 1.9, 11.0);
    vec2 p = vec2(a * 9.0 + dp * 6.0, h * 22.0);
    float grain = fbm(p * 3.0);
    vec3 rock = mix(vec3(0.19, 0.35, 0.52), mix(vec3(0.78, 0.69, 0.60), vec3(1.0, 0.60, 0.38), uWarm), lit);
    rock *= 0.88 + 0.24 * grain;
    rock *= 0.93 + 0.07 * step(0.5, fract((h * 1.0 + a * 0.35 + grain * 0.02) * 190.0));   // feine Schraffur
    vec3 snow = mix(vec3(0.58, 0.71, 0.88), mix(vec3(1.0, 0.99, 0.97), vec3(1.0, 0.82, 0.70), uWarm), lit);
    float sn = smoothstep(0.070, 0.105, h + (fbm(p * 1.3) - 0.5) * 0.10 + (lit - 0.5) * -0.02);
    vec3 c1 = timeTint(mix(rock, snow, sn));
    c1 += (1.0 - uDay) * (1.0 - uWarm) * sn * (0.25 + lit) * vec3(0.16, 0.20, 0.32);
    c1 = mix(c1, haze, 0.08 + 0.42 * (1.0 - smoothstep(0.0, 0.15, h)));
    col = mix(col, c1, smoothstep(H1 + e, H1 - e, h));
    // bewaldeter Mittelrücken
    float H2 = -0.005 + 0.075 * fbm(vec2(a * 3.1 + 7.0, 4.0)) + 0.007 * pines(a * 230.0, 3.0);
    float t2 = fbm(vec2(a * 60.0, h * 110.0));
    vec3 c2 = forestTint(mix(vec3(0.10, 0.27, 0.30), vec3(0.24, 0.44, 0.36), t2 * smoothstep(H2 - 0.05, H2, h)));
    c2 = mix(c2, haze, 0.30 + 0.25 * (1.0 - smoothstep(-0.02, 0.08, h)));
    col = mix(col, c2, smoothstep(H2 + e, H2 - e, h));
    // Talnebel
    float mist = smoothstep(0.05, -0.03, h) * smoothstep(-0.14, -0.04, h) * (0.25 + 0.6 * fbm(vec2(a * 5.0 + uTime * 0.006, h * 26.0)));
    col = mix(col, mix(haze, vec3(1.0), 0.25 * uDay), mist * 0.75);
    // naher Hang mit Fichten und Almwiesen
    float H3 = -0.125 + 0.07 * fbm(vec2(a * 2.2 + 1.0, 9.0)) + 0.045 * pines(a * 64.0, 5.0) + 0.006 * noise(vec2(a * 900.0, h * 300.0));
    float t3 = fbm(vec2(a * 34.0, h * 46.0));
    vec3 wood = mix(vec3(0.05, 0.15, 0.13), vec3(0.11, 0.27, 0.18), t3);
    float meadow = smoothstep(0.46, 0.58, fbm(vec2(a * 5.0 + 4.0, h * 9.0))) * smoothstep(-0.13, -0.22, h);
    vec3 c3 = forestTint(mix(wood, vec3(0.42, 0.58, 0.26) * (0.8 + 0.4 * t3), meadow));
    col = mix(col, c3, smoothstep(H3 + e, H3 - e, h));
  } else {
    float a = az;
    float c = az + SUN_AZ;
    // ferner Gipfel in der Seemitte
    float H0 = 0.022 + 0.085 * exp(-pow((c - 0.03) / 0.15, 2.0)) + 0.04 * ridge(vec2(a * 4.0, 1.0));
    float s0 = fbm(vec2(a * 18.0 + h * 12.0, h * 40.0));
    float l0 = faces(a, max(H0 - h, 0.0), 4.0, 1.0);
    float sn0 = smoothstep(0.070, 0.095, h + (s0 - 0.5) * 0.05);
    vec3 c0 = mix(vec3(0.30, 0.44, 0.60), vec3(0.66, 0.68, 0.66), l0);
    c0 = mix(c0, mix(vec3(0.66, 0.78, 0.92), vec3(1.0), l0), sn0);
    c0 = mix(timeTint(c0), haze, 0.38);
    c0 = mix(c0, mix(vec3(0.36, 0.20, 0.44), haze, 0.25), uWarm * 0.8);
    col = mix(col, c0, smoothstep(H0 + e, H0 - e, h));
    // bewaldete Flanken links und rechts
    float H1 = 0.016 + 0.20 * smoothstep(0.06, 0.62, abs(c + 0.05)) * (0.72 + 0.6 * fbm(vec2(a * 3.0, 7.0))) + 0.012 * pines(a * 170.0, 2.0);
    float t1 = fbm(vec2(a * 70.0, h * 120.0));
    float l1 = faces(a, max(H1 - h, 0.0), 3.0, 7.0);
    vec3 c1 = mix(vec3(0.07, 0.24, 0.27), vec3(0.16, 0.36, 0.30), t1);
    c1 = forestTint(mix(c1, mix(vec3(0.36, 0.56, 0.30), vec3(0.50, 0.62, 0.34), t1), l1 * 0.75));
    c1 = mix(c1, haze, 0.20 + 0.40 * (1.0 - smoothstep(0.0, 0.09, h)));
    col = mix(col, c1, smoothstep(H1 + e, H1 - e, h));
    // Nebelbank, die am Hang hängt
    float fog = smoothstep(0.50, 0.72, fbm(vec2(a * 4.0 + uTime * 0.005, h * 22.0 + 3.0))) * smoothstep(0.11, 0.04, h) * smoothstep(0.0, 0.015, h);
    col = mix(col, mix(haze, vec3(0.92, 0.86, 0.95), 0.35) * (0.35 + 0.65 * max(uDay, uWarm)), fog * 0.7);
    // nahe Ufer mit einzelnen Fichten
    float H2 = 0.004 + 0.22 * smoothstep(0.34, 0.95, abs(c - 0.06)) * (0.8 + 0.4 * fbm(vec2(a * 2.4, 12.0))) + 0.034 * pines(a * 58.0, 8.0) * smoothstep(0.22, 0.40, abs(c - 0.06)) + 0.005 * noise(vec2(a * 800.0, h * 260.0));
    float t2 = fbm(vec2(a * 30.0, h * 44.0));
    vec3 c2 = forestTint(mix(vec3(0.04, 0.14, 0.12), vec3(0.13, 0.31, 0.17), t2 * (0.6 + 0.8 * smoothstep(H2 - 0.05, H2, h))));
    c2 += uWarm * smoothstep(H2 - 0.045, H2, h) * exp(-c * c * 1.6) * vec3(0.75, 0.30, 0.06) * t2;
    col = mix(col, c2, smoothstep(H2 + e, H2 - e, h));
    // Dunst über der Wasserlinie
    col = mix(col, mix(haze, vec3(1.0, 0.72, 0.80), 0.3 * uWarm), smoothstep(0.035, 0.0, h) * 0.55);
  }
  return col;
}
void main(){
  vec3 dir = normalize(vDir);
  float az = atan(dir.x, -dir.z);
  float h = dir.y / max(length(dir.xz), 0.0001);
  bool wet = sin(az) <= 0.0 && h < 0.0;
  // Wasser: dieselbe Landschaft gespiegelt abfragen, damit der Shader sie nur einmal enthält
  float d = max(-h, 0.0);
  float dist = 1.0 / (d + 0.025);
  float r = wet ? fbm(vec2(az * dist * 2.2, dist * 7.0) + vec2(uTime * 0.04, uTime * 0.11)) : 0.5;
  float qa = wet ? az + (r - 0.5) * 0.025 : az;
  float qh = wet ? max(d * (1.0 + (r - 0.5) * 0.5) + (r - 0.5) * 0.010, 0.0) : h;
  vec3 col = above(qa, qh);
  if(wet){
    vec3 deep = mix(vec3(0.03, 0.06, 0.16), vec3(0.02, 0.36, 0.44), uDay);
    deep = mix(deep, vec3(0.13, 0.06, 0.24), uWarm * 0.8);
    float k = smoothstep(0.0, 0.55, d);
    col = mix(col * 0.88, deep, 0.10 + 0.52 * k);
    float dayOnly = (1.0 - uWarm) * uDay, nightOnly = (1.0 - uDay) * (1.0 - uWarm);
    col = mix(col, col * vec3(0.80, 1.06, 1.08) + vec3(0.0, 0.03, 0.04), dayOnly * 0.8);
    float streak = smoothstep(0.50, 0.70, noise(vec2(az * 3.0, dist * 0.9 + uTime * 0.02)));
    col += dayOnly * streak * vec3(0.10, 0.13, 0.13) * smoothstep(0.02, 0.2, d);
    float c = az + SUN_AZ;
    col += uWarm * exp(-c * c * 16.0) * smoothstep(0.50, 0.72, r) * vec3(1.0, 0.62, 0.30) * 0.55 * (1.0 - k);
    col += dayOnly * smoothstep(0.62, 0.78, r) * 0.22 * (1.0 - 0.6 * k);
    float mc = c - 0.20;
    col += nightOnly * exp(-mc * mc * 30.0) * smoothstep(0.46, 0.66, r) * vec3(0.55, 0.62, 0.78) * 0.7 * (1.0 - 0.5 * k);
  }
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012;   // feines Korn gegen Farbstufen
  gl_FragColor = vec4(col, 1.0);
}`;

// opts: season, kind, wind (weather.js), small (kleines/schwaches Gerät: 1024er Bilder, halbe Parallaxe), kulisse (seewelt/regel.js:
// die 3D-Kulisse löst die Kuppel bald ab, also keine 2048er nachladen), base (BASE_URL),
// onExpected(n)/onLoaded() für den Ladebalken. ready löst nach dem Laden auf ('foto', bei Fehler 'achensee', sonst der Modus).
export function createLandscape(scene, model, camera, {season = 'sommer', kind = 'klar', wind = 1, small = false, kulisse = false, base = '/', onExpected = () => {}, onLoaded = () => {}} = {}) {
  model.traverse(o => { if (/^(alps|lake|pine|shore|valley|star|peninsula)/.test(o.name)) o.visible = false; });
  const mode = ausblickMode();
  const uniforms = { uDay: { value: 1 }, uWarm: { value: 0 }, uTime: { value: 0 },
    uDawn: { value: 0 }, uDusk: { value: 0 }, uSunAz: { value: 0 }, uSunH: { value: 0 }, uLamps: { value: 0 }, uCloud: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uFog: { value: 0 },
    uWaves: { value: 0 }, uWind: { value: wind }, uAnimate: { value: 1 },
    uPhotoL: { value: null }, uPhotoR: { value: null }, uDepthL: { value: null }, uDepthR: { value: null },
    uShiftL: { value: new THREE.Vector2() }, uShiftR: { value: new THREE.Vector2() },
    uFovH: { value: FOV_H }, uFovVL: { value: fovV('links') }, uFovVR: { value: fovV('rechts') }, uHorizon: { value: HORIZON_V },
    uAzL: { value: CROPS.links.azC }, uAzR: { value: CROPS.rechts.azC },
    uShore: { value: shoreUniforms().map(([u, v, s]) => new THREE.Vector3(u, v, s)) } };
  const shaderFor = m => (m === 'foto' ? photoFragmentShader : m === 'achensee' ? achenseeFragmentShader : fragmentShader);
  // Glitzern, Regenringe und hinterste Niederschlagsschicht nur auf kräftigen Geräten: auf small gar nicht erst übersetzt (effectsFor)
  const fx = effectsFor({small, reduced: false});
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader: shaderFor(mode), uniforms,
    defines: { WATER_DETAIL: fx.rings || fx.glitter ? 1 : 0, PRECIP_LAYERS: fx.precipLayers },
    side: THREE.BackSide, depthWrite: false, toneMapped: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 32), material);
  // Nach allen undurchsichtigen Teilen (renderOrder 0), mit Tiefentest: verdeckte Pixel rechnen den Shader nicht. Undurchsichtig, damit
  // three.js die Kuppel in der undurchsichtigen Liste lässt und Glas (transparente Liste) wie bisher danach darüber legt.
  dome.frustumCulled = false; dome.renderOrder = 1; dome.name = 'landscape_dome';
  scene.add(dome);
  let active = mode;
  // Wetter: Wechsel (z. B. um Mitternacht) blendet in BLEND_S Sekunden über; nur Foto-Modus zeigt Wetter.
  const BLEND_S = 10;
  let from = WEATHER_LEVELS[kind], to = from, blendStart = -Infinity, levels = from, lastState = null;
  const applyLevels = () => {
    const on = active === 'foto';
    uniforms.uCloud.value = on ? levels.cloud : 0; uniforms.uRain.value = on ? levels.rain : 0;
    uniforms.uSnow.value = on ? levels.snow : 0; uniforms.uFog.value = on ? levels.fog : 0;
    uniforms.uWaves.value = on ? levels.waves : 0;
  };
  const ref = PARALLAX_REF;
  // Fotos als Rohwerte (NoColorSpace): der Kuppel-Shader gibt Farben ohne Umrechnung aus, wie die gerechnete Landschaft.
  // Ladegröße (A2, gemalt: 2048er ≈ 0,2–0,26 MB, 1024er ≈ 0,1 MB je Bild): Zum Start immer die 1024er laden;
  // auf großen Bildschirmen danach die 2048er im Hintergrund nachladen und austauschen. Fehler beim Nachladen: 1024er bleiben.
  const ready = mode !== 'foto' ? Promise.resolve(mode) : (async () => {
    const files = photoFiles(season, true, base), loader = new THREE.TextureLoader();
    onExpected(4);
    const load = async url => { const t = await loader.loadAsync(url); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; };
    const get = async url => { const t = await load(url); onLoaded(); return t; };
    try {
      const [l, r, dl, dr] = await Promise.all([files.links, files.rechts, files.tiefeLinks, files.tiefeRechts].map(get));
      uniforms.uPhotoL.value = l; uniforms.uPhotoR.value = r; uniforms.uDepthL.value = dl; uniforms.uDepthR.value = dr;
      // shortcut: schlägt die Kulisse fehl, bleiben die 1024er; erst nachladen, wenn das häufiger vorkommt
      if (!small && !kulisse) {
        const big = photoFiles(season, false, base);
        Promise.all([load(big.links), load(big.rechts)]).then(([bl, br]) => {
          uniforms.uPhotoL.value = bl; uniforms.uPhotoR.value = br; l.dispose(); r.dispose();
        }).catch(error => { if (import.meta.env?.DEV) console.warn('2048er Ausblick nicht nachgeladen, 1024er bleiben', error); });
      }
      applyLevels();
      return 'foto';
    } catch (error) {
      if (import.meta.env?.DEV) console.warn('Foto-Ausblick nicht geladen, gerechnete Landschaft stattdessen', error);
      material.fragmentShader = achenseeFragmentShader; material.needsUpdate = true; active = 'achensee';
      return 'achensee';
    }
  })();
  const started = performance.now();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let last = started;
  return {
    ready, uniforms, active: () => active,
    setTime(state) {
      const warm = active === 'foto' ? levels.warm : 1;
      uniforms.uDay.value = state.daylight; uniforms.uWarm.value = state.warmth * warm; uniforms.uLamps.value = state.lamps;
      if (mode) { const a = ausblickState(state); uniforms.uDawn.value = a.dawn * warm; uniforms.uDusk.value = a.dusk * warm; uniforms.uSunAz.value = a.sunAz; uniforms.uSunH.value = a.sunH; }
      lastState = state;
    },
    setWeather(next) {
      if (WEATHER_LEVELS[next] === to) return;
      from = levels; to = WEATHER_LEVELS[next]; blendStart = performance.now();
    },
    tick() {
      dome.position.copy(camera.position);
      if (!mode) { uniforms.uTime.value = (performance.now() - started) / 1000; return; }
      // Bewegungsuhr steht bei prefers-reduced-motion still
      const now = performance.now();
      uniforms.uTime.value = advanceTime(uniforms.uTime.value, (now - last) / 1000, reduceMotion.matches); last = now;
      uniforms.uAnimate.value = effectsFor({small, reduced: reduceMotion.matches}).animate ? 1 : 0;
      levels = blendLevels(from, to, (now - blendStart) / 1000 / BLEND_S);
      applyLevels();
      if (lastState && now - blendStart < BLEND_S * 1000 + 100) this.setTime(lastState);   // nur während des Überblendens
      if (active === 'foto') {
        const sl = parallaxShift(camera.position, ref, 'links', {small}), sr = parallaxShift(camera.position, ref, 'rechts', {small});
        uniforms.uShiftL.value.set(sl.du, sl.dv); uniforms.uShiftR.value.set(sr.du, sr.dv);
      }
    },
  };
}
