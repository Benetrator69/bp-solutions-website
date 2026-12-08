import test from 'node:test';
import assert from 'node:assert/strict';
import {GLOW_MATERIALS, glowIntensity} from './glow-rules.js';

test('Leuchtregeln: Lampen glimmen tags leicht, Lichtstreifen und Wandleuchte sind tags aus', () => {
  assert.deepEqual([...GLOW_MATERIALS].sort(), ['bar_glow', 'fairy', 'globe', 'lamp_shade', 'sconce_shade', 'strip_glow']);
  for (const m of ['fairy', 'globe', 'lamp_shade', 'bar_glow']) assert.equal(glowIntensity(m, 0), 0.15, m);   // wie bisher
  assert.equal(glowIntensity('lamp_shade', 1), 0.15 + 1.2);
});

test('Leuchtregeln: Wandleuchte und Lichtstreifen folgen dem gebackenen Licht (Abend + Nacht), nicht erst ab 19 Uhr', async () => {
  const {roomTime} = await import('./time.js');
  const at = h => { const d = new Date(2026, 11, 4, Math.floor(h), Math.round((h % 1) * 60)); return roomTime(d); };
  const sconce = h => glowIntensity('sconce_shade', at(h).lamps, at(h));
  const strip = h => glowIntensity('strip_glow', at(h).lamps, at(h));
  assert.ok(strip(13) < 0.01 && strip(22) > 1, 'Lichtstreifen tags aus, nachts an');
  assert.ok(sconce(13) < 0.01, 'mittags aus');
  assert.ok(sconce(7) < 0.05, 'morgens aus');
  assert.ok(sconce(18.5) > 1, '18:30 schon an, wie das gebackene Abendlicht');
  assert.ok(sconce(22) > 1, 'nachts an');
  assert.equal(glowIntensity('lamp_shade', 1, at(22)), 0.15 + 1.2, 'übrige Lampen unverändert');
});
