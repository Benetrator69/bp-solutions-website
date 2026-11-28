import test from 'node:test';
import assert from 'node:assert/strict';
import {controlsFor, hintFor} from './controls-help.js';

test('Belegung Computer: sechs Zeilen wie vorgegeben', () => {
  assert.deepEqual(controlsFor('desktop').map(r => r.action), ['Umsehen', 'Gehen', 'Höhe', 'Heranholen', 'Auswählen', 'Zurücksetzen']);
  const r = Object.fromEntries(controlsFor('desktop').map(x => [x.action, x]));
  assert.equal(r.Umsehen.pointer, 'Ziehen mit gedrückter Maus'); assert.equal(r.Umsehen.keys, '← →');
  assert.equal(r.Gehen.pointer, 'Mausrad oder zwei Finger senkrecht'); assert.equal(r.Gehen.keys, '↑ ↓ oder W S');
  assert.equal(r.Höhe.pointer, 'Alt + Mausrad'); assert.equal(r.Höhe.keys, 'Bild↑ Bild↓ oder Q E');
  assert.equal(r.Heranholen.pointer, 'Spreizen oder Umschalt + Mausrad'); assert.equal(r.Heranholen.keys, '+ −');
  assert.equal(r.Auswählen.pointer, 'Klick'); assert.equal(r.Auswählen.keys, 'Tab, Enter');
  assert.equal(r.Zurücksetzen.keys, '0');
});
test('Belegung Handy: vier Gesten', () => {
  assert.deepEqual(controlsFor('touch').map(r => [r.action, r.pointer]), [['Umsehen', 'Ziehen'], ['Heranholen', 'Spreizen'], ['Nächster Platz', 'unten wischen'], ['Höhe', 'zwei Finger senkrecht']]);
});
test('Hinweis beim ersten Besuch: zwei Zeilen je Gerät', () => {
  for (const d of ['desktop', 'touch']) { const h = hintFor(d); assert.equal(h.length, 2); assert.ok(h.every(l => l.length <= 60)); }
});
