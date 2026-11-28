import test from 'node:test';
import assert from 'node:assert/strict';
import {createChatClient} from './chat-client.js';

const MESSAGES = [{role: 'user', content: 'Hallo?'}];
const json = (status, body) => ({status, json: async () => body});

test('schickt POST mit JSON {messages} an den Endpunkt der eigenen Seite und liefert die Antwort', async () => {
  const seen = [];
  const client = createChatClient({endpoint: 'api/public/chat/', base: 'https://bp-solutions.at/', mode: 'live',
    fetchFn: async (url, init) => { seen.push({url, init}); return json(200, {ok: true, reply: 'Hi.'}); }});
  assert.deepEqual(await client.ask(MESSAGES, 'Hallo?'), {reply: 'Hi.', source: 'remote'});
  assert.equal(seen[0].url, 'https://bp-solutions.at/api/public/chat/');
  assert.equal(seen[0].init.method, 'POST');
  assert.equal(seen[0].init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(seen[0].init.body), {messages: MESSAGES});
  assert.equal(seen[0].init.credentials, 'same-origin');
  assert.ok(seen[0].init.signal);
});

test('Ratenbegrenzung und Serverfehler werden zu Fehlerarten, keine erfundenen Antworten im Modus live', async () => {
  const limited = createChatClient({base: 'https://x.at/', mode: 'live', fetchFn: async () => json(429, {ok: false, error: 'rate_limited'})});
  assert.deepEqual(await limited.ask(MESSAGES, 'q'), {failed: 'limit'});
  const down = createChatClient({base: 'https://x.at/', mode: 'live', fetchFn: async () => { throw new TypeError('Failed to fetch'); }});
  assert.deepEqual(await down.ask(MESSAGES, 'q'), {failed: 'network'});
  assert.equal(down.mode, 'live');
  const missing = createChatClient({base: 'https://x.at/', mode: 'live', fetchFn: async () => json(404, null)});
  assert.deepEqual(await missing.ask(MESSAGES, 'q'), {failed: 'unavailable'});
  const broken = createChatClient({base: 'https://x.at/', mode: 'live', fetchFn: async () => ({status: 200, json: async () => { throw new SyntaxError('kein JSON'); }})});
  assert.deepEqual(await broken.ask(MESSAGES, 'q'), {failed: 'empty'});
});

test('Zeitüberschreitung bricht die Anfrage ab', async () => {
  const client = createChatClient({base: 'https://x.at/', mode: 'live', timeoutMs: 20,
    fetchFn: (url, init) => new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('abgebrochen'), {name: 'AbortError'}))))});
  assert.deepEqual(await client.ask(MESSAGES, 'q'), {failed: 'timeout'});
});

test('Modus auto: Netzwerkfehler oder 404 schaltet dauerhaft in den Vorführmodus, 503 nicht', async () => {
  let calls = 0;
  const auto = createChatClient({base: 'http://localhost:5189/', mode: 'auto', fetchFn: async () => { calls++; return json(404, null); }});
  const first = await auto.ask(MESSAGES, 'Was machst du gern?');
  assert.equal(first.source, 'demo');
  assert.match(first.reply, /^\[Beispiel\]/);
  assert.equal(auto.mode, 'demo');
  await auto.ask(MESSAGES, 'Noch eine?');
  assert.equal(calls, 1);                                     // danach kein Netzaufruf mehr
  const busy = createChatClient({base: 'http://localhost:5189/', mode: 'auto', fetchFn: async () => json(503, {ok: false})});
  assert.deepEqual(await busy.ask(MESSAGES, 'q'), {failed: 'unavailable'});
  assert.equal(busy.mode, 'auto');
});

test('Modus demo ruft nie das Netz; fremder Endpunkt wird verweigert', async () => {
  const demo = createChatClient({base: 'http://localhost:5189/', mode: 'demo', fetchFn: async () => { throw new Error('darf nicht'); }});
  assert.equal((await demo.ask(MESSAGES, 'q')).source, 'demo');
  assert.throws(() => createChatClient({endpoint: 'https://api.example.com/v1', base: 'https://bp-solutions.at/', mode: 'live', fetchFn: async () => null}), /eigenen Seite/);
});
