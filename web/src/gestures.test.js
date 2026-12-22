import test from 'node:test';
import assert from 'node:assert/strict';
import {zoneFor, classifyRelease, startsDrag, SWIPE_ZONE_FROM, MIN_DX, DOMINANCE} from './gestures.js';

test('Zonen: unteres Drittel wischt, oben bleibt Umsehen', () => {
  assert.equal(SWIPE_ZONE_FROM, 2 / 3);
  assert.equal(zoneFor(100, 844), 'look');
  assert.equal(zoneFor(500, 844), 'look');
  assert.equal(zoneFor(600, 844), 'swipe');
  assert.equal(zoneFor(843, 844), 'swipe');
});

test('Wischen: deutliche waagrechte Strecke, nach links = nächster, nach rechts = voriger Platz', () => {
  assert.equal(classifyRelease({dx: -120, dy: 6, dt: 200}), 'next');
  assert.equal(classifyRelease({dx: 120, dy: -6, dt: 200}), 'prev');
});

test('Kein Wischen: zu kurz, zu schräg, zu langsam und kurz, Tippen', () => {
  assert.equal(classifyRelease({dx: -30, dy: 0, dt: 80}), null, 'zu kurz');
  assert.equal(classifyRelease({dx: -100, dy: 90, dt: 150}), null, 'zu schräg');
  assert.equal(classifyRelease({dx: -70, dy: 0, dt: 900}), null, 'langsam und kurz');
  assert.equal(classifyRelease({dx: 2, dy: 3, dt: 60}), null, 'Tippen');
  assert.equal(classifyRelease({dx: -60, dy: 70, dt: 100}), null, 'senkrecht dominiert');
});

test('Schnelles kurzes Wischen zählt ab der Mindeststrecke, langes langsames ab 120 px', () => {
  assert.equal(classifyRelease({dx: -MIN_DX, dy: 0, dt: 100}), 'next');
  assert.equal(classifyRelease({dx: -(MIN_DX - 1), dy: 0, dt: 100}), null);
  assert.equal(classifyRelease({dx: -130, dy: 0, dt: 1200}), 'next', 'lange Strecke trotz Langsamkeit');
});

test('Schwellen sind sinnvoll gewählt', () => {
  assert.ok(MIN_DX >= 40 && MIN_DX <= 80);
  assert.ok(DOMINANCE >= 1.5 && DOMINANCE <= 2.5);
});

test('D: senkrechtes Wischen im unteren Drittel wechselt den Platz', () => {
  assert.equal(classifyRelease({dx: 0, dy: -80, dt: 150}), 'next', 'nach oben');
  assert.equal(classifyRelease({dx: 5, dy: 80, dt: 150}), 'prev', 'nach unten');
  assert.equal(classifyRelease({dx: 40, dy: -50, dt: 150}), null, 'schräg');
  assert.equal(classifyRelease({dx: 0, dy: -30, dt: 150}), null, 'zu kurz');
  assert.equal(classifyRelease({dx: -80, dy: 0, dt: 150}), 'next', 'waagrecht unverändert');
});

// Finger und Stift ziehen auf jedem Gerät (iPad, Handy); die Maus nur mit der linken Taste (rechte Taste: Kontextmenü).
test('startsDrag: Touch und Stift immer, Maus nur links', () => {
  assert.equal(startsDrag({pointerType: 'touch', button: 0}), true);
  assert.equal(startsDrag({pointerType: 'pen', button: 0}), true);
  assert.equal(startsDrag({pointerType: 'mouse', button: 0}), true);
  assert.equal(startsDrag({pointerType: 'mouse', button: 2}), false);
});
