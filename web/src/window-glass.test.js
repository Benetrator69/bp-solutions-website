import test from 'node:test';
import assert from 'node:assert/strict';
import {glassHaze, GLASS, dropLevel} from './window-glass.js';

test('Dunst an den unteren Ecken: morgens stärker, tagsüber ein Hauch, nie milchig', () => {
  assert.ok(glassHaze(7) > glassHaze(13));
  assert.ok(glassHaze(13) > 0);
  for (let h = 0; h < 24; h++) assert.ok(glassHaze(h) <= .35, `${h} Uhr`);
});

test('Glas fast durchsichtig: Grunddeckung klein, Spiegelung nur am Rand des Blickwinkels', () => {
  assert.ok(GLASS.baseAlpha <= .05);
  assert.ok(GLASS.fresnelAlpha > GLASS.baseAlpha && GLASS.fresnelAlpha <= .35);
});

// Befund D: Nachts stach der schräge Glanzstreifen im Fensterglas hervor (nichts, was ihn spiegeln könnte).
// Wie beim Displayglas folgt er dem Tageslicht: tagsüber unverändert, nachts deutlich schwächer, stetig.
import {streakLevel} from './window-glass.js';
import {roomTime} from './time.js';
test('Glanzstreifen im Fensterglas: tagsüber unverändert, nachts höchstens ein Drittel, ohne Sprünge', () => {
  const at = (h, m = 0) => roomTime(new Date(2026, 10, 22, h, m, 0));
  assert.equal(streakLevel(at(13)), GLASS.streakAlpha);
  assert.ok(streakLevel(at(23)) <= GLASS.streakAlpha / 3 && streakLevel(at(23)) >= 0);
  assert.ok(streakLevel(at(2)) <= GLASS.streakAlpha / 3);
  let prev = null;
  for (let m = 0; m < 24 * 60; m += 5) { const v = streakLevel(at(0, m)); if (prev !== null) assert.ok(Math.abs(v - prev) < 0.01, String(m)); prev = v; }
});

test('Tropfen nur bei Regen und nicht auf kleinen Touch-Geräten', () => {
  assert.equal(dropLevel('regen', false), 1);
  assert.equal(dropLevel('regen', true), 0);
  for (const k of ['klar', 'bewoelkt', 'schnee', 'nebel']) assert.equal(dropLevel(k, false), 0);
});
