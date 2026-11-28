import test from 'node:test';
import assert from 'node:assert/strict';
import {objectViewpoint, bookPose, stepProgress, OBJECT_VIEWS} from './object-view.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);

test('Standpunkt: Abstand zum Objekt, Richtung zum Raum hin, Anhebung', () => {
  const p = objectViewpoint({center: [0, 1, -2], toward: [0, 1, 2], distance: 1, lift: 0.5});
  assert.deepEqual(p.map(v => +v.toFixed(6)), [0, 1.5, -1]);
  const d = objectViewpoint({center: [1, 0, 0], toward: [1, 0, 0], distance: 1});   // Richtung null: Rückfall nach oben-vorn
  assert.ok(d.every(Number.isFinite));
  const q = objectViewpoint({center: [-1.8, .5, -1.3], toward: [0, 1.4, -.4], distance: 1.2});
  const dist = Math.hypot(q[0] + 1.8, q[2] + 1.3);
  assert.ok(dist > 0 && dist <= 1.2 + 1e-9);
});

test('Buchpose: sanfter Verlauf von 0 bis 1, Endwerte exakt', () => {
  assert.deepEqual(bookPose(0, {pull: .2, turn: .6}), {pull: 0, turn: 0});
  const end = bookPose(1, {pull: .2, turn: .6}); near(end.pull, .2); near(end.turn, .6);
  let last = -1; for (let i = 0; i <= 10; i++) { const v = bookPose(i / 10).pull; assert.ok(v >= last); last = v; }
  assert.deepEqual(bookPose(-3), bookPose(0)); assert.deepEqual(bookPose(7), bookPose(1));
});

test('Fortschritt: nähert sich dem Ziel, springt bei reduzierter Bewegung', () => {
  near(stepProgress(0, 1, .1, .5), .2);
  assert.equal(stepProgress(.9, 1, .5, .5), 1);
  near(stepProgress(1, 0, .25, .5), .5);
  assert.equal(stepProgress(0, 1, .01, .5, true), 1);
  assert.equal(stepProgress(1, 0, .01, .5, true), 0);
});

test('Leseliste (Befund E): Blick längs der Fensterbank, Lampe (x 1,78, z -1,64) steht nicht zwischen Kamera und Stapel', () => {
  const v = OBJECT_VIEWS[5], stack = [1.80, .74, -2.00], lamp = [1.78, -1.64];
  assert.equal(v.name, 'interactive_reading_list');
  const p = objectViewpoint({center: stack, toward: v.toward, distance: v.distance, lift: v.lift});
  assert.ok(p[0] < stack[0] - .5, 'Kamera links vom Stapel, nicht vor der Lampe');
  assert.ok(Math.abs(p[2] - stack[2]) < .3, 'Blickrichtung fast parallel zur Wand');
  assert.ok(p[1] - stack[1] >= .6 && p[1] - stack[1] <= .9, 'Anhebung: von schräg oben');
  assert.ok(Math.hypot(p[0] - lamp[0], p[2] - lamp[1]) > .7, 'Abstand zur Lampe');
});
