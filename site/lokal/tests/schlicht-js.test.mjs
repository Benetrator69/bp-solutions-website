// node --test site/lokal/tests
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const js = readFileSync(new URL('../../assets/schlicht.js', import.meta.url), 'utf8');

test('schlicht.js lädt keine Seitentexte mehr nach (die setzt der Server)', () => {
  assert.doesNotMatch(js, /\/pages\/|\/projects\/|\/services\/|data-cms="|data-projekt|data-leistungen|schlicht-daten/);
});

test('schlicht.js behält Menü, PDF-Knopf und E-Mail aus den Settings', () => {
  for (const name of ['function menue', 'async function lebenslaufPdf', 'async function email', "holeJSON('/site/')"]) assert.ok(js.includes(name), name);
});

test('schlicht.js behält Rückfrage vor dem PDF-Download und Blende zum Raum', () => {
  for (const name of ['mitRueckfrage', "seitenwechselEinrichten('/'"]) assert.ok(js.includes(name), name);
});

test('projekte-daten.js ist entfernt (Projektdaten stehen in app/projekte.php)', () => {
  assert.equal(existsSync(new URL('../../assets/projekte-daten.js', import.meta.url)), false);
});
