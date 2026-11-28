import test from 'node:test';
import assert from 'node:assert/strict';
import {downloadFrage, mitRueckfrage} from './download-frage.js';

// Kleiner Ersatz für ein <a>-Element: nur addEventListener und ein Klick-Ereignis.
function link() {
  const handlers = [];
  return {addEventListener: (typ, fn) => { if (typ === 'click') handlers.push(fn); }, klick() {
    const ev = {defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }};
    handlers.forEach(fn => fn(ev)); return ev;
  }};
}

test('Frage nennt, was heruntergeladen wird', () => {
  assert.equal(downloadFrage('Lebenslauf (PDF)'), 'Lebenslauf (PDF) herunterladen?');
});

test('ohne Bestätigung startet kein Download', () => {
  const a = link(); let gefragt = '';
  mitRueckfrage(a, 'Lebenslauf (PDF)', text => { gefragt = text; return false; });
  assert.equal(a.klick().defaultPrevented, true);
  assert.equal(gefragt, 'Lebenslauf (PDF) herunterladen?');
});

test('mit Bestätigung läuft der Download normal weiter', () => {
  const a = link();
  mitRueckfrage(a, 'Lebenslauf (PDF)', () => true);
  assert.equal(a.klick().defaultPrevented, false);
});

test('gibt das Element zurück (zum Verketten)', () => {
  const a = link();
  assert.equal(mitRueckfrage(a, 'x', () => true), a);
});
