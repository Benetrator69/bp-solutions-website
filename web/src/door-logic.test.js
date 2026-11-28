import test from 'node:test';
import assert from 'node:assert/strict';
import {doorWants, DOOR, doorAngle} from './door-logic.js';

const door = {x: 0.6, z: 2.6};
test('Tür öffnet nahe (< 0,9 m) und mit Blick grob zur Tür', () => {
  assert.equal(doorWants({cam: {x: 0.6, z: 1.9}, yaw: Math.PI, door, open: false}), true);    // yaw π blickt nach +z
  assert.equal(doorWants({cam: {x: 0.6, z: 1.9}, yaw: 0, door, open: false}), false, 'Rücken zur Tür');
  assert.equal(doorWants({cam: {x: 0.6, z: 1.2}, yaw: Math.PI, door, open: false}), false, 'zu weit');
});
test('Hysterese: offen bleibt bis 1,1 m, dann zu', () => {
  assert.equal(doorWants({cam: {x: 0.6, z: 1.6}, yaw: Math.PI, door, open: true}), true);
  assert.equal(doorWants({cam: {x: 0.6, z: 1.4}, yaw: Math.PI, door, open: true}), false);
  assert.equal(doorWants({cam: {x: 0.6, z: 1.6}, yaw: 0, door, open: true}), true, 'beim Umdrehen nahe der Tür nicht sofort zu');
});
test('Winkel: weich bis ca. 25°, bei reduzierter Bewegung keine Drehung', () => {
  assert.equal(DOOR.angle, 25 * Math.PI / 180);
  assert.equal(doorAngle(0, false), 0);
  assert.ok(Math.abs(doorAngle(1, false) - DOOR.angle) < 1e-9);
  assert.ok(doorAngle(0.5, false) > 0 && doorAngle(0.5, false) < DOOR.angle);
  assert.equal(doorAngle(1, true), 0);
});
