import test from 'node:test';
import assert from 'node:assert/strict';
import {CHROME_STOPS, STAR_PARTS, applyChrome, chromeTint} from './chrome-matcap.js';

const lum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).reduce((a, v) => a + v, 0) / 3;

test('Chromverlauf: Stopps von 0 bis 1 aufsteigend, dunkles Horizontband in der Mitte, hell oben', () => {
  const at = CHROME_STOPS.map(s => s[0]);
  assert.equal(at[0], 0); assert.equal(at.at(-1), 1);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1]);
  const darkest = CHROME_STOPS.reduce((a, b) => (lum(b[1]) < lum(a[1]) ? b : a));
  assert.ok(darkest[0] > 0.4 && darkest[0] < 0.6, 'Horizont in der Mitte');
  assert.ok(lum(CHROME_STOPS[0][1]) > 200, 'oben hell');
});

test('nur Stern-Teile, ohne Szene-Teile passiert nichts', () => {
  assert.deepEqual(STAR_PARTS, ['bw_star_ring', 'bw_star_points']);
  assert.equal(applyChrome({getObjectByName: () => undefined}), null);
});

test('chromeTint: Tag = 1, dunkler folgt dem Licht, nie unter dem Minimum, nie über 1', () => {
  assert.equal(chromeTint(0.5, 0.5), 1);
  assert.equal(chromeTint(1, 0.5), 1);
  assert.equal(chromeTint(0.25, 0.5, 0.1, 1), 0.5);
  assert.ok(Math.abs(chromeTint(0.25, 0.5, 0.1) - 0.5 ** 1.5) < 1e-12, 'Standard-Exponent 1,5');
  assert.ok(chromeTint(0.222 * 0.5871, 0.5871) < 0.12, 'Nacht deutlich dunkel');
  assert.equal(chromeTint(0, 0.5, 0.1), 0.1);
  assert.equal(chromeTint(0.3, 0), 1, 'ohne Referenz unverändert');
});
