import test from 'node:test';
import assert from 'node:assert/strict';
import {shortenY, CURTAIN_GAP, isCurtain, isSill} from './curtains.js';

// Werte aus room_rect_baked.glb: Vorhangfalten von y 0,766 bis 2,26, Oberkante der Fensterbank bei ca. 0,88.
const OBEN = 2.26, UNTEN = 0.766, BANK = 0.88;
const nah = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} statt ${b}`);

test('Oberkante bleibt an der Schiene', () => {
  nah(shortenY(OBEN, OBEN, UNTEN, BANK + CURTAIN_GAP), OBEN, 'oben');
});

test('Unterkante endet knapp über der Fensterbank', () => {
  nah(shortenY(UNTEN, OBEN, UNTEN, BANK + CURTAIN_GAP), BANK + CURTAIN_GAP, 'unten');
  assert.ok(CURTAIN_GAP > 0 && CURTAIN_GAP <= 0.02, 'Abstand ca. 1 cm');
});

test('Falten dazwischen werden gleichmäßig gestaucht (Reihenfolge bleibt)', () => {
  const ziel = BANK + CURTAIN_GAP;
  const a = shortenY(1.2, OBEN, UNTEN, ziel), b = shortenY(1.8, OBEN, UNTEN, ziel);
  assert.ok(a < b && a > ziel && b < OBEN);
});

test('ist der Vorhang schon kurz genug, bleibt er unverändert', () => {
  nah(shortenY(1.0, OBEN, 1.0, 0.9), 1.0, 'unverändert');
});

test('erkennt alle Vorhänge und Fensterbänke, auch mit den von Three.js gekürzten Namen', () => {
  for (const n of ['curtain_fold', 'curtain_fold.001', 'curtain_fold001', 'curtain_fold003']) assert.ok(isCurtain(n), n);
  for (const n of ['curtain_tie', 'curtain_rail', 'curtain_rail001']) assert.ok(!isCurtain(n), n);
  for (const n of ['sill', 'sill.001', 'sill001']) assert.ok(isSill(n), n);
  assert.ok(!isSill('plant_sill'));
});
