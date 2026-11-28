import test from 'node:test';
import assert from 'node:assert/strict';
import {READING_LIST, ARTICLES, spineText, isPlaceholder, safeLink, readingSheet} from './reading-list.js';

test('Leseliste: vier bis fünf neutrale Platzhalter-Bücher, austauschbar', () => {
  assert.ok(READING_LIST.length >= 4 && READING_LIST.length <= 5);
  for (const book of READING_LIST) {
    assert.ok(book.title && book.author && book.note !== undefined);
    assert.match(book.color, /^#[0-9A-F]{6}$/);
  }
  assert.equal(spineText(READING_LIST[0]), `${READING_LIST[0].title} · ${READING_LIST[0].author}`);
});

test('Rückentext kurz genug für einen Buchrücken', () => {
  for (const book of READING_LIST) assert.ok(spineText(book).length <= 32, spineText(book));
});

test('Artikel: Platzhalter mit Titel und Quelle', () => {
  assert.ok(ARTICLES.length >= 1);
  for (const a of ARTICLES) { assert.ok(a.title && a.source); assert.equal(isPlaceholder(a), true); }
});

test('Platzhalter erkennen: „Titel n“ und „Artikel n“', () => {
  assert.equal(isPlaceholder({title: 'Titel 3'}), true);
  assert.equal(isPlaceholder({title: 'Artikel 2'}), true);
  assert.equal(isPlaceholder({title: 'Die Känguru-Chroniken'}), false);
  assert.equal(isPlaceholder({title: 'Artikel über Zinsen'}), false);
});

test('Links nur mit https, alles andere fällt weg', () => {
  assert.equal(safeLink('https://example.org/a?b=1'), 'https://example.org/a?b=1');
  for (const bad of ['http://example.org', 'javascript:alert(1)', 'data:text/html,x', '//example.org', '/intern', '', null, undefined, 'https://', 'ftp://x.y']) {
    assert.equal(safeLink(bad), null, String(bad));
  }
});

test('Zettel: nur Platzhalter ergibt „Die Leseliste folgt.“', () => {
  assert.deepEqual(readingSheet({books: READING_LIST, articles: ARTICLES}), {pending: true, text: 'Die Leseliste folgt.', books: [], articles: []});
  assert.equal(readingSheet().pending, true, 'heutige Liste besteht nur aus Platzhaltern');
  assert.equal(readingSheet({books: [], articles: []}).pending, true);
});

test('Zettel: echte Einträge mit Abschnitten Bücher und Artikel; Platzhalter bleiben markiert', () => {
  const sheet = readingSheet({
    books: [{title: 'Titel 1', author: 'A'}, {title: 'Echt', author: 'B', note: 'Gut.'}],
    articles: [{title: 'Ein Text', source: 'Zeitung', url: 'https://example.org/t'}, {title: 'Zweiter', source: 'Blog', url: 'http://unsicher.example'}, {title: 'Artikel 3', source: 'Quelle'}],
  });
  assert.equal(sheet.pending, false);
  assert.deepEqual(sheet.books.map(b => [b.title, b.author, b.note, b.placeholder]), [['Titel 1', 'A', '', true], ['Echt', 'B', 'Gut.', false]]);
  assert.deepEqual(sheet.articles.map(a => [a.title, a.source, a.href, a.placeholder]), [['Ein Text', 'Zeitung', 'https://example.org/t', false], ['Zweiter', 'Blog', null, false], ['Artikel 3', 'Quelle', null, true]]);
});

test('Zettel: ein leerer Abschnitt entfällt', () => {
  const sheet = readingSheet({books: [{title: 'Echt', author: 'B'}], articles: []});
  assert.equal(sheet.pending, false);
  assert.equal(sheet.articles.length, 0);
  assert.equal(sheet.books.length, 1);
});
