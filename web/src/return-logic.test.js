import test from 'node:test';
import assert from 'node:assert/strict';
import {RETURN, shouldReturn, offSpot} from './return-logic.js';

test('D: Gummiband nur beim Festhängen, nach 1,5 s, nicht bei offener Tür', () => {
  assert.equal(RETURN.afterMs, 1500);
  assert.equal(shouldReturn({stuck: true, idleMs: 1500, doorOpen: false}), true);
  assert.equal(shouldReturn({stuck: true, idleMs: 1499, doorOpen: false}), false);
  assert.equal(shouldReturn({stuck: false, idleMs: 9999, doorOpen: false}), false, 'frei stehen bleibt stehen');
  assert.equal(shouldReturn({stuck: true, idleMs: 9999, doorOpen: true}), false, 'Tür offen');
});
test('D: vom Platz weg ab 0,15 m oder anderer Höhe', () => {
  const spot = {x: 0, y: 1.42, z: 1.1};
  assert.equal(offSpot({x: 0.1, y: 1.42, z: 1.1}, spot), false);
  assert.equal(offSpot({x: 0.16, y: 1.42, z: 1.1}, spot), true);
  assert.equal(offSpot({x: 0, y: 1.5, z: 1.1}, spot), true);
  assert.equal(offSpot({x: 0, y: 1.425, z: 1.1}, spot), false, 'Rundung');
});
