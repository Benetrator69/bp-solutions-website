// Gemeinsamer Zwischenspeicher der Leseliste: Buchrücken (side-materials.js) und Zettel (screen-reading.js) lesen denselben
// Abruf. load() holt nur, wenn noch nichts Gültiges da ist (nach einem Fehler holt der nächste Aufruf erneut, z. B. beim
// Öffnen des Zettels); gleichzeitige Aufrufe teilen sich eine Anfrage.
// Zustand: {status:'idle'|'loading'|'ok'|'failed', entries} (entries: geprüfte Einträge aus reading-list.js)
import {fetchReading} from './reading-client.js';
import {READING_ENDPOINT} from './site-config.js';

export function createReadingStore(fetchFn) {
  let state = {status: 'idle', entries: []}, running = null;
  const listeners = new Set();
  const set = next => { state = next; for (const f of listeners) f(state); };
  function load() {
    if (state.status === 'ok') return Promise.resolve(state);
    running ??= (async () => {
      set({status: 'loading', entries: []});
      let result;
      try { result = await fetchFn(); } catch { result = {ok: false}; }
      set(result?.ok ? {status: 'ok', entries: result.entries} : {status: 'failed', entries: []});
      return state;
    })().finally(() => { running = null; });
    return running;
  }
  return {load, get state() { return state; }, subscribe(f) { listeners.add(f); return () => listeners.delete(f); }};
}

export const readingStore = createReadingStore(() => fetchReading({endpoint: READING_ENDPOINT, base: location.href}));
