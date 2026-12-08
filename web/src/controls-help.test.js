import test from 'node:test';
import assert from 'node:assert/strict';
import {controlsFor, hintFor, HINT_AGAIN_MS} from './controls-help.js';

test('D: Hinweis am Computer mit neuer Belegung', () => {
  assert.deepEqual(hintFor('desktop'), ['Klick: umschauen · ↑ ↓: gehen', 'Mausrad: heranholen · ? Steuerung']);
  assert.equal(HINT_AGAIN_MS, 20000);
});
test('D: Steuerungskarte wie Spec-Tabelle', () => {
  assert.deepEqual(controlsFor('desktop').map(r => [r.action, r.pointer, r.keys]), [
    ['Umsehen', 'Klick, Maus bewegen, wieder klicken', '–'],
    ['Gehen', '–', '↑ ↓ oder W S'],
    ['Heranholen', 'Mausrad, zwei Finger senkrecht oder Spreizen', '+ −'],
    ['Höhe', 'Alt + Mausrad', 'Bild↑ Bild↓ oder Q E'],
    ['Auswählen', 'Klick', 'Tab, Enter'],
    ['Zurücksetzen', '–', '0'],
  ]);
});
test('Belegung Handy: vier Gesten', () => {
  assert.deepEqual(controlsFor('touch').map(r => [r.action, r.pointer]), [['Umsehen', 'Ziehen'], ['Heranholen', 'Spreizen'], ['Nächster Platz', 'unten wischen'], ['Höhe', 'zwei Finger senkrecht']]);
});
test('Hinweis beim ersten Besuch: zwei Zeilen je Gerät', () => {
  for (const d of ['desktop', 'touch']) { const h = hintFor(d); assert.equal(h.length, 2); assert.ok(h.every(l => l.length <= 60)); }
});

test('D: Erklärungskarte am Anfang, je Gerät vier Zeilen und „Los geht\'s“', async () => {
  const {introFor} = await import('./controls-help.js');
  assert.deepEqual(introFor('desktop'), {title: 'Willkommen im Arbeitszimmer', button: 'Los geht\'s',
    lines: ['Klick: umschauen, nochmal: fertig', '↑ ↓: vor und zurück', 'Mausrad: heranholen', 'Zielen und klicken: öffnen'], icons: ['ziehen', 'pfeile', 'rad', 'klick']});
  assert.deepEqual(introFor('touch').lines, ['Ziehen: umsehen', 'Unten wischen: nächster Platz', 'Spreizen: heranholen', 'Tippen: Dinge öffnen']);
});

test('D: Erklärungskarte hat zu jeder Zeile ein Symbol', async () => {
  const {introFor, INTRO_ICONS} = await import('./controls-help.js');
  for (const device of ['desktop', 'touch']) {
    const {lines, icons} = introFor(device);
    assert.equal(icons.length, lines.length);
    for (const name of icons) assert.match(INTRO_ICONS[name], /^<svg /, name);
  }
  assert.deepEqual(introFor('desktop').icons, ['ziehen', 'pfeile', 'rad', 'klick']);
  assert.deepEqual(introFor('touch').icons, ['finger', 'wischen', 'spreizen', 'tippen']);
});
