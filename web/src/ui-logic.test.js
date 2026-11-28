import test from 'node:test';
import assert from 'node:assert/strict';
import {isInteraction, titleMode, titleAnimates, modelFraction, overallProgress, monotonic, offerSimpleVersion, failureMessage, EXPECTED_MODEL_BYTES, LOADED_ANNOUNCEMENT, viewAnnouncement} from './ui-logic.js';
import {readFileSync} from 'node:fs';

test('Titel: groß bis zur ersten Interaktion, dann klein', () => {
  assert.equal(titleMode(false), 'big');
  assert.equal(titleMode(true), 'small');
});

test('Interaktion: Klick, Ziehen, Taste, Scrollen, Berührung, Ansichtswechsel; reine Zusatztasten nicht', () => {
  for (const type of ['pointerdown', 'wheel', 'touchstart', 'viewchange']) assert.equal(isInteraction({type}), true, type);
  assert.equal(isInteraction({type: 'keydown', key: 'ArrowLeft'}), true);
  assert.equal(isInteraction({type: 'keydown', key: 'Tab'}), true);
  assert.equal(isInteraction({type: 'keydown', key: 'Shift'}), false);
  assert.equal(isInteraction({type: 'keydown', key: 'Meta'}), false);
  assert.equal(isInteraction({type: 'pointermove'}), false);
  assert.equal(isInteraction({type: 'mousemove'}), false);
  assert.equal(isInteraction(null), false);
});

test('Titel bewegt sich bei reduzierter Bewegung nicht', () => {
  assert.equal(titleAnimates(true, false), true);
  assert.equal(titleAnimates(true, true), false);
  assert.equal(titleAnimates(false, false), false);
});

test('Modellfortschritt: bekannte Größe linear, unbekannte oder verfälschte geschätzt und nie voll', () => {
  assert.equal(modelFraction({loaded: 0, total: 100}), 0);
  assert.equal(modelFraction({loaded: 50, total: 100}), 0.5);
  assert.equal(modelFraction({loaded: 100, total: 100}), 1);
  assert.equal(modelFraction({loaded: EXPECTED_MODEL_BYTES / 2, total: 0}), 0.5);
  assert.equal(modelFraction({loaded: 9e9, total: 0}), 0.95);
  assert.ok(modelFraction({loaded: 5e6, total: 4e6}) <= 0.95, 'mehr geladen als angekündigt (gzip)');
  assert.equal(modelFraction(), 0);
});

test('Gesamtfortschritt: gewichtet, steigt mit jeder Phase, 1 erst bei done', () => {
  const a = overallProgress({model: {loaded: 0, total: 0}});
  const b = overallProgress({model: {loaded: 50, total: 100}});
  const c = overallProgress({model: {loaded: 100, total: 100}, light: {done: 1, expected: 2}});
  const d = overallProgress({model: {loaded: 100, total: 100}, light: {done: 2, expected: 2}});
  const e = overallProgress({model: {loaded: 100, total: 100}, light: {done: 2, expected: 2}, compile: true});
  assert.equal(a, 0);
  assert.ok(a < b && b < c && c < d && d < e && e < 1, [a, b, c, d, e].join(' '));
  assert.ok(e <= 0.99);
  assert.equal(overallProgress({done: true}), 1);
});

test('Balken läuft nie rückwärts', () => {
  assert.equal(monotonic(0.6, 0.4), 0.6);
  assert.equal(monotonic(0.4, 0.6), 0.6);
});

test('schlichte Version wird bei Datensparmodus oder 2g angeboten, sonst nicht', () => {
  assert.equal(offerSimpleVersion({saveData: true, effectiveType: '4g'}), true);
  assert.equal(offerSimpleVersion({effectiveType: '2g'}), true);
  assert.equal(offerSimpleVersion({effectiveType: 'slow-2g'}), true);
  assert.equal(offerSimpleVersion({effectiveType: '3g'}), false);
  assert.equal(offerSimpleVersion({effectiveType: '4g', saveData: false}), false);
  assert.equal(offerSimpleVersion(undefined), false);
  assert.equal(offerSimpleVersion({}), false);
});

test('Fehlermeldungen: verständlich, ohne „du“, mit Hinweis auf die schlichte Version', () => {
  const webgl = failureMessage(new Error('Error creating WebGL context.'));
  assert.equal(webgl.kind, 'webgl');
  assert.equal(failureMessage(new Error('Failed to fetch')).kind, 'load');
  assert.equal(failureMessage(null, 'context').kind, 'context');
  for (const m of [webgl, failureMessage(null, 'load'), failureMessage(null, 'context')]) {
    assert.match(m.text, /schlichte Version/);
    assert.doesNotMatch(m.title + m.text, /\b(du|dein\w*|dir)\b/i);
  }
});

test('Bildleser: Ladeende wird angesagt, die Ansage hat einen festen Platz in index.html', () => {
  assert.match(LOADED_ANNOUNCEMENT, /Raum ist geladen/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<p id="load-live" class="sr-only" role="status"><\/p>/);
  assert.match(readFileSync(new URL('./loading-screen.js', import.meta.url), 'utf8'), /#load-live/);
});

test('viewAnnouncement: Ansichtsname mit Präfix, ohne Namen nichts', () => {
  assert.equal(viewAnnouncement('Rückwand'), 'Ansicht: Rückwand');
  assert.equal(viewAnnouncement('  Der Raum '), 'Ansicht: Der Raum');
  assert.equal(viewAnnouncement(''), '');
  assert.equal(viewAnnouncement(undefined), '');
});
