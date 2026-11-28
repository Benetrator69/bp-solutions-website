import test from 'node:test';
import assert from 'node:assert/strict';
import {lowerPlan} from './monitor-light.js';

// Werte aus room_rect_baked.glb (lokal im Elternobjekt „desk“, Maßstab 1,28): Leiste, Leuchtstreifen, Stange.
const RAUM = {
  scale: 1.28,
  bar: {y: 1.36, z: 0.24, halfY: 0.011, halfZ: 0.0175},
  light: {y: 1.347},
  stand: {y: 1.05, z: 0.11, halfLen: 0.31, half: 0.01},
};
const nah = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} statt ${b}`);

test('Leiste und Leuchtstreifen sinken um die gewünschte Weltstrecke', () => {
  const p = lowerPlan(RAUM, 0.06);
  nah((RAUM.bar.y - p.bar.y) * RAUM.scale, 0.06, 'Leiste');
  nah((RAUM.light.y - p.light.y) * RAUM.scale, 0.06, 'Leuchtstreifen');
});

test('Stange bleibt unten auf dem Tisch und endet oben auf Höhe der Leiste', () => {
  const p = lowerPlan(RAUM, 0.06);
  const unten = RAUM.stand.y - RAUM.stand.halfLen;
  nah(p.stand.y - RAUM.stand.halfLen * p.stand.scaleY, unten, 'Fuß');
  nah(p.stand.y + RAUM.stand.halfLen * p.stand.scaleY, p.bar.y, 'Oberkante');
});

test('Querarm verbindet Stange und Rückseite der Leiste ohne Lücke', () => {
  const p = lowerPlan(RAUM, 0.06);
  const {arm} = p;
  nah(arm.y, p.bar.y, 'Höhe');
  assert.ok(arm.z - arm.depth / 2 <= RAUM.stand.z - RAUM.stand.half + 1e-9, 'Arm beginnt nicht hinter der Stange');
  assert.ok(arm.z + arm.depth / 2 >= RAUM.bar.z - RAUM.bar.halfZ - 1e-9, 'Arm erreicht die Leiste');
  assert.ok(arm.z + arm.depth / 2 <= RAUM.bar.z + RAUM.bar.halfZ, 'Arm ragt nicht vorn aus der Leiste');
});

test('ohne Absenkung bleibt alles, wie es ist', () => {
  const p = lowerPlan(RAUM, 0);
  nah(p.bar.y, RAUM.bar.y, 'Leiste'); nah(p.stand.scaleY, 1, 'Stange');
});
