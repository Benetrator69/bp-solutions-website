import test from 'node:test';
import assert from 'node:assert/strict';
import {roomFiles, ROOM_VIEWS, BAKE_VERSION, withVersion} from './room-shape.js';
import {readFileSync} from 'node:fs';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('Dateien: Rechteckraum lädt room_rect(_baked).glb und lightmap_rect_*', () => {
  // Versions-Anhang, damit nach einem Neubacken kein alter Lightmap-Cache zur neuen GLB passt
  assert.deepEqual(roomFiles(true), {model: `room_rect_baked.glb?v=${BAKE_VERSION}`, lightmapPrefix: 'lightmap_rect_'});
  assert.deepEqual(roomFiles(false), {model: `room_rect.glb?v=${BAKE_VERSION}`, lightmapPrefix: 'lightmap_rect_'});
  assert.equal(withVersion('a.json'), `a.json?v=${BAKE_VERSION}`);
});

// Feste Kamera (Benedikt 08.12.2026): „So soll die Startposition sein, aber ein wenig tiefer.“ Kein Gehen; die Maus schaut ganz herum.
test('eine einzige feste Ansicht', () => {
  assert.deepEqual(ROOM_VIEWS, {room: {position: [0, 1.44, -.32], target: [0, 1.29, -2.77], yawRange: Infinity}});
});

test('index.html hat keine Ansichtsknöpfe und keinen Zurück-Knopf für den Standort', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /data-view|back-btn/);
});
