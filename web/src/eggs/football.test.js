import test from 'node:test';
import assert from 'node:assert/strict';
import {ballArc, BALL_DURATION, BALL_HEIGHT} from './football.js';

const samples = Array.from({length: 101}, (_, i) => ballArc(i / 100));

test('Sprung: startet und endet exakt am Platz', () => {
  const a = ballArc(0), z = ballArc(1);
  for (const p of [a, z]) { assert.equal(p.y, 0); assert.ok(Math.abs(p.dx) < 1e-12); assert.ok(Math.abs(p.dz) < 1e-12); }
});

test('Sprung: etwa 25 cm hoch, nie darunter, zwei Hüpfer, 1 Sekunde', () => {
  const peak = Math.max(...samples.map(p => p.y));
  assert.ok(peak >= 0.2 && peak <= 0.25 + 1e-9, String(peak));
  assert.ok(samples.every(p => p.y >= 0));
  let hops = 0; for (let i = 1; i < 100; i++) if (samples[i].y === 0 || (samples[i - 1].y > samples[i].y && samples[i + 1].y > samples[i].y)) hops++;
  assert.ok(hops >= 1, 'Boden zwischen den Hüpfern');
  assert.equal(BALL_DURATION, 1);
  assert.equal(BALL_HEIGHT, 0.25);
});

test('Rollen: nur ein kurzes Stück (höchstens 45 cm) und wieder zurück', () => {
  const reach = Math.max(...samples.map(p => Math.hypot(p.dx, p.dz)));
  assert.ok(reach > 0.1 && reach <= 0.45, String(reach));
});

test('Drehung: Ball dreht beim Rollen, am Ende volle Umdrehungen (Ausgangslage)', () => {
  assert.equal(ballArc(0).spin, 0);
  const end = ballArc(1).spin;
  assert.ok(Math.abs(end / (2 * Math.PI) - Math.round(end / (2 * Math.PI))) < 1e-9);
});

test('Werte außerhalb 0 bis 1 werden begrenzt', () => {
  assert.deepEqual(ballArc(-1), ballArc(0));
  assert.deepEqual(ballArc(2), ballArc(1));
});
