import test from 'node:test';
import assert from 'node:assert/strict';
import {createReadingStore} from './reading-store.js';

const gut = {ok: true, entries: [{type: 'buch', title: 'T', author: 'A', note: 'N', href: null}]};

test('Speicher: Zustände idle → loading → ok, Zuhörer werden benachrichtigt', async () => {
  const store = createReadingStore(async () => gut);
  const seen = [];
  store.subscribe(s => seen.push(s.status));
  assert.equal(store.state.status, 'idle');
  await store.load();
  assert.deepEqual(seen, ['loading', 'ok']);
  assert.equal(store.state.entries.length, 1);
});

test('Speicher: gleichzeitige Aufrufe teilen sich eine Anfrage, ein gültiger Stand wird nicht neu geholt', async () => {
  let n = 0;
  const store = createReadingStore(async () => { n++; return gut; });
  await Promise.all([store.load(), store.load(), store.load()]);
  await store.load();
  assert.equal(n, 1);
});

test('Speicher: nach einem Fehler holt der nächste Aufruf erneut; Ausnahme zählt als Fehler', async () => {
  let n = 0;
  const store = createReadingStore(async () => { n++; if (n === 1) throw new Error('weg'); return n === 2 ? {ok: false, reason: 'netz'} : gut; });
  assert.equal((await store.load()).status, 'failed');
  assert.equal((await store.load()).status, 'failed');
  assert.equal((await store.load()).status, 'ok');
  assert.equal(n, 3);
});

test('Speicher: Abmelden eines Zuhörers wirkt', async () => {
  const store = createReadingStore(async () => gut);
  let n = 0;
  const off = store.subscribe(() => n++);
  off();
  await store.load();
  assert.equal(n, 0);
});
