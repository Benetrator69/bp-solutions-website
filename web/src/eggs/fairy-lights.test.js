import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES, nextMode, bulbColor, modeName} from './fairy-lights.js';

test('Reihenfolge: warmweiß, bernstein, türkis, magenta, bunt, dann wieder warmweiß', () => {
  assert.deepEqual(MODES.map(m => m.id), ['warm', 'amber', 'teal', 'magenta', 'mixed']);
  let i = 0; const seen = [];
  for (let k = 0; k < 6; k++) { seen.push(MODES[i].id); i = nextMode(i); }
  assert.deepEqual(seen, ['warm', 'amber', 'teal', 'magenta', 'mixed', 'warm']);
  assert.equal(nextMode(4), 0);
});

test('Farben: einfarbig je Stufe, bunt wechselt von Birne zu Birne, nur gültige Hexwerte', () => {
  for (const id of ['amber', 'teal', 'magenta']) assert.equal(new Set(Array.from({length: 23}, (_, i) => bulbColor(id, i))).size, 1);
  assert.ok(new Set(Array.from({length: 23}, (_, i) => bulbColor('mixed', i))).size >= 4);
  for (const id of ['warm', 'amber', 'teal', 'magenta', 'mixed']) for (let i = 0; i < 23; i++) assert.match(bulbColor(id, i), /^#[0-9A-F]{6}$/i);
});

test('Namen für Bildleser', () => {
  assert.equal(modeName(2), 'türkis');
  for (let i = 0; i < 5; i++) assert.ok(modeName(i).length > 3);
});
