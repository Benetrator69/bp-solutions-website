import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Sprunglink zum Raum steht direkt nach der schlichten Version, die bleibt erstes Ziel', () => {
  const links = [...html.matchAll(/<(?:a|button)\b[^>]*>/g)].map(m => m[0]);   // alle Fokusziele, nicht nur Links
  assert.match(links[0], /simple-link/);
  assert.match(links[1], /class="skip-room"/);
  assert.match(links[2], /id="sound-toggle"/);
  assert.match(links[1], /href="#room-canvas"/);
  assert.match(html, /<a class="skip-room"[^>]*>Zum Raum springen<\/a>/);
});

test('Ansage der Ansicht: feste Statusregion ist von Anfang an da', () => {
  assert.match(html, /<p id="view-live" class="sr-only" role="status" aria-live="polite"><\/p>/);
});

// Wunsch des Nutzers (24.11.2026): Beim Teilen steht nur „Homepage von Benedikt Pirker“, ohne Beschreibungstext.
test('Vorschau beim Teilen: nur der Titel „Homepage von Benedikt Pirker“', async () => {
  const {SITE_TITLE} = await import('./site-config.js');
  assert.equal(SITE_TITLE, 'Homepage von Benedikt Pirker');
  assert.match(html, /<title>\{\{SITE_TITLE\}\}<\/title>/);
  assert.match(html, /<meta property="og:title" content="\{\{SITE_TITLE\}\}">/);
  assert.doesNotMatch(html, /name="description"|property="og:description"|name="twitter:description"/);
});

// Design-Kritik 24.11.2026: Im ersten Raumbild steht, wessen Seite das ist.
test('Raum nennt Benedikt Pirker: Zeile über dem Titel, Überschrift für Screenreader vollständig', () => {
  assert.match(html, /<p id="title-by" aria-hidden="true">Benedikt Pirker · KI &amp; Prozessautomatisierung<\/p>/);
  assert.match(html, /<h1 id="title">Arbeitszimmer<span class="sr-only"> von Benedikt Pirker<\/span><\/h1>/);
});
