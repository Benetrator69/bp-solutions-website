import test from 'node:test';
import assert from 'node:assert/strict';
import {createContactClient, DEMO_NOTE} from './contact-client.js';
import {FALLBACK_MAIL} from './contact-logic.js';

const json = (status, body) => ({status, json: async () => body});
const FIELDS = {name: 'Ada', email: 'ada@beispiel.at', message: 'Hallo'};
const make = (over = {}) => createContactClient({endpoint: 'api/public/contact/', base: 'https://bp-solutions.at/', mode: 'live', ...over});

test('genau ein POST mit JSON an die eigene Herkunft, ohne Cookies fremder Hosts', async () => {
  const seen = [];
  const client = make({fetchFn: async (url, init) => { seen.push({url, init}); return json(200, {ok: true}); }});
  assert.deepEqual(await client.send(FIELDS, {elapsedMs: 8000, website: ''}), {ok: true});
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, 'https://bp-solutions.at/api/public/contact/');
  assert.equal(seen[0].init.method, 'POST');
  assert.equal(seen[0].init.headers['Content-Type'], 'application/json');
  assert.equal(seen[0].init.credentials, 'same-origin');
  assert.deepEqual(JSON.parse(seen[0].init.body), {...FIELDS, website: '', elapsed: 8000});
  assert.ok(seen[0].init.signal);
});

test('fremder Endpunkt wird abgewiesen', () => {
  assert.throws(() => make({endpoint: 'https://fremd.example/kontakt'}), /eigenen Seite/);
});

test('Fehlerarten im Livebetrieb: ehrliche Meldungen mit Ausweichadresse, nichts erfunden', async () => {
  for (const [status, kind] of [[400, 'invalid'], [422, 'invalid'], [429, 'limit'], [404, 'unavailable'], [405, 'unavailable'], [500, 'server'], [503, 'server']]) {
    const r = await make({fetchFn: async () => json(status, {ok: false})}).send(FIELDS);
    assert.equal(r.ok, false, String(status)); assert.equal(r.kind, kind, String(status));
    assert.ok(r.message.length > 10);
  }
  for (const kind of ['limit', 'unavailable', 'server']) {
    const status = {limit: 429, unavailable: 404, server: 500}[kind];
    assert.ok((await make({fetchFn: async () => json(status, null)}).send(FIELDS)).message.includes(FALLBACK_MAIL), kind);
  }
  const down = await make({fetchFn: async () => { throw new TypeError('Failed to fetch'); }}).send(FIELDS);
  assert.equal(down.kind, 'network'); assert.ok(down.message.includes(FALLBACK_MAIL));
  const bad = await make({fetchFn: async () => ({status: 200, json: async () => { throw new SyntaxError('x'); }})}).send(FIELDS);
  assert.equal(bad.ok, false);
  const refused = await make({fetchFn: async () => json(200, {ok: false})}).send(FIELDS);
  assert.equal(refused.ok, false);
});

test('Zeitüberschreitung bricht ab und meldet es', async () => {
  const client = make({timeoutMs: 20, fetchFn: (url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('abgebrochen'), {name: 'AbortError'}))))});
  const r = await client.send(FIELDS);
  assert.equal(r.ok, false); assert.equal(r.kind, 'timeout'); assert.ok(r.message.includes(FALLBACK_MAIL));
});

test('Modus demo: kein Netzaufruf, Erfolg mit Kennzeichen und Hinweis', async () => {
  let calls = 0;
  const client = make({mode: 'demo', fetchFn: async () => { calls++; return json(200, {ok: true}); }});
  assert.deepEqual(await client.send(FIELDS), {ok: true, demo: true});
  assert.equal(calls, 0);
  assert.equal(DEMO_NOTE, 'Vorführmodus: Es wurde nichts gesendet.');
});

test('Modus auto (Entwicklung): 404 und Netzwerkfehler führen in den Vorführmodus, echte Antworten nicht', async () => {
  const a = make({mode: 'auto', fetchFn: async () => json(404, null)});
  assert.deepEqual(await a.send(FIELDS), {ok: true, demo: true});
  assert.equal(a.mode, 'demo');
  assert.deepEqual(await make({mode: 'auto', fetchFn: async () => { throw new TypeError('x'); }}).send(FIELDS), {ok: true, demo: true});
  assert.equal((await make({mode: 'auto', fetchFn: async () => json(429, null)}).send(FIELDS)).ok, false);
  assert.deepEqual(await make({mode: 'auto', fetchFn: async () => json(200, {ok: true})}).send(FIELDS), {ok: true});
});

test('Livebetrieb fällt nie in den Vorführmodus', async () => {
  const r = await make({mode: 'live', fetchFn: async () => json(404, null)}).send(FIELDS);
  assert.equal(r.ok, false); assert.equal(r.demo, undefined);
});
