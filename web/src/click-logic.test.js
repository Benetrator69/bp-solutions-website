import test from 'node:test';
import assert from 'node:assert/strict';
import {decideClick, CLICK_SLOP, pressMoved} from './click-logic.js';

const base = {pointerType: 'mouse', locked: false, dialogOpen: false, moved: 0, downHit: null, upHit: null, dismissed: false, canCapture: true};
const d = patch => decideClick({...base, ...patch});

test('freie Maus auf einem Ding: der erste Klick löst es aus (fängt nicht nur die Maus)', () => {
  assert.equal(d({downHit: 'projects', upHit: 'projects'}), 'activate');
});

test('N1: keine Zeigersperre mehr; Klick ins Leere tut nichts', () => {
  assert.equal(d({}), 'none');
  assert.equal(d({canCapture: true}), 'none');
});



test('Ziehen ist kein Klick: über der Schwelle weder auslösen noch fangen', () => {
  assert.equal(d({moved: CLICK_SLOP + 1, downHit: 'chat', upHit: 'chat'}), 'none');
  assert.equal(d({moved: CLICK_SLOP + 1}), 'none');
  assert.equal(d({moved: CLICK_SLOP, downHit: 'chat', upHit: 'chat'}), 'activate', 'genau an der Schwelle zählt noch als Klick');
});

test('Drücken und Loslassen auf verschiedenen Dingen (Kamera fuhr dazwischen): nichts', () => {
  assert.equal(d({downHit: 'chat', upHit: 'projects'}), 'none');
  assert.equal(d({downHit: null, upHit: 'projects'}), 'none');
  assert.equal(d({downHit: 'projects', upHit: null}), 'none', 'vom Ding gerutscht: auch nicht fangen');
});

test('offene Nahansicht: Klick neben dem Bildschirm schließt, Ziehen dreht nur', () => {
  assert.equal(d({dialogOpen: true}), 'close');
  assert.equal(d({dialogOpen: true, downHit: 'chat', upHit: 'chat'}), 'close');
  assert.equal(d({dialogOpen: true, moved: 30}), 'none');
  assert.equal(d({dialogOpen: true, pointerType: 'touch'}), 'close');
});

test('dieser Klick hat eine Karte geschlossen: sonst nichts', () => {
  assert.equal(d({dismissed: true, downHit: 'chat', upHit: 'chat'}), 'none');
  assert.equal(d({dismissed: true}), 'none');
});

test('Finger und Stift: Tippen löst aus, nie Maus fangen; Tippen ins Leere tut nichts', () => {
  assert.equal(d({pointerType: 'touch', downHit: 'apps', upHit: 'apps'}), 'activate');
  assert.equal(d({pointerType: 'pen', downHit: 'apps', upHit: 'apps'}), 'activate');
  assert.equal(d({pointerType: 'touch'}), 'none');
  assert.equal(d({pointerType: 'touch', moved: 12, downHit: 'apps', upHit: 'apps'}), 'none');
});

test('Bewegung während des Drückens: Strecke des Zeigers plus Drehung bei gefangener Maus', () => {
  assert.equal(pressMoved({x: 10, y: 10}, {x: 13, y: 14}, 0), 5);
  assert.equal(pressMoved({x: 10, y: 10}, {x: 10, y: 10}, 9), 9);
});
