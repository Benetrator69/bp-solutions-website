import test from 'node:test';
import assert from 'node:assert/strict';
import {controlsFor, hintFor, introFor, INTRO_ICONS, HINT_AGAIN_MS} from './controls-help.js';

// Feste Kamera (08.12.2026): erklärt wird nur Heranholen, Auswählen, Zurücksetzen.
test('Hinweis: zwei kurze Zeilen je Gerät', () => {
  assert.deepEqual(hintFor('desktop'), ['Klick: ansehen', 'Mausrad: heranholen · ? Steuerung']);
  assert.deepEqual(hintFor('touch'), ['Tippen: ansehen', 'Spreizen: heranholen']);
  assert.equal(HINT_AGAIN_MS, 20000);
});
test('Steuerungskarte', () => {
  assert.deepEqual(controlsFor('desktop').map(r => [r.action, r.pointer, r.keys]), [
    ['Heranholen', 'Mausrad, zwei Finger senkrecht oder Spreizen', '+ −'],
    ['Auswählen', 'Klick', 'Tab, Enter'],
    ['Zurücksetzen', '–', '0'],
  ]);
  assert.deepEqual(controlsFor('touch').map(r => [r.action, r.pointer]), [['Heranholen', 'Spreizen'], ['Auswählen', 'Tippen']]);
});
test('Erklärungskarte: je Zeile ein Symbol', () => {
  assert.deepEqual(introFor('desktop'), {title: 'Willkommen im Arbeitszimmer', button: 'Los geht\'s',
    lines: ['Zielen und klicken: öffnen', 'Mausrad: heranholen'], icons: ['klick', 'rad']});
  assert.deepEqual(introFor('touch').lines, ['Tippen: Dinge öffnen', 'Spreizen: heranholen']);
  assert.deepEqual(introFor('touch').icons, ['tippen', 'spreizen']);
  for (const d of ['desktop', 'touch']) for (const name of introFor(d).icons) assert.match(INTRO_ICONS[name], /^<svg /, name);
  assert.deepEqual(Object.keys(INTRO_ICONS).sort(), ['klick', 'rad', 'spreizen', 'tippen']);
});
