import test from 'node:test';
import assert from 'node:assert/strict';
import {wavePoints, waveRect, WAVE_POINTS} from './beats-view.js';

test('Welle: verdichtet auf WAVE_POINTS, Ränder laufen aus, ohne Daten flach', () => {
  const flat = wavePoints(null);
  assert.equal(flat.length, WAVE_POINTS);
  assert.ok(flat.every(v => v === 0));
  const w = wavePoints(new Float32Array(2048).fill(0.5));
  assert.equal(w[0], 0);
  assert.ok(Math.abs(w.at(-1)) < 1e-6);
  assert.ok(Math.abs(w[WAVE_POINTS >> 1] - 0.5) < 0.01);
});

test('Wellenbereich liegt im Player und lässt Titel und Bedienung frei', () => {
  const r = {x: 12, y: 110, w: 1256, h: 546}, b = waveRect(r);
  assert.ok(b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w);
  assert.ok(b.y + b.h <= r.y + r.h * 0.6, 'Titel darunter bleibt frei');
});
