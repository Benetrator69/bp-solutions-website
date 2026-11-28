import test from 'node:test';
import assert from 'node:assert/strict';
import {globeAngle, GLOBE_TURNS, GLOBE_SECONDS, LABEL_TEXT} from './globe.js';

test('Globus: ein bis zwei Umdrehungen, endet in der Ausgangslage, nie rückwärts', () => {
  assert.ok(GLOBE_TURNS >= 1 && GLOBE_TURNS <= 2);
  assert.equal(globeAngle(0), 0);
  assert.ok(Math.abs(globeAngle(1) - GLOBE_TURNS * 2 * Math.PI) < 1e-9);
  let last = -1; for (let i = 0; i <= 100; i++) { const a = globeAngle(i / 100); assert.ok(a >= last); last = a; }
  assert.ok(GLOBE_SECONDS >= 2 && GLOBE_SECONDS <= 5);
});

test('Globus: sanfter Anlauf und Auslauf', () => {
  assert.ok(globeAngle(0.05) < 0.05 * GLOBE_TURNS * 2 * Math.PI, 'langsam am Anfang');
  assert.ok(globeAngle(0.95) > 0.95 * GLOBE_TURNS * 2 * Math.PI, 'langsam am Ende');
});

test('Etikett', () => { assert.equal(LABEL_TEXT, 'Salzburg'); });
