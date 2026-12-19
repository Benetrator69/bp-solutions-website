import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePosts, fetchPosts, featureFirst} from './posts-client.js';

const base = 'https://www.bp-solutions.at/';
const post = (extra = {}) => ({title: 'How I made this', slug: 'how', kind: 'artikel', published_on: '2026-12-08', preview: 'Kurz.', source: '', url: '/blog/how/', ...extra});

test('Einträge: Datum deutsch, Artikel auf eigener Seite, Reihenfolge wie geliefert', () => {
  const r = parsePosts({ok: true, posts: [post(), post({title: 'Zweiter', kind: 'link', url: 'https://example.com/x', source: 'LinkedIn'})]}, base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.items.map(i => i.title), ['How I made this', 'Zweiter']);
  assert.equal(r.items[0].url, 'https://www.bp-solutions.at/blog/how/');
  assert.equal(r.items[0].date, '8. Dezember 2026');
  assert.equal(r.items[1].source, 'LinkedIn');
});
test('Einträge ohne Titel oder mit gefährlicher Adresse fallen weg', () => {
  const r = parsePosts({ok: true, posts: [post({url: 'javascript:alert(1)'}), post({title: ''}), post({url: 'data:text/html,x'}), null]}, base);
  assert.deepEqual(r, {ok: true, items: []});
});
test('falsche Antwort ist ein Fehler, nicht „leer“', () => {
  assert.equal(parsePosts({ok: false}, base).ok, false);
  assert.equal(parsePosts(null, base).ok, false);
});
test('Abruf: ohne Cookies und Referrer, fremde Herkunft nie', async () => {
  let seen;
  const fetchFn = async (url, opt) => { seen = {url, opt}; return {ok: true, headers: {get: () => 'application/json'}, json: async () => ({ok: true, posts: [post()]})}; };
  const r = await fetchPosts({endpoint: 'api/public/posts/', base, fetchFn});
  assert.equal(r.items.length, 1);
  assert.equal(seen.url, `${base}api/public/posts/`);
  assert.equal(seen.opt.credentials, 'omit');
  assert.equal(seen.opt.referrerPolicy, 'no-referrer');
  assert.deepEqual(await fetchPosts({endpoint: 'https://example.com/p', base, fetchFn}), {ok: false, reason: 'herkunft'});
  assert.equal((await fetchPosts({endpoint: 'api/public/posts/', base, fetchFn: async () => ({ok: false})})).ok, false);
});

test('„How I made this“ steht vorn und ist ausgewählt, der Rest behält die Reihenfolge', () => {
  const items = [{title: 'Neu'}, {title: 'Alt'}, {title: 'How I made this'}];
  const r = featureFirst(items);
  assert.deepEqual(r.map(i => i.title), ['How I made this', 'Neu', 'Alt']);
  assert.deepEqual(r.map(i => !!i.selected), [true, false, false]);
  assert.deepEqual(featureFirst([{title: 'A'}]).map(i => !!i.selected), [false]);
});
