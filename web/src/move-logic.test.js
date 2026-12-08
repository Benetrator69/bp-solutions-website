import test from 'node:test';
import assert from 'node:assert/strict';
import {keyAction} from './move-logic.js';

test('Tasten: nur heranholen, zurücksetzen, Hilfe; keine Bewegung; nichts in Eingabefeldern', () => {
  const k = key => keyAction({key});
  assert.deepEqual(k('+'), {zoom: 1}); assert.deepEqual(k('-'), {zoom: -1});
  assert.deepEqual(k('0'), {reset: true});
  assert.deepEqual(k('?'), {help: true}); assert.deepEqual(k('h'), {help: true});
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'q', 'e', 'PageUp', 'PageDown']) assert.equal(k(key), null, key);
  assert.equal(keyAction({key: '+', inField: true}), null);
  assert.equal(keyAction({key: '+', ctrlKey: true}), null);
});
