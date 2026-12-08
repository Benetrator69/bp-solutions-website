import test from 'node:test';
import assert from 'node:assert/strict';
import {readingUrl, fetchReading} from './reading-client.js';

const BASE = 'https://www.bp-solutions.at/';
const antwort = (body, {ok = true, type = 'application/json; charset=utf-8'} = {}) => ({ok, headers: {get: n => (n.toLowerCase() === 'content-type' ? type : null)}, json: async () => body});
const gut = {ok: true, eintraege: [{typ: 'buch', titel: 'Deep Work', autor: 'Cal Newport', grund: 'Fokus.', link: ''}]};

test('Adresse: nur gleiche Herkunft, relativ zur Seite', () => {
  assert.equal(readingUrl('api/public/leseliste/', BASE), 'https://www.bp-solutions.at/api/public/leseliste/');
  assert.equal(readingUrl('/api/public/leseliste/', 'http://127.0.0.1:5183/'), 'http://127.0.0.1:5183/api/public/leseliste/');
  for (const bad of ['https://fremd.example/api/', '//fremd.example/x', 'javascript:alert(1)', 'data:text/plain,x', '', null, undefined, 5]) assert.equal(readingUrl(bad, BASE), null, String(bad));
  assert.equal(readingUrl('api/', 'kein url'), null);
});

test('Abruf: GET ohne Cookies und Referrer, gültige Antwort', async () => {
  let call;
  const r = await fetchReading({endpoint: 'api/public/leseliste/', base: BASE, fetchFn: async (url, opts) => { call = {url, opts}; return antwort(gut); }});
  assert.equal(r.ok, true);
  assert.deepEqual(r.entries.map(e => e.title), ['Deep Work']);
  assert.equal(call.url, 'https://www.bp-solutions.at/api/public/leseliste/');
  assert.equal(call.opts.method, 'GET');
  assert.equal(call.opts.credentials, 'omit');
  assert.equal(call.opts.referrerPolicy, 'no-referrer');
});

test('Abruf: jeder Fehler ergibt {ok:false, reason}', async () => {
  const lauf = (fetchFn, extra = {}) => fetchReading({endpoint: 'api/public/leseliste/', base: BASE, fetchFn, ...extra});
  assert.deepEqual(await fetchReading({endpoint: '', base: BASE}), {ok: false, reason: 'herkunft'});
  assert.deepEqual(await fetchReading({endpoint: 'https://fremd.example/', base: BASE, fetchFn: async () => assert.fail('darf nicht abrufen')}), {ok: false, reason: 'herkunft'});
  assert.deepEqual(await lauf(async () => antwort(gut, {ok: false})), {ok: false, reason: 'status'});
  assert.deepEqual(await lauf(async () => antwort(gut, {type: 'text/html'})), {ok: false, reason: 'format'});
  assert.deepEqual(await lauf(async () => ({ok: true, headers: {get: () => 'application/json'}, json: async () => { throw new Error('kaputt'); }})), {ok: false, reason: 'inhalt'});
  assert.deepEqual(await lauf(async () => antwort({ok: false})), {ok: false, reason: 'inhalt'});
  assert.deepEqual(await lauf(async () => { throw new TypeError('offline'); }), {ok: false, reason: 'netz'});
  assert.deepEqual(await lauf((url, {signal}) => new Promise((_, no) => signal.addEventListener('abort', () => no(Object.assign(new Error('abgebrochen'), {name: 'AbortError'})))), {timeoutMs: 10}), {ok: false, reason: 'zeit'});
});

test('Abruf: leere Liste ist eine gültige Antwort', async () => {
  const r = await fetchReading({endpoint: 'api/public/leseliste/', base: BASE, fetchFn: async () => antwort({ok: true, eintraege: []})});
  assert.deepEqual(r, {ok: true, entries: []});
});
