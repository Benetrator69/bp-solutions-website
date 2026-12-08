import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {atUv, uvOf, reliefPoint, shoreDist, plateK, nearK, TEX_COLS, NEAR_COLS, accepts, RADII, slabUv, U_HALF, WATER_Y, REF, NEAR_TOP, fragmentShader, depthFor, SET_FAR, EYE_ABOVE_WATER} from './index.js';
import {pieceCorners, BIRCH_DIST, barkFS, twigFS} from './birke.js';
import {AUSSICHT_GLSL} from '../aussicht-glsl.js';
import {shoreUniforms, FOV_H, HORIZON_V, fovV, CROPS} from '../aussicht-photo.js';
import {KULISSE_SEASONS} from './regel.js';

const SIDES = ['links', 'rechts'];
const uOfCol = (side, c) => (c / 3612 * 7795 - {links: 1169, rechts: 3048}[side]) / 3508;   // Gemäldespalte -> u im Ausschnitt

test('Projektion vom Startplatz: ein Punkt auf der Sichtlinie (u, v) in Entfernung D landet wieder bei (u, v), beide Fenster', () => {
  for (const side of SIDES) for (const [u, v] of [[0.5, 0.52], [0.1, 0.2], [0.9, 0.8], [-0.3, 0.4], [1.3, 0.6]]) for (const D of [5, 80, 4000]) {
    const p = atUv(side, u, v, D), back = uvOf(side, p);
    assert.ok(Math.abs(back.u - u) < 1e-9 && Math.abs(back.v - v) < 1e-9, `${side} ${u} ${v} ${D}`);
    assert.ok(Math.abs(Math.hypot(p.x - REF.x, p.z - REF.z) - D) < 1e-9);
  }
  assert.ok(atUv('links', 0.5, 0.52, 10).x < REF.x && atUv('rechts', 0.5, 0.52, 10).x > REF.x);   // links See, rechts Alpen
});

test('Relief: der Fuß liegt auf Wasserhöhe, darüber weicht der Hang zurück; jede Hälfte bleibt auf ihrer Seite', () => {
  for (const side of SIDES) {
    const [u0, u1] = U_HALF[side];
    for (let i = 0; i <= 20; i++) {
      const u = u0 + (u1 - u0) * i / 20, foot = reliefPoint(side, u, 0), up = reliefPoint(side, u, 0.5);
      assert.ok(Math.abs(foot.y - WATER_Y) < 1e-9, `${side} u ${u}: Fuß ${foot.y}`);
      assert.ok(Math.hypot(up.x - REF.x, up.z - REF.z) > Math.hypot(foot.x - REF.x, foot.z - REF.z));
      assert.ok(side === 'links' ? foot.x <= REF.x + 1e-6 : foot.x >= REF.x - 1e-6);
    }
  }
  assert.ok(shoreDist(0.45) > shoreDist(0.15) && shoreDist(0.45) > shoreDist(0.75));   // Taleinschnitt am weitesten
});

test('Platte deckt den ganzen Halbraum, Gemäldespalten liegen auf ganzen Texturspalten; Nahes deckt den Bildbereich', () => {
  for (const side of SIDES) {
    const [k0, k1] = plateK(side), [a, b] = TEX_COLS[side], [u0, u1] = U_HALF[side];
    for (const u of [u0, u1]) { const t = k0 + u * k1; assert.ok(t >= 0 && t <= 1, `${side} ${u} ${t}`); }
    for (const c of [0, 1000, 2167, 3611]) assert.ok(Math.abs((k0 + uOfCol(side, c + 0.5) * k1) * (b - a) - (c - a + 0.5)) < 1e-6);
    const [n0, n1] = nearK(side), [c0, c1] = NEAR_COLS[side];
    assert.ok(Math.abs((n0 + uOfCol(side, c0 + 0.5) * n1) * (c1 - c0) - 0.5) < 1e-6);
    assert.ok(Math.abs((n0 + uOfCol(side, c1 - 0.5) * n1) * (c1 - c0) - (c1 - c0 - 0.5)) < 1e-6);
    assert.ok(NEAR_TOP[side] > 0.3 && NEAR_TOP[side] <= 1);
  }
});

test('Nahe Ebenen geschachtelt: vordere Pixel gehören auch den hinteren, das Boot keiner Ebene', () => {
  const ok = (a, k) => accepts(a / 255, k);
  assert.deepEqual([1, 2, 3].map(k => ok(255, k)), [true, true, true]);
  assert.deepEqual([1, 2, 3].map(k => ok(191, k)), [false, true, true]);
  assert.deepEqual([1, 2, 3].map(k => ok(128, k)), [false, false, true]);
  assert.deepEqual([1, 2, 3, 'boot'].map(k => ok(64, k)), [false, false, false, true]);
  assert.deepEqual([1, 2, 3, 'boot'].map(k => ok(0, k)), [false, false, false, false]);
  assert.ok(RADII[0] < RADII[1] && RADII[1] < RADII[2]);
});

test('Stücke jenseits des Gemäldes: Maßstab um den unteren Bildrand, Mitte auf ihrem Platz', () => {
  const piece = {mitte: 500}, place = {x: -300, mass: 1.1};
  const bottom = slabUv('links', piece, place, 500, 1742), top = slabUv('links', piece, place, 500, 1000);
  assert.ok(Math.abs(bottom.v) < 1e-9);
  assert.ok(Math.abs(top.v - 742 * 1.1 / 1742) < 1e-9);
  assert.ok(Math.abs(bottom.u - uOfCol('links', -300)) < 1e-9);
  assert.ok(Math.abs(slabUv('links', piece, place, 600, 1742).u - uOfCol('links', -300 + 110)) < 1e-9);
  // die Stücke der Werkzeug-Ausgabe liegen jenseits des Bildbereichs, also nie in der Startansicht
  for (const season of KULISSE_SEASONS) for (const side of SIDES) {
    const data = JSON.parse(fs.readFileSync(new URL(`../../public/aussicht/kulisse/${season}_${side}_nah.json`, import.meta.url)));
    const view = side === 'links' ? [1724, 2064] : [1516, 1856];
    assert.ok(data.plaetze.length > 20);
    for (const p of data.plaetze) {
      const pc = data.stuecke[p.stueck], l = p.x + pc.links * p.mass, r = p.x + pc.rechts * p.mass;
      assert.ok(r < view[0] || l > view[1], `${season} ${side} ${l}…${r}`);
    }
  }
});

test('Birke: jedes Aststück liegt vom Bezugspunkt aus auf seinem gemalten Platz, Krone ≈ 3 m tief', () => {
  for (const season of KULISSE_SEASONS) {
  const data = JSON.parse(fs.readFileSync(new URL(`../../public/aussicht/kulisse/${season}_birke.json`, import.meta.url)));
  assert.ok(data.stuecke.length > 100);
  let lo = Infinity, hi = -Infinity;
  for (const p of data.stuecke) {
    const cs = pieceCorners(p), want = [[p.r[0], p.r[1]], [p.r[2], p.r[1]], [p.r[2], p.r[3]], [p.r[0], p.r[3]]];
    cs.forEach((c, i) => {
      const {u, v} = uvOf('links', c), f = (1169 + u * 3508) / 7795;
      assert.ok(Math.abs(f - want[i][0]) < 1e-9 && Math.abs(v - want[i][1]) < 1e-9);
      const D = Math.hypot(c.x - REF.x, c.z - REF.z); lo = Math.min(lo, D); hi = Math.max(hi, D);
    });
  }
  assert.ok(hi - lo > 2 && hi - lo < 4 && Math.abs((hi + lo) / 2 - BIRCH_DIST) < 1, `${season} ${lo} ${hi}`);
  }
});

test('A3-3: Kulisse und Birke färben mit dem Baustein der Kuppel (worldLook), nicht mit einer Kopie', () => {
  for (const [n, fs_] of [['kulisse', fragmentShader], ['rinde', barkFS], ['aeste', twigFS]]) {
    assert.ok(fs_.includes(AUSSICHT_GLSL), n);
    assert.ok(/worldLook\(col, vWorld, /.test(fs_), n);
  }
  assert.ok(/float skyM = 0\.0;[^]*#if LAYER == 0[^#]*skyM = 1\.0;/.test(fragmentShader));   // Himmelsschale ist Himmel (Hang nur am Rand)
});

test('A3-3: eigene Tiefenabbildung der Kulisse, der Raum behält far 260: Kulisse bleibt hinter den Raumflächen, nichts wird abgeschnitten', () => {
  const near = 0.05, win = ([A, B], z) => 0.5 * ((A * -z + B) / z + 1);   // Fenstertiefe für Sichttiefe z (Blick nach -z)
  const room = [-(260 + near) / (260 - near), -2 * 260 * near / (260 - near)];
  const set = depthFor(near, SET_FAR);
  assert.ok(Math.abs(set.x - -(SET_FAR + near) / (SET_FAR - near)) < 1e-12 && Math.abs(set.y - -2 * SET_FAR * near / (SET_FAR - near)) < 1e-12);
  // Raumflächen liegen höchstens ≈ 7,3 m (Diagonale) weg, die Kulisse beginnt ≥ 4 m hinter dem Fenster (Ebene vorn 6,5 m um den
  // Bezugspunkt, Kamera höchstens 2,5 m davon): mit 1 m Abstand gerechnet bleibt sie hinter jeder Raumfläche
  for (let z = 0.1; z <= 8; z += 0.05) assert.ok(win([set.x, set.y], z + 1) > win(room, z), `${z}`);
  assert.ok(win([set.x, set.y], 20000 + 5) < 1);   // Himmelsschale + Weg der Kamera im Raum
});

test('A3-3: Uferlichter sitzen auf der Uferlinie des Reliefs (Sehstrahl vom Bezugspunkt trifft den Hang knapp über dem Fuß)', () => {
  for (const [u, v, s] of shoreUniforms()) {
    const side = s ? 'rechts' : 'links', f = (CROPS[side].x + u * CROPS[side].w) / 7795, e = (v - HORIZON_V) * fovV(side);
    const foot = Math.atan(-EYE_ABOVE_WATER / shoreDist(f));
    assert.ok(e > foot, `${side} ${u}: unter dem Fuß, läge auf dem See`);
    const b = (e - foot) / (Math.atan(Math.tan((1.15 - HORIZON_V) * fovV(side))) - foot);
    const p = reliefPoint(side, u, b), above = p.y - WATER_Y, back = Math.hypot(p.x - REF.x, p.z - REF.z) - shoreDist(f);
    assert.ok(above > 0 && above < 40 && back < 40, `${side} ${u}: ${above.toFixed(1)} m über dem See, ${back.toFixed(1)} m hinter dem Ufer`);
  }
});

// A3-4 Wasser: lange, weiche Bänder in Weltmetern statt der weißen Kommas der Probe; Stärke nach Wetter (uWaves der Kuppel)
test('A3-4: Wasser der Kulisse folgt dem Wetter (uWaves aus den Uniform-Objekten der Kuppel), ohne Kommas', async () => {
  const {lookUniforms} = await import('./index.js');
  const {WEATHER_LEVELS} = await import('../weather.js');
  const w = {value: 0.25}, from = Object.fromEntries(['uDay', 'uWarm', 'uTime', 'uDawn', 'uDusk', 'uSunAz', 'uSunH', 'uLamps', 'uCloud', 'uRain', 'uSnow', 'uFog', 'uWind', 'uAnimate', 'uShore', 'uWaves'].map(k => [k, {value: 0}]));
  from.uWaves = w;
  assert.equal(lookUniforms(from).uWaves, w, 'dasselbe Objekt wie die Kuppel');
  assert.equal(lookUniforms().uWaves.value, WEATHER_LEVELS.klar.waves, 'Entwickler-Seite: klar');
  const lake = fragmentShader.slice(fragmentShader.indexOf('#elif LAYER == 2'), fragmentShader.indexOf('#else'));
  assert.doesNotMatch(fragmentShader, /float crest\(/, 'Kommas der Probe');
  for (const f of ['bandsLook(col, q, ', 'glitter(', 'uDay']) assert.ok(lake.includes(f), f);
  const bands = AUSSICHT_GLSL.slice(AUSSICHT_GLSL.indexOf('float waterBands('), AUSSICHT_GLSL.indexOf('vec3 bandsLook('));
  for (const f of ['q.x -= drift(', 'fwidth(', 'uTime']) assert.ok(bands.includes(f), f);   // Wind, flach zum Horizont, Lebenszyklus
  assert.match(fragmentShader, /uniform float [^;]*uWaves/);
});

// A3-4 Schnee: echte Flocken in drei Tiefen vor den Fenstern, nie im Zimmer; der Bildschirm-Schnee der Kuppel bleibt dort aus
test('A3-4: Flocken in drei Tiefen ausserhalb des Raums, nahe etwa doppelt so groß wie die gemalten', async () => {
  const {FLAKE_LAYERS, WALL_X, flakeData} = await import('./schnee.js');
  const {CROPS} = await import('../aussicht-photo.js');
  assert.equal(FLAKE_LAYERS.length, 3);
  const [nah, mitte, fern] = FLAKE_LAYERS;
  assert.ok(nah.x[0] - WALL_X >= 1.5 && nah.x[0] - WALL_X <= 2.5 && nah.x[1] - WALL_X <= 6.5, 'nah ≈ 2–6 m vor dem Fenster');
  assert.ok(mitte.x[0] - WALL_X >= 7 && mitte.x[1] - WALL_X <= 26, 'Mitte ≈ 8–25 m');
  assert.ok(fern.x[0] > mitte.x[1], 'fern dahinter');
  // Winkelgröße (Radius) der nahen Flocken in der Mitte ihrer Schicht, vom Startplatz durchs Fenster gesehen
  const r = (nah.x[0] + nah.x[1]) / 2 / Math.sin(Math.abs(CROPS.links.azC)), ratio = nah.r / r / (0.13 / 14);
  assert.ok(ratio >= 1.7 && ratio <= 2.4, `nah ${ratio.toFixed(2)}× gemalt`);
  const d = flakeData(1);
  assert.ok(d.position.length / 3 > 1000);
  for (let i = 0; i < d.position.length / 3; i++) {
    const x = Math.abs(d.position[3 * i]), sway = d.flake[4 * i + 2];
    assert.ok(x - sway > WALL_X + 0.5, `Flocke ${i} bei |x| ${x.toFixed(2)} ± ${sway}`);
  }
  for (const s of [-1, 1]) assert.ok(Array.from({length: d.position.length / 3}, (_, i) => d.position[3 * i]).some(x => Math.sign(x) === s), `Seite ${s}`);
});

test('A3-4: Flocken-Shader: Tiefe wie die Kulisse, Menge nach uSnow, Drift nach Wind, Größe nach Entfernung, Standbild ohne Uhr', async () => {
  const {snowVS, snowFS} = await import('./schnee.js');
  assert.match(snowVS, /gl_Position = project\(/);
  assert.match(snowVS, /uSnow/);
  assert.match(snowVS, /uWind \* /);
  assert.match(snowVS, /mod\(/);
  assert.match(snowVS, /gl_PointSize = /);
  assert.ok(!/performance|Date/.test(snowVS) && /uTime/.test(snowVS), 'nur die Uhr der Kuppel (steht bei reduzierter Bewegung)');
  assert.match(snowFS, /gl_PointCoord/);
});

test('A3-4: Kulisse und Birke rechnen keinen Bildschirm-Schnee (SCREEN_SNOW 0), die Kuppel schon', async () => {
  const {SET_DEFINES} = await import('./tiefe.js');
  assert.equal(SET_DEFINES.SCREEN_SNOW, 0);
  assert.match(AUSSICHT_GLSL, /#ifndef SCREEN_SNOW\n#define SCREEN_SNOW 1/);
  assert.match(AUSSICHT_GLSL, /#if SCREEN_SNOW[^\n]*\n  if\(uSnow > 0\.0\)/);
  for (const f of ['index.js', 'birke.js']) {
    const src = fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
    const mats = src.match(/new THREE\.ShaderMaterial\(/g).length, withDefines = src.match(/defines: \{[^}]*\.\.\.SET_DEFINES/g)?.length ?? 0;
    assert.equal(withDefines, mats, f);
  }
});

test('Schlussreview: schlägt ein Kulissen-Shader fehl, bleibt die gemalte Aussicht (Fehler statt leerer Fenster)', async () => {
  const {failedShader} = await import('./index.js');
  const ok = {currentProgram: {diagnostics: {runnable: true}}}, bad = {currentProgram: {diagnostics: {runnable: false}}};
  const mat = {}, mat2 = {};
  const group = {traverse: fn => { fn({material: mat}); fn({material: mat2}); fn({}); }};
  assert.equal(failedShader(group, {properties: {get: () => ok}}), false);
  assert.equal(failedShader(group, {properties: {get: m => (m === mat2 ? bad : ok)}}), true);
});

test('A3b: Flocken im Raum nur im Winter', async () => {
  const {hasFlakes} = await import('./index.js');
  assert.equal(hasFlakes('winter'), true);
  for (const season of ['fruehling', 'sommer', 'herbst']) assert.equal(hasFlakes(season), false, season);
});
