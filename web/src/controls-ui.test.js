import test from 'node:test';
import assert from 'node:assert/strict';
import {idleHint} from './controls-ui.js';

// Kleines Ersatz-Dokument: Klassenliste am body, Ereignisse zum Mitschreiben, Eingaben auslösbar.
function fakeDoc() {
  const classes = new Set(), listeners = {}, events = [];
  return {
    events, classes,
    body: {classList: {add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c)}},
    addEventListener: (t, fn) => { (listeners[t] ??= []).push(fn); },
    dispatchEvent: e => { events.push(e.type); },
    fire: t => (listeners[t] ?? []).forEach(fn => fn({type: t})),
  };
}

test('D: Hinweis kommt nach 20 s ohne Eingabe wieder, in jeder Ansicht, Eingabe setzt zurück', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const doc = fakeDoc(); doc.classes.add('closeup');   // z. B. Ansicht Schreibtisch: kein Hindernis mehr
  idleHint({doc, blocked: () => false});
  t.mock.timers.tick(19999); assert.equal(doc.classes.has('hint-again'), false);
  t.mock.timers.tick(1); assert.equal(doc.classes.has('hint-again'), true);
  assert.deepEqual(doc.events, ['room:hint', 'room:tour']);
  doc.fire('keydown'); assert.equal(doc.classes.has('hint-again'), false);
  t.mock.timers.tick(10000); doc.fire('pointerdown'); t.mock.timers.tick(19999);
  assert.equal(doc.events.length, 2, 'Eingabe startet die 20 s neu');
});
test('D: bei offener Steuerungskarte kein Hinweis', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const doc = fakeDoc(); let open = true;
  idleHint({doc, blocked: () => open});
  t.mock.timers.tick(20000); assert.equal(doc.classes.has('hint-again'), false);
  open = false; t.mock.timers.tick(20000); assert.equal(doc.classes.has('hint-again'), true);
});
