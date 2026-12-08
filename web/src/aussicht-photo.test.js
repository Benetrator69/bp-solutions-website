import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE, CROPS, FOV_H, HORIZON_V, fovV, cropUv, photoFiles, PARALLAX_MAX, PARALLAX_REF, parallaxShift, SHORE_LIGHTS, shoreUniforms, mirror01, blurLod, LOD_MAX, effectsFor, AUSSICHT_VERSION} from './aussicht-photo.js';
import {ROOM_VIEWS} from './room-shape.js';

test('Ausschnitte A1', () => {
  assert.deepEqual(CROPS, {links: {x: 1169, y: 0, w: 3508, h: 3761, azC: -1.02}, rechts: {x: 3048, y: 0, w: 3508, h: 3761, azC: 1.02}});
  assert.equal(FOV_H, 1.1); assert.equal(HORIZON_V, 0.52);
});

test('Ausschnitte liegen im Quellbild und überlappen sich in der Mitte (Reserve für Parallaxe)', () => {
  for (const c of Object.values(CROPS)) {
    assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= SOURCE.w && c.y + c.h <= SOURCE.h);
  }
  assert.ok(CROPS.rechts.x < CROPS.links.x + CROPS.links.w);
  assert.ok(CROPS.links.azC < 0 && CROPS.rechts.azC === -CROPS.links.azC);
});

test('Startansicht und Nahansichten: Fensterränder liegen im Ausschnitt (kein Klemmen), beide Fenster zeigen Verschiedenes', () => {
  // Glas: x = ±2,1, z −2,38…−1,07 (room_rect_baked.glb); Blickpunkte aus ROOM_VIEWS (room-shape.js)
  const az = (p, x, z) => Math.atan2(x - p[0], -(z - p[2]));
  for (const p of [[0, 1.42, 1.1], [-0.45, 1.4, -0.95], [0.45, 1.4, -0.95], [0, 1.28, -0.94]]) {
    for (const [side, x] of [['links', -2.1], ['rechts', 2.1]]) for (const z of [-2.38, -1.07]) {
      const a = az(p, x, z), u = 0.5 + (a - CROPS[side].azC) / FOV_H;
      assert.ok(u > 0 && u < 1, `${side} von ${p}: u=${u.toFixed(3)}`);
    }
  }
  // Startansicht: A1 lässt die Fenster bewusst überlappen (links ≈ 3723–4444, rechts ≈ 3281–4002 Quellpixel);
  // sie dürfen sich aber höchstens zur Hälfte decken, sonst zeigen beide dasselbe Bild.
  const px = (side, a) => CROPS[side].x + cropUv(a, 0, side).u * CROPS[side].w;
  const l = [px('links', az([0, 1.42, 1.1], -2.1, -2.38)), px('links', az([0, 1.42, 1.1], -2.1, -1.07))];
  const r = [px('rechts', az([0, 1.42, 1.1], 2.1, -2.38)), px('rechts', az([0, 1.42, 1.1], 2.1, -1.07))];
  const overlap = Math.min(Math.max(...l), Math.max(...r)) - Math.max(Math.min(...l), Math.min(...r));
  const width = Math.min(Math.max(...l) - Math.min(...l), Math.max(...r) - Math.min(...r));
  assert.ok(overlap < 0.5 * width, `links ${l.map(Math.round)} rechts ${r.map(Math.round)}`);
});

test('Fenstermitte auf Horizonthöhe trifft die Bildmitte auf Horizonthöhe', () => {
  for (const side of ['links', 'rechts']) {
    const {u, v} = cropUv(CROPS[side].azC, 0, side);
    assert.ok(Math.abs(u - 0.5) < 1e-9 && Math.abs(v - HORIZON_V) < 1e-9);
  }
});

test('Abbildung: nach rechts wächst u, nach oben wächst v, Ränder werden begrenzt', () => {
  const a = cropUv(CROPS.links.azC + 0.2, 0.1, 'links');
  assert.ok(a.u > 0.5 && a.v > HORIZON_V);
  const far = cropUv(CROPS.links.azC + FOV_H, 3, 'links');
  assert.deepEqual(far, {u: 1, v: 1});
  assert.ok(Math.abs(fovV('links') - FOV_H * CROPS.links.h / CROPS.links.w) < 1e-12);
});

test('Dateien je Jahreszeit und Gerät, Hilfskarten beider Fenster je Jahreszeit (rechts: Winterbüsche am Ufer anders gemalt)', () => {
  // Versions-Anhang: Die Gemälde tragen die alten Dateinamen der Fotos; ohne ihn bekämen wiederkehrende Besucher altes Foto mit neuen Hilfskarten.
  const v = `?v=${AUSSICHT_VERSION}`;
  assert.deepEqual(photoFiles('winter', false, '/'), {links: `/aussicht/winter_links_2048.webp${v}`, rechts: `/aussicht/winter_rechts_2048.webp${v}`,
    tiefeLinks: `/aussicht/tiefe_links_winter.webp${v}`, tiefeRechts: `/aussicht/tiefe_rechts_winter.webp${v}`});
  assert.ok(photoFiles('winter', false).tiefeLinks.endsWith(`tiefe_links_winter.webp${v}`));
  assert.equal(photoFiles('herbst', true, '/').links, `/aussicht/herbst_links_1024.webp${v}`);
});

test('Parallaxe-Bezug ist der Blickpunkt, von dem das Gemälde bemalt ist (nicht mehr die Startansicht, seit 07.12. höher und weiter vorne)', () => {
  assert.deepEqual(PARALLAX_REF, {x: 0, y: 1.42, z: 1.1});
});

test('Parallaxe: seitlich bewegen verschiebt, höchstens PARALLAX_MAX, ohne Bewegung 0', () => {
  const ref = {x: 0, y: 1.6, z: 0};
  assert.deepEqual(parallaxShift(ref, ref, 'links'), {du: 0, dv: 0});
  // linkes Fenster blickt nach links hinten (azC < 0); ein Schritt nach −z ist dort eine Bewegung nach rechts
  const s = parallaxShift({x: 0, y: 1.6, z: -0.5}, ref, 'links');
  assert.ok(s.du > 0 && s.dv === 0);
  const big = parallaxShift({x: 0, y: 9, z: -9}, ref, 'rechts');
  assert.ok(Math.abs(big.du) <= PARALLAX_MAX && Math.abs(big.dv) <= PARALLAX_MAX);
});

test('A2-3 Tiefe: Grenze 3 %, kleine Geräte halbe Stärke', () => {
  assert.equal(PARALLAX_MAX, 0.03);
  const ref = {x: 0, y: 1.42, z: 1.1}, far = {x: -9, y: 9, z: -9};
  for (const side of ['links', 'rechts']) {
    const s = parallaxShift(far, ref, side);
    assert.equal(Math.abs(s.du), PARALLAX_MAX); assert.equal(Math.abs(s.dv), PARALLAX_MAX);
    const k = parallaxShift(far, ref, side, {small: true});
    assert.equal(k.du, s.du / 2); assert.equal(k.dv, s.dv / 2);
  }
  // Seeblick (ROOM_VIEWS.lake) liegt unter der Grenze, damit die Kamerafahrt dort noch wirkt
  const [x, y, z] = [-.6, 1.42, -1.1];   // früherer Seeblick-Standpunkt
  const lake = parallaxShift({x, y, z}, ref, 'links'), lake2 = parallaxShift({x: x - 0.3, y, z: z - 0.3}, ref, 'links');
  assert.ok(Math.abs(lake.du) < PARALLAX_MAX && Math.abs(lake2.du) < PARALLAX_MAX && lake2.du !== lake.du);
  const sm = parallaxShift({x, y, z}, ref, 'links', {small: true});
  assert.equal(sm.du, lake.du / 2);
});

test('A2-3 Tiefe: gleiche Position 0, Vorzeichen wie bisher, Blickrichtung spielt keine Rolle', () => {
  const ref = {x: 0, y: 1.6, z: 0};
  assert.deepEqual(parallaxShift(ref, ref, 'rechts', {small: true}), {du: 0, dv: 0});
  assert.ok(parallaxShift({x: 0, y: 1.6, z: -0.5}, ref, 'links').du > 0);
  assert.ok(parallaxShift({x: 0, y: 1.6, z: -0.5}, ref, 'rechts').du < 0);
  assert.ok(parallaxShift({x: 0, y: 1.8, z: 0}, ref, 'links').dv > 0);
  // nur Position: ein Kameraobjekt mit Drehung liefert dasselbe wie die reine Position
  const turned = {x: 0.2, y: 1.5, z: -0.3, rotation: {y: 1.2}, target: {x: -2, y: 1, z: 0}};
  assert.deepEqual(parallaxShift(turned, ref, 'links'), parallaxShift({x: 0.2, y: 1.5, z: -0.3}, ref, 'links'));
  assert.equal(parallaxShift.length, 3);   // cam, ref, side (+ Optionen); keine Blickrichtung
});

test('Uferlichter: sechs, im eigenen Ausschnitt nahe am Seehorizont, keines in der Birke (x 1000, 1650)', () => {
  assert.equal(SHORE_LIGHTS.length, 6);
  assert.ok(!SHORE_LIGHTS.some(l => l.x === 1000 || l.x === 1650));
  const u = shoreUniforms();
  assert.equal(u.length, SHORE_LIGHTS.length);
  for (const [x, v, side] of u) {
    assert.ok(x >= 0 && x <= 1 && v >= 0 && v <= 1 && (side === 0 || side === 1));
    assert.ok(Math.abs(v - HORIZON_V) < 0.05, `v=${v}`);
  }
});

test('Spiegeln: innen unverändert, aussen gespiegelt, immer in (0, 1)', () => {
  for (const x of [0.01, 0.1, 0.5, 0.9, 0.99]) assert.ok(Math.abs(mirror01(x) - x) < 1e-12);
  assert.ok(Math.abs(mirror01(-0.1) - 0.1) < 1e-12 && Math.abs(mirror01(1.1) - 0.9) < 1e-12);
  assert.ok(Math.abs(mirror01(2.2) - 0.2) < 1e-12 && Math.abs(mirror01(-1.3) - 0.7) < 1e-12);
  for (let x = -5; x <= 5; x += 0.013) { const y = mirror01(x); assert.ok(y >= 0.001 && y <= 0.999, `${x} → ${y}`); }
});

test('Unschärfe: innen 0, ausserhalb stetig steigend bis zum Deckel', () => {
  for (const o of [0, -0.2]) assert.equal(blurLod(o), 0);
  let last = 0;
  for (let o = 0; o <= 2; o += 0.005) { const l = blurLod(o); assert.ok(l >= last - 1e-12 && l <= LOD_MAX, `${o} → ${l}`); last = l; }
  assert.ok(blurLod(0.001) < 0.05, 'am Rand kaum unscharf (keine Naht)');
  assert.equal(blurLod(2), LOD_MAX);
  assert.ok(LOD_MAX >= 5);
});

test('Startansicht: alle vier Ecken jeder Scheibe liegen im unveränderten Bereich [0, 1] (ausser dem 0,001-Saum)', () => {
  // Glas (seiten.py, glass): x = ±2,1, Tiefe z −2,38…−1,07, Höhe 0,95…2,05
  const [cx, cy, cz] = ROOM_VIEWS.room.position;
  for (const [side, x] of [['links', -2.1], ['rechts', 2.1]]) for (const z of [-2.38, -1.07]) for (const y of [0.95, 2.05]) {
    const az = Math.atan2(x - cx, -(z - cz)), h = (y - cy) / Math.hypot(x - cx, z - cz);
    const {u, v} = cropUv(az, h, side);
    assert.ok(u > 0.001 && u < 0.999 && v > 0.001 && v < 0.999, `${side} z=${z} y=${y}: u=${u.toFixed(3)} v=${v.toFixed(3)}`);
  }
});

test('A2-4: Effekte je Gerät: reduced steht still, small ohne Ringe und Glitzern, eine Schicht Niederschlag weniger', () => {
  assert.deepEqual(effectsFor({small: false, reduced: false}), {animate: true, rings: true, glitter: true, precipLayers: 3});
  assert.equal(effectsFor({small: false, reduced: true}).animate, false);
  assert.deepEqual(effectsFor({small: true, reduced: false}), {animate: true, rings: false, glitter: false, precipLayers: 2});
  assert.deepEqual(effectsFor({small: true, reduced: true}), {animate: false, rings: false, glitter: false, precipLayers: 2});
});

// A2-5: Zusatzwolken brauchen 1,5 bis 2 Minuten quer durch ein Fenster (aus der Startansicht |az| 0,54…0,77 = 0,23 rad)
test('CLOUD_DRIFT: Fenster der Startansicht in 90 bis 120 s', async () => {
  const {CLOUD_DRIFT} = await import('./aussicht-photo.js');
  const s = 0.23 / CLOUD_DRIFT;
  assert.ok(s >= 90 && s <= 120, `${s} s`);
});

// A3-4: Probe-Schalter der Tiefe (A2-3) sind entfernt, die Verschiebung bleibt bei PARALLAX_MAX = 3 %
test('A3-4: keine Probe-Schalter ?tiefe= / ?tiefeDrehung= mehr, Tiefe 3 %', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('./landscape.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /tiefeDrehung|get\('tiefe'\)|has\('tiefe'\)|depthScale|turnEye/);
  assert.equal(PARALLAX_MAX, 0.03);
});
