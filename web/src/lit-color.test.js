import test from 'node:test';
import assert from 'node:assert/strict';
import {acesFilmic, displayColor, albedoFor, luminance, hexToLinear} from './lit-color.js';

const ratio = c => [c[1] / c[0], c[2] / c[0]];
const WARM = [0.34, 0.215, 0.11];      // Licht an der Rückwand um 13 Uhr (R4, aus Pixeln zurückgerechnet), deutlich orange
const E = 2 ** 0.7;                     // Belichtung der Tagesstimmung

test('ACES wie three 0.180: Grau bleibt grau, Werte zwischen 0 und 1, steigt monoton', () => {
  const g = acesFilmic([0.18, 0.18, 0.18], 1);
  assert.ok(Math.abs(g[0] - g[1]) < 1e-4 && Math.abs(g[1] - g[2]) < 1e-4);
  let last = -1;
  for (const x of [0, 0.001, 0.01, 0.1, 1, 10, 100]) {
    const v = acesFilmic([x, x, x], 1)[0];
    assert.ok(v >= 0 && v <= 1 && v >= last, `${x}: ${v}`); last = v;
  }
  assert.equal(acesFilmic([0, 0, 0], 1)[0], 0);
});

test('Ursache: Rostbraun unter warmem Licht wird mit ACES deutlich röter als der Farbwert', () => {
  const shown = displayColor(hexToLinear('#96502F'), WARM, E);
  const want = [0x96, 0x50, 0x2F].map(v => v / 255);
  assert.ok(ratio(shown)[0] < 0.6 * ratio(want)[0], `G/R ${ratio(shown)[0]} statt ${ratio(want)[0]}`);
});

test('Ausgleich: die errechnete Grundfarbe zeigt den Farbton von Rostbraun bei gleicher Helligkeit', () => {
  const plain = hexToLinear('#96502F');
  const target = luminance(displayColor(plain, WARM, E, true));
  const albedo = albedoFor('#96502F', WARM, E, target);
  // Farbton = Verhältnis der linearen Kanäle (in sRGB verschieben sich die Verhältnisse mit der Helligkeit)
  const shown = displayColor(albedo, WARM, E, true), want = hexToLinear('#96502F');
  for (const k of [0, 1]) assert.ok(Math.abs(ratio(shown)[k] / ratio(want)[k] - 1) < 0.03, `${ratio(shown)} statt ${ratio(want)}`);
  assert.ok(Math.abs(luminance(displayColor(albedo, WARM, E, true)) - target) / target < 0.02);
  for (const v of albedo) assert.ok(v > 0 && v <= 1);
});

test('Neutrales Licht braucht kaum Ausgleich (nur die ACES-Sättigung)', () => {
  const plain = hexToLinear('#96502F');
  const L = [0.5, 0.5, 0.5];
  const albedo = albedoFor('#96502F', L, 1, luminance(displayColor(plain, L, 1, true)));
  assert.ok(ratio(albedo)[0] > ratio(plain)[0] * 0.9 && ratio(albedo)[0] < ratio(plain)[0] * 2.5, `${albedo}`);
});
