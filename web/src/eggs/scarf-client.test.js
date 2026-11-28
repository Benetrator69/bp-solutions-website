import test from 'node:test';
import assert from 'node:assert/strict';
import {tipUrl, fetchTips, TIP_TIMEOUT_MS} from './scarf-client.js';
import {LFC_TIP_ENDPOINT, LFC_TIP_ORIGINS} from '../site-config.js';

const BASE = 'https://www.bp-solutions.at/';
const ENTRY = {match: {home: 'Liverpool', away: 'Arsenal', kickoff: '2026-11-22T17:30:00+01:00'}, probs: {home: 0.5, draw: 0.25, away: 0.25}, pick: null, model: 'PL-Elo', generatedAt: '2026-11-19T06:00:00+01:00'};
const GOOD = {ok: true, tips: [ENTRY], fetchedAt: '2026-11-19T15:00:00+00:00', stale: false};
const res = (status, body, type = 'application/json; charset=utf-8') => ({ok: status >= 200 && status < 300, status, headers: {get: k => (k.toLowerCase() === 'content-type' ? type : null)}, json: async () => body});

test('Konfiguration: Vermittler auf der eigenen Seite, keine fremde Herkunft', () => {
  assert.equal(LFC_TIP_ENDPOINT, 'api/public/tips/');
  assert.deepEqual(LFC_TIP_ORIGINS, []);
  assert.equal(tipUrl(LFC_TIP_ENDPOINT, BASE), 'https://www.bp-solutions.at/api/public/tips/');
});

test('Endpunkt: gleiche Herkunft oder ausdrücklich erlaubt, sonst keiner', () => {
  assert.equal(tipUrl(null, BASE), null);
  assert.equal(tipUrl('https://elo.example/api/v1/tips', BASE), null, 'nie direkt zur Tipps-API');
  assert.equal(tipUrl('https://elo.example/tips', BASE, ['https://elo.example']), 'https://elo.example/tips');
  assert.equal(tipUrl('http://elo.example/tips', BASE, ['http://elo.example']), null);
  assert.equal(tipUrl('javascript:alert(1)', BASE), null);
});

test('Abruf: GET ohne Cookies und ohne Schlüssel, Zeitlimit 6 s, Antwort geprüft', async () => {
  const seen = [];
  const r = await fetchTips({endpoint: LFC_TIP_ENDPOINT, base: BASE, fetchFn: async (url, init) => { seen.push({url, init}); return res(200, GOOD); }});
  assert.equal(r.ok, true);
  assert.equal(r.tips[0].pick, null);
  assert.equal(TIP_TIMEOUT_MS, 6000);
  assert.equal(seen[0].url, 'https://www.bp-solutions.at/api/public/tips/');
  assert.equal(seen[0].init.method, 'GET');
  assert.equal(seen[0].init.credentials, 'omit');
  assert.doesNotMatch(JSON.stringify(seen[0].init.headers), /authorization|bearer/i);
  assert.ok(seen[0].init.signal);
});

test('stale wird durchgereicht', async () => {
  const r = await fetchTips({endpoint: 'api/public/tips/', base: BASE, fetchFn: async () => res(200, {...GOOD, stale: true})});
  assert.equal(r.stale, true);
});

test('Fehler ergeben ok:false (Karte zeigt die freundliche Meldung)', async () => {
  for (const fetchFn of [
    async () => res(503, {ok: false, error: 'unavailable'}),
    async () => res(200, {ok: false, error: 'unavailable'}),
    async () => res(200, '<html>', 'text/html'),
    async () => res(404, {}),
    async () => { throw new TypeError('offline'); },
  ]) assert.equal((await fetchTips({endpoint: 'api/public/tips/', base: BASE, fetchFn})).ok, false);
  assert.equal((await fetchTips({endpoint: null, base: BASE, fetchFn: async () => res(200, GOOD)})).ok, false);
});

test('Zeitüberschreitung bricht ab', async () => {
  const fetchFn = (url, {signal}) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Object.assign(new Error('abort'), {name: 'AbortError'}))));
  const r = await fetchTips({endpoint: 'api/public/tips/', base: BASE, fetchFn, timeoutMs: 20});
  assert.deepEqual(r, {ok: false, reason: 'zeit'});
});
