import test from 'node:test';
import assert from 'node:assert/strict';

// Kleiner Ersatz für document (kein DOM im Node-Test): genug für el() aus dom-util.js.
globalThis.document = {createElement: tag => ({tag, attrs: {}, children: [], setAttribute(k, v) { this.attrs[k] = v; }, append(...c) { this.children.push(...c); }})};
const {sheetNodes} = await import('./screen-reading.js');

const entry = (title, type = 'buch', href = null) => ({type, title, author: 'A. Autor', note: 'Kurz und gut.', href});
const alle = nodes => nodes.flatMap(n => [n, ...alle(n.children.filter(c => typeof c === 'object'))]);

test('Zettel: Gruppen „Bücher“ und „Artikel“ mit Titel, Autor und Satz als Text', () => {
  const nodes = sheetNodes({status: 'ok', entries: [entry('<b>Buch</b>'), entry('Artikel', 'artikel', 'https://example.org/a')]});
  assert.deepEqual(nodes.filter(n => n.tag === 'h3').map(n => n.textContent), ['Bücher', 'Artikel']);
  const titel = alle(nodes).filter(n => n.className === 'rl-title');
  assert.deepEqual(titel.map(n => n.textContent), ['<b>Buch</b>', 'Artikel']);   // Markup bleibt Text
  assert.ok(alle(nodes).some(n => n.className === 'rl-by' && n.textContent === 'A. Autor') && alle(nodes).some(n => n.className === 'rl-note' && n.textContent === 'Kurz und gut.'));
});

test('Zettel: Links nur https, neuer Tab, noopener noreferrer; Einträge ohne Link ohne <a>', () => {
  const nodes = sheetNodes({status: 'ok', entries: [entry('Buch'), entry('Artikel', 'artikel', 'https://example.org/a?x=1&y=2')]});
  const links = alle(nodes).filter(n => n.tag === 'a');
  assert.equal(links.length, 1);
  assert.equal(links[0].href, 'https://example.org/a?x=1&y=2');
  assert.deepEqual(links[0].attrs, {target: '_blank', rel: 'noopener noreferrer'});
  assert.equal(alle(nodes).filter(n => n.className === 'rl-title' && n.tag === 'span').length, 1);
});

test('Zettel: unsichere Adressen werden nie zum Link (auch wenn sie am Prüfen vorbei in den Zustand gelangen)', () => {
  for (const href of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,<script>alert(1)</script>', 'http://example.org/', 'https://user:pw@example.org/', '//example.org/', ' https://example.org/', 'vbscript:x', 5, {}, undefined]) {
    const nodes = sheetNodes({status: 'ok', entries: [entry('Artikel', 'artikel', href), entry('Buch', 'buch', href)]});
    assert.equal(alle(nodes).filter(n => n.tag === 'a').length, 0, String(href));
    assert.equal(alle(nodes).filter(n => n.href !== undefined).length, 0, String(href));
  }
});

test('Zettel: Rückfälle „Wird geladen …“ und „Die Leseliste folgt.“', () => {
  for (const status of ['idle', 'loading']) assert.equal(sheetNodes({status, entries: []})[0].textContent, 'Wird geladen …');
  for (const state of [{status: 'ok', entries: []}, {status: 'failed', entries: []}]) {
    const nodes = sheetNodes(state);
    assert.equal(nodes.length, 1);
    assert.equal(nodes[0].textContent, 'Die Leseliste folgt.');
  }
});

test('Paket K: Leseliste erscheint wie der Lebenslauf (gleiche Verzögerung, gleiche Bewegung)', async () => {
  const {readFileSync} = await import('node:fs');
  const {createReadingScreen} = await import('./screen-reading.js');
  const {SLIDE_DELAY_MS} = await import('./object-view.js');
  assert.equal(SLIDE_DELAY_MS, 1000);
  assert.equal(createReadingScreen().delay, SLIDE_DELAY_MS);
  assert.match(readFileSync(new URL('./screen-cv.js', import.meta.url), 'utf8'), /delay: SLIDE_DELAY_MS/);
  const screens = readFileSync(new URL('./screens.js', import.meta.url), 'utf8');
  assert.match(screens, /\[4, 'interactive_cv_book'\], \[5, 'interactive_reading_list'\]/);
});
