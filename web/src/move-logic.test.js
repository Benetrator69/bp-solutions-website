import test from 'node:test';
import assert from 'node:assert/strict';
import {HEIGHT, clampHeight, heightRange, wheelHeight, keyAction, decayVelocity, twoFingerKind, TWO_FINGER, startInertia, INERTIA_TAU, heldWalk, KEY_WALK_STEP, KEY_WALK_SPEED, HOLD_AFTER_MS} from './move-logic.js';

test('Höhe: 1,10 bis 1,75 m; am Handy relativ zur Grundhöhe des Platzes', () => {
  assert.deepEqual(HEIGHT, {min: 1.10, max: 1.75, phoneSpan: 0.3});
  assert.equal(clampHeight(2, heightRange({phone: false, base: 1.42})), 1.75);
  assert.equal(clampHeight(0.5, heightRange({phone: false, base: 1.42})), 1.10);
  assert.deepEqual(heightRange({phone: true, base: 1.3}), {min: 1.10, max: 1.6});
  assert.deepEqual(heightRange({phone: true, base: 1.45}), {min: 1.15, max: 1.75});
});

test('Mausrad: Höhe begrenzt, vor = negatives deltaY', () => {
  assert.ok(wheelHeight(-100, 0) > 0 && Math.abs(wheelHeight(-100000, 0)) <= 0.08);
});

test('Tasten: gehen, seitlich, Höhe, heranholen, zurücksetzen, Hilfe; nichts in Eingabefeldern', () => {
  const k = key => keyAction({key});
  assert.deepEqual(k('ArrowUp'), {walk: 1}); assert.deepEqual(k('w'), {walk: 1}); assert.deepEqual(k('S'), {walk: -1}); assert.deepEqual(k('ArrowDown'), {walk: -1});
  assert.equal(k('ArrowLeft'), null); assert.equal(k('d'), null);
  assert.deepEqual(k('PageUp'), {height: 1}); assert.deepEqual(k('q'), {height: -1}); assert.deepEqual(k('E'), {height: 1}); assert.deepEqual(k('PageDown'), {height: -1});
  assert.deepEqual(k('+'), {zoom: 1}); assert.deepEqual(k('-'), {zoom: -1});
  assert.deepEqual(k('0'), {reset: true});
  assert.deepEqual(k('?'), {help: true}); assert.deepEqual(k('h'), {help: true});
  assert.equal(keyAction({key: 'w', inField: true}), null);
  assert.equal(keyAction({key: 'w', ctrlKey: true}), null);
  assert.equal(keyAction({key: 'x'}), null);
});

test('Trägheit: klingt sanft ab, bei reduzierter Bewegung sofort null', () => {
  const v = decayVelocity(1, 16, false);
  assert.ok(v < 1 && v > 0.7);
  assert.equal(decayVelocity(1, 16, true), 0);
  assert.equal(decayVelocity(0.00001, 16, false), 0, 'unter der Schwelle: aus');
});

test('zwei Finger: Spreizen gegen senkrechtes Verschieben (Höhe); unentschieden bis zur Schwelle', () => {
  assert.equal(twoFingerKind({spread: 4, dx: 2, dy: 3}), null, 'zu wenig Bewegung');
  assert.equal(twoFingerKind({spread: 40, dx: 2, dy: 10}), 'pinch');
  assert.equal(twoFingerKind({spread: 6, dx: 3, dy: 40}), 'height');
  assert.equal(twoFingerKind({spread: 20, dx: 2, dy: 22}), 'pinch', 'im Zweifel heranholen');
  assert.ok(TWO_FINGER.decide >= 10 && TWO_FINGER.decide <= 24);
});

test('Trägheit sanft: Startgeschwindigkeit begrenzt, gesamter Nachlauf höchstens ca. 0,3 rad', () => {
  assert.equal(startInertia(0.5), startInertia(10));
  assert.equal(startInertia(-0.5), -startInertia(0.5));
  assert.equal(startInertia(0.0004), 0.0004);
  assert.ok(Math.abs(startInertia(1)) * INERTIA_TAU <= 0.3 + 1e-9);
});

test('D: Pfeiltasten gehen nur vor und zurück', () => {
  assert.deepEqual(keyAction({key: 'ArrowUp'}), {walk: 1});
  assert.deepEqual(keyAction({key: 'w'}), {walk: 1});
  assert.deepEqual(keyAction({key: 'ArrowDown'}), {walk: -1});
  for (const key of ['ArrowLeft', 'a', 'ArrowRight', 'D']) assert.equal(keyAction({key}), null, `${key}: kein seitliches Gehen (07.12.)`);
  assert.equal(keyAction({key: 'ArrowUp', inField: true}), null);
});
test('D: kurzer Druck 0,12 m, Halten 1,2 m/s erst nach 150 ms', () => {
  assert.equal(KEY_WALK_STEP, 0.12);
  assert.equal(heldWalk(100, 16), 0);
  assert.ok(Math.abs(heldWalk(400, 1000) - KEY_WALK_SPEED) < 1e-9);
  assert.ok(Math.abs(heldWalk(HOLD_AFTER_MS, 16) - 1.2 * 0.016) < 1e-9);
});
test('D: Nachlauf kürzer', () => assert.equal(INERTIA_TAU, 60));
