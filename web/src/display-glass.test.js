import test from 'node:test';
import assert from 'node:assert/strict';
import {displayLevel, glassStrength, spillLevel, DISPLAY} from './display-glass.js';
import {roomTime} from './time.js';

const at = h => roomTime(new Date(2026, 10, 22, h, 0, 0));

test('Helligkeit der Displays: tagsüber gedämpft (nicht heller als eine Wand im Licht), nachts voll leuchtend', () => {
  assert.ok(displayLevel(at(13)) <= DISPLAY.day + 1e-9 && displayLevel(at(13)) >= DISPLAY.day - 0.02);
  assert.equal(displayLevel(at(23)), DISPLAY.night);
  assert.ok(DISPLAY.day < 0.8 && DISPLAY.night === 1);
  assert.ok(displayLevel(at(18)) > displayLevel(at(13)) && displayLevel(at(18)) < displayLevel(at(23)), 'Abend dazwischen');
});

test('Glas: Spiegelung tagsüber deutlicher als nachts, immer dezent', () => {
  assert.ok(glassStrength(at(13)) > glassStrength(at(23)));
  for (const h of [0, 7, 13, 19, 23]) assert.ok(glassStrength(at(h)) > 0 && glassStrength(at(h)) <= 0.16, String(h));
});

test('Lichtschein auf dem Tisch: tagsüber aus, nachts sehr schwach', () => {
  assert.equal(spillLevel(at(13)), 0);
  assert.ok(spillLevel(at(23)) > 0 && spillLevel(at(23)) <= 0.35);
  assert.ok(spillLevel(at(19)) <= spillLevel(at(23)));
});

test('Werte ändern sich stetig (keine Sprünge zwischen benachbarten Minuten)', () => {
  let prev = null;
  for (let m = 0; m < 24 * 60; m += 5) {
    const s = roomTime(new Date(2026, 10, 22, 0, m, 0)), v = [displayLevel(s), glassStrength(s), spillLevel(s)];
    if (prev) v.forEach((x, i) => assert.ok(Math.abs(x - prev[i]) < 0.05, `${m}: ${x} vs ${prev[i]}`));
    prev = v;
  }
});
