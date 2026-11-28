import test from 'node:test';
import assert from 'node:assert/strict';
import {phoneViewpoint} from './phone-view.js';

test('Nahansicht des schrägen Handys: vor dem Display, entlang der Displaynormale', () => {
  const center = [-.5, 1.0, -2.1], normal = [.17, .37, .91];
  const p = phoneViewpoint(center, normal, false);
  const d = p.map((v, i) => v - center[i]), len = Math.hypot(...d);
  assert.ok(len > .2 && len < .4, `Abstand ${len}`);
  const n = Math.hypot(...normal), cos = d.reduce((s, v, i) => s + v * normal[i], 0) / len / n;
  assert.ok(cos > .98, 'entlang der Normale');
  assert.ok(Math.hypot(...phoneViewpoint(center, normal, true).map((v, i) => v - center[i])) > len, 'schmal: weiter weg');
});

test('Normale zeigt vom Sitzplatz weg: wird umgedreht', () => {
  const p = phoneViewpoint([0, 1, -2], [0, -.4, -.9], false);
  assert.ok(p[2] > -2 && p[1] > 1);
});
