import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {READING_TYPES, READING_MAX, LINK_MAX, SPINE_COLORS, SPINE_TEXT_MAX, safeLink, parseEntry, orderedEntries, parseReadingResponse, spineText, spineBooks, readingSheet} from './reading-list.js';

const raw = (titel, typ = 'buch', mehr = {}) => ({typ, titel, autor: 'A. Autor', grund: 'Kurz und gut.', link: typ === 'artikel' ? 'https://example.org/a' : '', ...mehr});
const entry = (title, type = 'buch', href = type === 'artikel' ? 'https://example.org/a' : null) => ({type, title, author: 'A. Autor', note: 'Kurz und gut.', href});

test('Typen wie im Admin (site/app/leseliste.php): gleiche Schlüssel in gleicher Reihenfolge, kein Status mehr', () => {
  const php = readFileSync(new URL('../../site/app/leseliste.php', import.meta.url), 'utf8');
  const block = /const LESELISTE_TYPEN = \[([^\]]*)\];/.exec(php)?.[1] ?? '';
  assert.deepEqual([...block.matchAll(/'(\w+)' =>/g)].map(m => m[1]), READING_TYPES.map(t => t.key));
  assert.deepEqual(READING_TYPES.map(t => t.label), ['Bücher', 'Artikel']);
  assert.doesNotMatch(readFileSync(new URL('./reading-list.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, ''), /status|lese gerade|gelesen/i);
});

test('Links: nur https, streng', () => {
  assert.equal(safeLink('https://example.org/a?b=1&c=2#x'), 'https://example.org/a?b=1&c=2#x');
  assert.equal(safeLink('https://sub.example.co.at:8443/a%20b'), 'https://sub.example.co.at:8443/a%20b');
  assert.equal(safeLink('https://example.org'), 'https://example.org/');
  assert.equal(safeLink('https://example.org/' + 'a'.repeat(LINK_MAX - 20)), 'https://example.org/' + 'a'.repeat(LINK_MAX - 20));
  for (const bad of ['http://example.org', 'HTTPS://example.org/', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd', '//example.org', '/intern', 'example.org', '', null, undefined, 5, {}, ['https://example.org/'],
    'https://', 'https:///x', 'https://localhost/', 'https://exa mple.org/', 'https://example.org/ a', 'https://example.org/\ta', 'https://example.org/‮a', 'https://example.org/​a', 'https://example.org/ a', 'https://example.org/ä', 'https://bücher.example/',
    'https://user@example.org/', 'https://user:pw@example.org/', 'https://example.org@evil.example/', 'https://example.org/"x', 'https://example.org/<a>', "https://example.org/'x", 'https://example.org/\\a', 'https://-example.org/', 'https://example..org/', 'https://[::1]/', 'https://example.org:99999/', 'https://127.0.0.1/', 'https://999.999.999.999/', 'https://0x7f.1/', 'https://example.org:0/',
    'https://example.org/' + 'a'.repeat(LINK_MAX - 19)]) {
    assert.equal(safeLink(bad), null, String(bad));
  }
});

test('Eintrag prüfen: Typ, Titel, Autor/Quelle, Satz; Länge 80/60/160; keine Steuerzeichen', () => {
  assert.deepEqual(parseEntry(raw('  Deep Work ')), {type: 'buch', title: 'Deep Work', author: 'A. Autor', note: 'Kurz und gut.', href: null});
  assert.deepEqual(parseEntry(raw('Ein Artikel', 'artikel')), {type: 'artikel', title: 'Ein Artikel', author: 'A. Autor', note: 'Kurz und gut.', href: 'https://example.org/a'});
  assert.equal(parseEntry(raw('Buch mit Link', 'buch', {link: 'https://example.org/buch'})).href, 'https://example.org/buch');
  assert.ok(parseEntry(raw('t'.repeat(80), 'buch', {autor: 'a'.repeat(60), grund: 'g'.repeat(160)})));
  assert.ok(parseEntry(raw('t'.repeat(78) + '📚📚', 'buch')), 'Länge in Zeichen wie mb_strlen, nicht in UTF-16-Einheiten');
  assert.equal(parseEntry(raw('t'.repeat(79) + '📚📚', 'buch')), null);
  for (const bad of [raw(''), raw(' '), raw('t'.repeat(81)), raw('T', 'buch', {autor: 'a'.repeat(61)}), raw('T', 'buch', {grund: 'g'.repeat(161)}), raw('T', 'buch', {grund: 'a\nb'}),
    raw('T', 'zeitschrift'), raw('T', 'toString'), raw('T', '__proto__'), raw('T', ['buch']), raw('T', 'buch', {titel: 5}), {titel: 'T', autor: 'A', typ: 'buch'}, {titel: 'T', autor: 'A', grund: 'G', status: 'lese'}, null, 'x', 5]) {
    assert.equal(parseEntry(bad), null, JSON.stringify(bad));
  }
});

test('Eintrag: Artikel brauchen einen sicheren Link, ein vorhandener Link muss sicher sein (auch bei Büchern)', () => {
  for (const link of ['', 'javascript:alert(1)', 'data:text/html,x', 'http://example.org/', 'https://user:pw@example.org/', 5, null]) assert.equal(parseEntry(raw('A', 'artikel', {link})), null, String(link));
  assert.equal(parseEntry(raw('A', 'artikel', {link: undefined})), null);
  for (const link of ['javascript:alert(1)', 'data:text/html,x', 'http://example.org/', 'https://user:pw@example.org/', 5, ['https://example.org/']]) assert.equal(parseEntry(raw('B', 'buch', {link})), null, String(link));
  assert.equal(parseEntry(raw('B', 'buch', {link: null})).href, null);
  assert.equal(parseEntry(raw('B', 'buch', {link: undefined})).href, null);
});

test('Eintrag: Markup bleibt Text (wird erst beim Anzeigen mit textContent gesetzt) und fremde Felder fallen weg', () => {
  const e = parseEntry(raw('<b>T</b>', 'buch', {grund_en: 'Secret', url: 'javascript:alert(1)', status: 'lese'}));
  assert.deepEqual(Object.keys(e), ['type', 'title', 'author', 'note', 'href']);
  assert.equal(e.title, '<b>T</b>');
});

test('Gruppieren: erst Bücher, dann Artikel, innerhalb stabil', () => {
  const out = orderedEntries([entry('A1', 'artikel'), entry('B1'), entry('A2', 'artikel'), entry('B2')]);
  assert.deepEqual(out.map(e => e.title), ['B1', 'B2', 'A1', 'A2']);
});

test('Antwort prüfen: gültige Einträge bleiben, ungültige fallen weg, höchstens 30', () => {
  const r = parseReadingResponse({ok: true, eintraege: [raw('Art', 'artikel'), {titel: ''}, raw('Buch'), raw('Kaputt', 'artikel', {link: 'javascript:alert(1)'})]});
  assert.equal(r.ok, true);
  assert.deepEqual(r.entries.map(e => e.title), ['Buch', 'Art']);
  assert.equal(parseReadingResponse({ok: true, eintraege: Array.from({length: 40}, (_, i) => raw(`T${i}`))}).entries.length, READING_MAX);
  assert.deepEqual(parseReadingResponse({ok: true, eintraege: []}), {ok: true, entries: []});
  for (const bad of [null, undefined, 'x', {}, {ok: false}, {ok: true}, {ok: true, eintraege: 'x'}, {ok: 'true', eintraege: []}]) assert.deepEqual(parseReadingResponse(bad), {ok: false}, JSON.stringify(bad));
});

test('Rückentext „Titel · Autor“, bei Überlänge mit Auslassungszeichen', () => {
  assert.equal(spineText({title: 'Deep Work', author: 'Cal Newport'}), 'Deep Work · Cal Newport');
  const lang = spineText({title: 'T'.repeat(80), author: 'Autor'});
  assert.ok(lang.length <= SPINE_TEXT_MAX && lang.endsWith('…'), lang);
  assert.equal(spineText({title: 'a'.repeat(30), author: 'b'.repeat(11)}).length, SPINE_TEXT_MAX);
  assert.ok(!/[\uD800-\uDBFF]…$/.test(spineText({title: 'a'.repeat(42) + '📚📚', author: 'b'})), 'kein halbes Emoji vor „…“');   // genau 44: nicht gekürzt
});

test('Rücken: die ersten fünf Bücher in Listenreihenfolge (Artikel nie), Farbe nach Stelle im Stapel', () => {
  const liste = orderedEntries([entry('A1', 'artikel'), ...['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'].map(t => entry(t)), entry('A2', 'artikel')]);
  const books = spineBooks(liste);
  assert.deepEqual(books.map(b => b.title), ['B1', 'B2', 'B3', 'B4', 'B5']);
  assert.deepEqual(books.map(b => b.color), SPINE_COLORS);
  assert.ok(books.every(b => b.type === 'buch'));
  assert.deepEqual(spineBooks([entry('A1', 'artikel'), entry('B1')]).map(b => b.title), ['B1']);   // Artikel belegen keinen Rücken
  assert.deepEqual(spineBooks([entry('A1', 'artikel')]), []);
  assert.equal(spineBooks([entry('A'), entry('B')]).length, 2);
  assert.deepEqual(spineBooks([]), []);
  assert.equal(SPINE_COLORS.length, 5);
  for (const c of SPINE_COLORS) assert.match(c, /^#[0-9A-F]{6}$/);
});

test('Zettel: Gruppen Bücher und Artikel, leere entfallen; ohne Einträge „Die Leseliste folgt.“', () => {
  const sheet = readingSheet([entry('B'), entry('A', 'artikel')]);
  assert.equal(sheet.pending, false);
  assert.deepEqual(sheet.groups.map(g => [g.type, g.label, g.items.map(b => b.title)]), [['buch', 'Bücher', ['B']], ['artikel', 'Artikel', ['A']]]);
  assert.deepEqual(readingSheet([entry('A', 'artikel')]).groups.map(g => g.label), ['Artikel']);
  assert.deepEqual(readingSheet([entry('B')]).groups.map(g => g.label), ['Bücher']);
  assert.deepEqual(readingSheet([]), {pending: true, text: 'Die Leseliste folgt.', groups: []});
  assert.equal(readingSheet().pending, true);
});
