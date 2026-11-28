import test from 'node:test';
import assert from 'node:assert/strict';
import {istWechselLink, wechselDauer, WECHSEL_TEXT, RAUM_TEXT, WECHSEL_SCHLUESSEL, BLENDE_MS} from './seitenwechsel.js';

const BASE = 'https://www.bp-solutions.at/';

test('Links zur schlichten Version werden erkannt, auch absolut und mit Unterseite', () => {
  for (const href of ['/start/', 'https://www.bp-solutions.at/start/', '/start/#inhalt', '/start/?x=1']) {
    assert.ok(istWechselLink(href, BASE, '/start/'), href);
  }
});

test('andere Links, fremde Seiten und neue Tabs werden nicht abgefangen', () => {
  for (const href of ['/projekte/', '/impressum/', 'https://example.com/start/', 'mailto:a@b.at', '#start', '']) {
    assert.ok(!istWechselLink(href, BASE, '/start/'), href);
  }
  assert.ok(!istWechselLink('/start/', BASE, '/start/', {metaKey: true}), 'Cmd-Klick öffnet neuen Tab');
  assert.ok(!istWechselLink('/start/', BASE, '/start/', {ctrlKey: true}));
  assert.ok(!istWechselLink('/start/', BASE, '/start/', {button: 1}), 'Mittelklick');
  assert.ok(!istWechselLink('/start/', BASE, '/start/', {target: '_blank'}));
});

test('Blende ist kurz, bei „Bewegung reduzieren“ praktisch sofort', () => {
  assert.equal(wechselDauer(false), BLENDE_MS);
  assert.ok(BLENDE_MS >= 300 && BLENDE_MS <= 600);
  assert.ok(wechselDauer(true) <= 50);
});

test('Text und Schlüssel sind festgelegt (die schlichte Version liest denselben Schlüssel)', () => {
  assert.equal(WECHSEL_TEXT, 'Schlichte Version wird geladen …');
  assert.equal(WECHSEL_SCHLUESSEL, 'bp-wechsel');
});

test('Rückweg zum Raum: nur die Startadresse „/“ wird abgefangen, nicht die Unterseiten', () => {
  const base = 'https://www.bp-solutions.at/projekte/';
  assert.ok(istWechselLink('/', base, '/'));
  assert.ok(istWechselLink('https://www.bp-solutions.at/', base, '/'));
  for (const href of ['/start/', '/projekte/', '/kontakt/']) assert.ok(!istWechselLink(href, base, '/'), href);
  assert.equal(RAUM_TEXT, 'Arbeitszimmer wird geladen …');
});
