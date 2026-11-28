import test from 'node:test';
import assert from 'node:assert/strict';
import {inflate, insideAny, moveWithSlide, boundsFromWalls, CAMERA_RADIUS, OBSTACLE_NAMES} from './collision.js';

const DESK = {minX: -1, maxX: 1, minZ: -2.6, maxZ: -1.8};
const ROOM = {minX: -2, maxX: 2, minZ: -2.5, maxZ: 2.5};
const rects = [DESK];

test('Hindernisse um den Kamera-Radius vergrößert; Innen-Test', () => {
  const r = inflate(DESK, 0.2);
  assert.deepEqual(r, {minX: -1.2, maxX: 1.2, minZ: -2.8, maxZ: -1.6});
  assert.equal(insideAny({x: 0, z: -1.7}, [r]), true);
  assert.equal(insideAny({x: 0, z: -1.5}, [r]), false);
  assert.ok(CAMERA_RADIUS >= 0.15 && CAMERA_RADIUS <= 0.35);
});

test('freie Bewegung bleibt unverändert', () => {
  assert.deepEqual(moveWithSlide({x: 0, z: 0}, {x: 0.3, z: 0.2}, rects, ROOM), {x: 0.3, z: 0.2});
});

test('kein Weg durch den Schreibtisch: Halt an der Kante', () => {
  const p = moveWithSlide({x: 0, z: -1.0}, {x: 0, z: -2.2}, rects, ROOM);
  assert.ok(p.z >= DESK.maxZ - 1e-9, `${p.z}`);
  assert.ok(Math.abs(p.x) < 1e-9);
});

test('Gleiten an der Kante: schräg gegen den Tisch bewegt sich seitlich weiter', () => {
  const p = moveWithSlide({x: 0, z: -1.7}, {x: 0.5, z: -2.2}, rects, ROOM);
  assert.ok(p.x > 0.45, `x ${p.x}`);
  assert.ok(p.z >= DESK.maxZ - 1e-9);
});

test('Ecken: um die Tischecke herum ohne Hängenbleiben, nicht hinein', () => {
  const p = moveWithSlide({x: 1.3, z: -1.7}, {x: 0.9, z: -2.3}, rects, ROOM);
  assert.equal(insideAny(p, rects), false);
  assert.ok(p.z <= -1.7 + 1e-9);
});

test('kein Durchtunneln bei großen Schritten', () => {
  const p = moveWithSlide({x: 0, z: -1.0}, {x: 0, z: -3.5}, rects, ROOM);
  assert.ok(p.z >= DESK.maxZ - 1e-9, `${p.z}`);
  const q = moveWithSlide({x: -3, z: -2.2}, {x: 3, z: -2.2}, [{minX: -0.1, maxX: 0.1, minZ: -3, maxZ: -1}], {minX: -5, maxX: 5, minZ: -5, maxZ: 5});
  assert.ok(q.x <= -0.1 + 1e-9, `${q.x}`);
});

test('Wände: nie aus dem Raum, an der Wand entlang gleiten', () => {
  const p = moveWithSlide({x: 1.9, z: 0}, {x: 2.6, z: 0.4}, [], ROOM);
  assert.ok(p.x <= ROOM.maxX + 1e-9 && Math.abs(p.z - 0.4) < 1e-9);
});

test('Raumgrenzen aus den Wänden, mit Abstand', () => {
  const b = boundsFromWalls({left: {maxX: -2.1}, right: {minX: 2.1}, back: {maxZ: -2.6}, front: {minZ: 2.6}}, 0.25);
  assert.deepEqual(b, {minX: -1.85, maxX: 1.85, minZ: -2.35, maxZ: 2.35});
});

test('Liste der Hindernisse nach Namen im GLB', () => {
  for (const n of ['desk', 'chair', 'shelf_body', 'drawers', 'reading_bench']) assert.ok(OBSTACLE_NAMES.includes(n), n);
});

test('wer schon in einem Hindernis steht (Startpunkt), kommt heraus statt festzustecken', () => {
  const p = moveWithSlide({x: 0, z: -2.0}, {x: 0, z: -1.2}, rects, ROOM);
  assert.ok(Math.abs(p.z + 1.2) < 1e-9);
  const q = moveWithSlide({x: 0, z: -2.0}, {x: 0, z: -2.4}, rects, ROOM);
  assert.ok(q.z >= -2.0 - 1e-9, 'nicht tiefer hinein');
});
