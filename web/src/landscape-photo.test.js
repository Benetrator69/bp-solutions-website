import test from 'node:test';
import assert from 'node:assert/strict';
import {photoFragmentShader as sh} from './landscape-photo.js';

// C1: Ausserhalb des Ausschnitts (Nahansichten sehen az bis 2,26) wird gespiegelt und mit der Entfernung unschärfer (Entscheidung 03.12.2026).
test('Foto-Shader spiegelt ausserhalb [0, 1] und blendet textureLod-Unschärfe ein, ohne Klemmen am Ausschnitt', () => {
  assert.match(sh, /float mirror01\(float t\)/);
  assert.match(sh, /mod\(t, 2\.0\)/);
  assert.match(sh, /vec2 uv = mirrorUv\(raw\)/);
  assert.match(sh, /vec2 suv = mirrorUv\(/);
  assert.match(sh, /textureLod\(uPhotoR, suv, blur\)/);   // Bias reicht nicht: anisotrope Filterung hebt ihn auf
  assert.doesNotMatch(sh, /kneeUv|float knee/);
  assert.doesNotMatch(sh, /cropUv[^;]*clamp\(/);
});

// C1 Schluss-Review Minor 1+3: Unschärfe folgt auch dem Parallaxe-verschobenen Abruf; LOD_RAMP voll genau, mit Dezimalpunkt.
test('Foto-Shader: Unschärfe nach max(raw, verschoben), LOD_RAMP ungerundet', async () => {
  const {LOD_RAMP} = await import('./aussicht-photo.js');
  assert.match(sh, /vec2 shifted = raw \+ /);   // A2-3: erst verschieben, dann spiegeln (Spiegelachse bleibt am Rand)
  assert.match(sh, /vec2 suv = mirrorUv\(shifted\)/);
  assert.match(sh, /max\(overshoot\(raw\), overshoot\(shifted\)\)/);
  const lit = (sh.match(/smoothstep\(0\.0, ([0-9.e-]+), max\(overshoot/) || [])[1];
  assert.ok(lit && lit.includes('.'), 'Literal mit Dezimalpunkt');
  assert.equal(Number(lit), LOD_RAMP);
});

// A2-3: Versatz mit (1 − Tiefe) gewichtet, Himmel (g) bekommt keinen Versatz
test('Foto-Shader: Parallaxe nach Tiefe, Himmel ohne Versatz', () => {
  assert.match(sh, /\(right \? uShiftR : uShiftL\) \* \(1\.0 - ds\.r\) \* \(1\.0 - ds\.g\)/);
});

// A2-4: Wasser nur in der (weich gefilterten) Wassermaske, Uniforms für Wellen, Wind und Bewegung
test('Foto-Shader: Wasser mit uWaves, uWind, uAnimate, nur in der Wassermaske (B, gefiltert)', () => {
  assert.match(sh, /uniform float [^;]*uWaves/);
  assert.match(sh, /uniform float [^;]*uWind/);
  assert.match(sh, /uniform float [^;]*uAnimate/);
  assert.match(sh, /textureLod\(uDepth[LR], uv, [^)]*\)\.b/);   // weiche Maske aus einer gröberen Mip-Stufe
  assert.match(sh, /if\(water > 0\.0/);
});

// A2-5: eine Windregel für alles. uWind = +1 heißt: alles zieht sichtbar zu wachsendem Azimut, also in beiden Fenstern nach rechts.
// Darum läuft jeder zeitliche Windversatz über drift() und wird von der Abtastkoordinate abgezogen.
test('Foto-Shader: Wind nur über drift(), von der Abtastkoordinate abgezogen (Wellen, Wogen, Wolken, Schnee)', async () => {
  const {CLOUD_DRIFT} = await import('./aussicht-photo.js');
  assert.match(sh, /float drift\(float speed\)\{ return uWind \* uTime \* speed; \}/);
  assert.equal(sh.match(/uWind \* uTime/g).length, 1, 'uWind * uTime nur in drift()');
  assert.doesNotMatch(sh, /\+=?\s*drift\(/);
  assert.match(sh, /p\.x -= drift\(/);                                   // Wellenkämme
  assert.ok(sh.split(`drift(${CLOUD_DRIFT.toFixed(5)})`).length - 1 >= 2, 'Zusatzwolken und Wolkendecke mit CLOUD_DRIFT');
});

// A2-5: Regen zwei Schichten, Schnee drei; schwache Geräte eine weniger (Define PRECIP_LAYERS aus effectsFor().precipLayers)
test('Foto-Shader: hinterste Niederschlagsschicht nur bei PRECIP_LAYERS > 2, Zusatzwolken nur im Himmel', () => {
  assert.match(sh, /#ifndef PRECIP_LAYERS\n#define PRECIP_LAYERS 3/);
  assert.equal(sh.match(/#if PRECIP_LAYERS > 2/g).length, 2);
  assert.match(sh, /cloudLayer\(/);
  assert.match(sh, /if\(skyM > 0\.0/);
});

test('A2-5 Review: Morgen-/Abendwolken und Nebelschwaden folgen dem Wind (kein fester Zug nach links)', () => {
  assert.doesNotMatch(sh, /az \* 3\.0 \+ uTime \* 0\.012/, 'Wolken aus sky() ohne Wind');
  assert.match(sh, /az \* 3\.0 - drift\(0\.012\)/);
  assert.doesNotMatch(sh, /az \* 3\.0 \+ uTime \* 0\.01,/, 'Nebelschwaden ohne Wind');
});

test('A3-3: Kuppel nutzt den gemeinsamen Baustein (Tönung, Himmel, Wetter, Niederschlag, Uferlichter) aus aussicht-glsl.js', async () => {
  const {AUSSICHT_GLSL} = await import('./aussicht-glsl.js');
  assert.ok(sh.includes(AUSSICHT_GLSL));
  for (const f of ['skyLook(tint(col), az, h, skyM)', 'precipLook(weatherLook(col, az, h, skyM, depth), az, h, px)', 'shore(uv,']) assert.ok(sh.includes(f), f);
  for (const f of ['vec3 tint(', 'vec3 skyLook(', 'vec3 weatherLook(', 'vec3 precipLook(', 'vec3 shore(', 'vec3 worldLook(', 'float paintDepth(']) assert.ok(AUSSICHT_GLSL.includes(f), f);
});

test('A3-3: Tiefe der gemalten Aussicht aus echter Entfernung (Eichung an tiefe_*_winter: Median je Entfernung)', async () => {
  const {paintDepth} = await import('./aussicht-glsl.js');
  for (const [d, want] of [[15, 0.62], [30, 0.72], [60, 0.84], [120, 0.905], [240, 0.935], [500, 0.955], [3000, 0.97]]) assert.ok(Math.abs(paintDepth(d) - want) < 0.03, `${d} m: ${paintDepth(d)}`);
  assert.ok(paintDepth(6.5) < 0.45);   // nahe Büsche: kaum Nebel wie in der Kuppel
});

// A3-4 Nachbesserung (Benedikt: „Wellen bewegen sich irgendwie gar nicht“, „Flocken gerne größer“)
test('A3-4: Kuppel zeigt dieselben ziehenden Wellenbänder wie die Kulisse (Baustein), Wogen atmen schneller, ≤ 0,3 %', async () => {
  const {AUSSICHT_GLSL} = await import('./aussicht-glsl.js');
  assert.ok(AUSSICHT_GLSL.includes('float waterBands(') && AUSSICHT_GLSL.includes('vec3 bandsLook('));
  assert.match(sh, /bandsLook\(col, vec2\(\(wuv\.x - 0\.5\) \* uFovH, log\(8\.0 \/ a\)\), light, lum, dim\)/, 'Entfernung ≈ 8 m / Winkel');
  assert.doesNotMatch(sh, /float crestLayer\(/, 'kurze Kämme ersetzt');
  const bands = AUSSICHT_GLSL.slice(AUSSICHT_GLSL.indexOf('float waterBands('), AUSSICHT_GLSL.indexOf('vec3 bandsLook('));
  const wind = Number((bands.match(/q\.x -= drift\(([0-9.]+)\)/) || [])[1]), toShore = Number((bands.match(/uTime \* ([0-9.]+) \+ 0\.8 \* noise/) || [])[1]);
  assert.ok(wind * 750 >= 6, `Windzug ${wind * 750} px/s (750 px je rad)`);
  assert.ok(toShore >= 0.5, 'Reihen laufen aufs Ufer zu');
  assert.match(sh, /sw \* vec2\(0\.006, 0\.002\)/, 'Wogen-Ausschlag unverändert');
  assert.ok(Number((sh.match(/vec2\(-drift\(([0-9.]+)\), uTime/) || [])[1]) >= 0.15, 'Wogen atmen schneller');
  assert.match(sh, /glitter\(az, h\)/, 'Glitzern aus dem gemeinsamen Baustein');
});

test('A3-4: nahe gemalte Flocken etwa doppelt so groß (Radius in Radiant), die anderen Schichten unverändert', async () => {
  const {AUSSICHT_GLSL} = await import('./aussicht-glsl.js');
  const layers = [...AUSSICHT_GLSL.matchAll(/snowLayer\(vec2\(az, h\)(?: \+ [0-9.]+)?, ([0-9.]+), ([0-9.]+), ([0-9.]+), px\)/g)].map(m => ({r: Number(m[3]) / Number(m[1]), fall: Number(m[2]) / Number(m[1])}));
  assert.equal(layers.length, 3);
  const ratio = layers[0].r / (0.13 / 14);
  assert.ok(ratio >= 1.8 && ratio <= 2.2, `nah ${ratio.toFixed(2)}×`);
  assert.ok(Math.abs(layers[0].fall - 1.4 / 14) < 0.02, 'nahe fallen gleich schnell (Winkel je Sekunde)');
  assert.ok(Math.abs(layers[1].r - 0.10 / 34) < 1e-9 && Math.abs(layers[2].r - 0.09 / 75) < 1e-9);
});
