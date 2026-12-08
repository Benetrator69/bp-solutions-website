import test from 'node:test';
import assert from 'node:assert/strict';
import {roomFiles, ROOM_VIEWS, BAKE_VERSION, withVersion} from './room-shape.js';
import {clampToRoom, walk} from './look.js';
import {readFileSync} from 'node:fs';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('Dateien: Rechteckraum lädt room_rect(_baked).glb und lightmap_rect_*', () => {
  // Versions-Anhang, damit nach einem Neubacken kein alter Lightmap-Cache zur neuen GLB passt
  assert.deepEqual(roomFiles(true), {model: `room_rect_baked.glb?v=${BAKE_VERSION}`, lightmapPrefix: 'lightmap_rect_'});
  assert.deepEqual(roomFiles(false), {model: `room_rect.glb?v=${BAKE_VERSION}`, lightmapPrefix: 'lightmap_rect_'});
  assert.equal(withVersion('a.json'), `a.json?v=${BAKE_VERSION}`);
});

test('Standpunkte: eigene Augenhöhe und Fensterblicke im Rechteckraum', () => {
  const r = ROOM_VIEWS;
  assert.deepEqual(Object.keys(r).sort(), ['alps', 'desk', 'lake', 'room', 'wall']);
  // Fensterblicke zielen auf die Fenstermitte in der Seitenwand (x = ±2,1 m, Fenster z −1,0 … −2,45)
  near(Math.abs(r.lake.target[0]), 2.1); near(r.alps.target[0], 2.1);
  assert.ok(r.lake.target[2] < -1.0 && r.lake.target[2] > -2.45);
});

test('Gehbereich: parallele Grenzen, 1,1 m zu jeder Seite, z von −1 bis 1,8', () => {
  assert.deepEqual(clampToRoom(5, 0), [1.1, 0]);
  assert.deepEqual(clampToRoom(-5, -5), [-1.1, -1]);
  assert.deepEqual(clampToRoom(-5, 5), [-1.1, 1.8]);
  assert.ok(Math.abs(walk(0, 0, Math.PI / 2, 50)[0]) <= 1.1);
});

test('alle Standpunkte des Rechtecks liegen im Gehbereich', () => {
  for (const view of Object.values(ROOM_VIEWS)) {
    const [x, , z] = view.position, c = clampToRoom(x, z);
    near(c[0], x); near(c[1], z);
  }
});

test('Rechteckraum: Augenhöhe wie eine sitzende bis stehende Person, nie über 1,6 m (07.12.: Start etwas höher)', () => {
  for (const [name, view] of Object.entries(ROOM_VIEWS)) assert.ok(view.position[1] <= 1.6 && view.position[1] >= 1.1, name);
});

test('W9: Raumansicht mit vollem Umblick, die übrigen Ansichten behalten enge Grenzen', () => {
  const r = ROOM_VIEWS;
  assert.equal(r.room.yawRange, Infinity);
  for (const name of ['wall', 'desk']) assert.ok(r[name].yawRange <= 1, name);
});

test('Paket K: Ansichtsknöpfe in index.html = ROOM_VIEWS, ohne Leseecke', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const views = [...html.matchAll(/data-view="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual([...views].sort(), Object.keys(ROOM_VIEWS).sort());
  assert.doesNotMatch(html, /Leseecke/);
});

test('D: Seeblick und Alpenblick lassen weiter umdrehen', () => {
  assert.equal(ROOM_VIEWS.lake.yawRange, 1.6); assert.equal(ROOM_VIEWS.alps.yawRange, 1.6);
  assert.equal(ROOM_VIEWS.wall.yawRange, .7); assert.equal(ROOM_VIEWS.desk.yawRange, .9);
});

test('Startansicht: höher und weiter vorne (Benedikt 07.12.)', () => {
  assert.deepEqual(ROOM_VIEWS.room.position, [0, 1.56, .55]);
});
