import test from 'node:test';
import assert from 'node:assert/strict';
import {controlsFor, hintFor, introFor, INTRO_ICONS, HINT_AGAIN_MS} from './controls-help.js';

// Feste Kamera (08.12.2026): Gehen vor und zurück, keine Höhe; Maus-Umsehen (Klick, bewegen, Klick) bleibt.
test('Hinweis: zwei kurze Zeilen je Gerät', () => {
  assert.deepEqual(hintFor('desktop'), ['Klick: umschauen · ↑ ↓: gehen', 'Mausrad: heranholen · ? Steuerung']);
  assert.deepEqual(hintFor('touch'), ['Tippen: ansehen', 'Spreizen: heranholen']);
  assert.equal(HINT_AGAIN_MS, 20000);
});
test('Steuerungskarte', () => {
  assert.deepEqual(controlsFor('desktop').map(r => [r.action, r.pointer, r.keys]), [
    ['Umsehen', 'Klick, Maus bewegen, wieder klicken', '–'],
    ['Gehen', '–', '↑ ↓ oder W S'],
    ['Heranholen', 'Mausrad, zwei Finger senkrecht oder Spreizen', '+ −'],
    ['Auswählen', 'Klick', 'Tab, Enter'],
    ['Zurücksetzen', '–', '0'],
  ]);
  assert.deepEqual(controlsFor('touch').map(r => [r.action, r.pointer]), [['Heranholen', 'Spreizen'], ['Auswählen', 'Tippen']]);
});
test('Erklärungskarte: je Zeile ein Symbol', () => {
  assert.deepEqual(introFor('desktop'), {title: 'Willkommen im Arbeitszimmer', button: 'Los geht\'s',
    lines: ['Klick: umschauen, nochmal: fertig', '↑ ↓: vor und zurück', 'Mausrad: heranholen', 'Zielen und klicken: öffnen'], icons: ['ziehen', 'pfeile', 'rad', 'klick']});
  assert.deepEqual(introFor('touch').lines, ['Tippen: Dinge öffnen', 'Spreizen: heranholen']);
  assert.deepEqual(introFor('touch').icons, ['tippen', 'spreizen']);
  for (const d of ['desktop', 'touch']) for (const name of introFor(d).icons) assert.match(INTRO_ICONS[name], /^<svg /, name);
  assert.deepEqual(Object.keys(INTRO_ICONS).sort(), ['klick', 'pfeile', 'rad', 'spreizen', 'tippen', 'ziehen']);
});
