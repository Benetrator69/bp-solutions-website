import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atmoTarget, atmoGain, ATMO_GAIN, DUCK, FADE_IN_S, CROSSFADE_S, initialMuted, muteStep} from './atmo-logic.js';

test('Wetter → Atmo: nur Regen prasselt (Wind entfällt, Benedikt 07.12.), Schnee still; ohne Foto-Ausblick immer still', () => {
  assert.equal(atmoTarget('regen', true), 'regen');
  for (const k of ['klar', 'bewoelkt', 'nebel', 'schnee']) assert.equal(atmoTarget(k, true), null, k);
  assert.equal(atmoTarget('regen', false), null);
  assert.deepEqual([FADE_IN_S, CROSSFADE_S], [2, 4]);
});

test('Lautstärke: leiser als die Beats (0,7), mit Musik um ein Drittel leiser, stumm/verborgen 0', () => {
  for (const t of ['regen']) assert.ok(ATMO_GAIN[t] > 0 && ATMO_GAIN[t] < 0.7 / 2, t);
  assert.equal(DUCK, 2 / 3);
  assert.equal(atmoGain('regen', {music: true}), ATMO_GAIN.regen * DUCK);
  assert.equal(atmoGain('regen', {muted: true}), 0);
  assert.equal(atmoGain('regen', {hidden: true}), 0);
  assert.deepEqual(Object.keys(ATMO_GAIN), ['regen']);
  assert.equal(atmoGain(null), 0);
});

test('Knopf: reduced-motion startet stumm; Stumm merkt sich laufende Musik und spielt sie danach weiter', () => {
  assert.equal(initialMuted(true), true);
  assert.equal(initialMuted(false), false);
  const aus = muteStep({muted: false, resume: false}, true);
  assert.deepEqual(aus, {muted: true, resume: true, play: false});
  assert.deepEqual(muteStep(aus, false), {muted: false, resume: false, play: true});
  assert.deepEqual(muteStep({muted: false, resume: false}, false), {muted: true, resume: false, play: false});
});

test('Atmo hält nie den ganzen Kontext an (Musik läuft durch denselben Kontext)', () => {
  for (const f of ['atmo.js', 'sound.js', 'beats-player.js', 'main.js']) assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'), /\.suspend\(/, f);
});

test('Lautsprecher-Knopf im HTML: eigener Knopf mit aria-pressed, ohne Speicher', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<button type="button" id="sound-toggle" class="sound-toggle" aria-pressed="[a-z]+">/);
  const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main.split('sound-toggle')[1] ?? '', /localStorage|document\.cookie/);
});

test('Handy-Nahansicht: Ton-Knopf nur als Symbol (Text bleibt für Screenreader), sonst überdeckt er „Datenschutz“', () => {
  const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8').replace(/\s+/g, '');
  const m = css.match(/@media\(max-width:650px\)\{body\.monitor-focused\.sound-toggle>span\{([^}]*)\}/);
  assert.ok(m, 'Regel fehlt');
  assert.match(m[1], /position:absolute/);
  assert.match(m[1], /clip:rect\(0,?0,?0,?0\)/);
  assert.doesNotMatch(m[1], /display:none/);
});
