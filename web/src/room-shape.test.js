import test from 'node:test';
import assert from 'node:assert/strict';
import {roomFiles, ROOM_VIEWS} from './room-shape.js';
import {clampToRoom, walk} from './look.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('Dateien: Rechteckraum lädt room_rect(_baked).glb und lightmap_rect_*', () => {
  assert.deepEqual(roomFiles(true), {model: 'room_rect_baked.glb', lightmapPrefix: 'lightmap_rect_'});
  assert.deepEqual(roomFiles(false), {model: 'room_rect.glb', lightmapPrefix: 'lightmap_rect_'});
});

test('Standpunkte: eigene Augenhöhe, Leseecke und Fensterblicke im Rechteckraum', () => {
  const r = ROOM_VIEWS;
  assert.deepEqual(Object.keys(r).sort(), ['alps', 'desk', 'lake', 'reading', 'room', 'wall']);
  // Fensterblicke zielen auf die Fenstermitte in der Seitenwand (x = ±2,1 m, Fenster z −1,0 … −2,45)
  near(Math.abs(r.lake.target[0]), 2.1); near(r.alps.target[0], 2.1);
  assert.ok(r.lake.target[2] < -1.0 && r.lake.target[2] > -2.45);
  // Leseecke blickt auf die gerade Bank an der rechten Wand
  assert.ok(r.reading.target[0] > 1.4 && r.reading.target[0] < 2.0);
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

test('Rechteckraum: Augenhöhe wie eine sitzende bis stehende Person, nie über 1,5 m', () => {
  for (const [name, view] of Object.entries(ROOM_VIEWS)) assert.ok(view.position[1] <= 1.5 && view.position[1] >= 1.1, name);
});

test('W9: Raumansicht mit vollem Umblick, die übrigen Ansichten behalten enge Grenzen', () => {
  const r = ROOM_VIEWS;
  assert.equal(r.room.yawRange, Infinity);
  for (const name of ['wall', 'desk', 'reading', 'lake', 'alps']) assert.ok(r[name].yawRange <= 1, name);
});
