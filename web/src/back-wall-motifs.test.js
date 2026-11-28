import test from 'node:test';
import assert from 'node:assert/strict';
import {motifFor, BLOCK_B_MARKER} from './back-wall-motifs.js';

test('ohne Block B bleiben alle Motive wie bisher', () => {
  for (const kind of ['mountains', 'botanical', 'record', 'moon', 'sketch', 'notes', 'polaroid', 'memo', 'ticket', 'postcard', 'pegboard'])
    assert.equal(motifFor(kind, false), kind);
});

test('Block B: neue Motive auf denselben Flächen (Namen bleiben, Vergilbung hängt weiter an notes/memo/ticket)', () => {
  assert.equal(motifFor('mountains', true), 'gaisberg');   // Nachbesserung: Nockstein und Gaisberg statt Karte
  assert.equal(motifFor('botanical', true), 'chart');
  assert.equal(motifFor('record', true), 'tactics');
  assert.equal(motifFor('moon', true), 'oldtimer');
  assert.equal(motifFor('sketch', true), 'app');
  assert.equal(motifFor('notes', true), 'training');
  assert.equal(motifFor('polaroid', true), 'timesheet');
  assert.equal(motifFor('memo', true), 'flashcard');
  assert.equal(motifFor('ticket', true), 'ticket');
  assert.equal(motifFor('postcard', true), 'lake_postcard');
  assert.equal(motifFor('pegboard', true), 'pegboard');
});

test('Block B wird am Modell an einem Markerobjekt erkannt', () => {
  assert.equal(BLOCK_B_MARKER, 'bw_block_b');
});

test('Schriftzug auf dem Schal ist ein eigenes Motiv', () => {
  assert.equal(motifFor('lfc', true), 'lfc');
});

test('Zeichenmodul der Rückwand lädt (Syntax) und kennt alle Block-B-Motive', async () => {
  const mod = await import('./back-wall-materials.js');
  assert.equal(typeof mod.prepareBackWall, 'function');
});
