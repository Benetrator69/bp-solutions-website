import test from 'node:test';
import assert from 'node:assert/strict';
import {BROWSER_TABS, tabMove, addressText, frameWidth, frameFit, DESKTOP_WIDTH, appSummary, initialBrowser, browserStep, BROWSER_LAYOUT} from './browser-logic.js';
import {PROJECTS, LAYOUT, inside} from './desktop-logic.js';

const BASE = 'https://www.bp-solutions.at/';
const DEMOS = {
  marie: {url: '/demos/marie/', kind: 'demo'},
  fitwake: {url: 'demos/fitwake/index.html', kind: 'mockup'},
  stunden: {url: '/demos/stundenaufzeichnung/', kind: 'demo', browserWidth: 'full'},
  lernapp: {url: '/demos/lernapp/', kind: 'demo', browserWidth: 720},
};

test('W13: drei Tabs für die Web-Apps; FitWake (nur iPhone-App) nicht im Browser', () => {
  assert.deepEqual(BROWSER_TABS.map(t => t.id), ['marie', 'stunden', 'lernapp']);
  assert.deepEqual(BROWSER_TABS.map(t => t.name), ['Marie', 'Stundenaufzeichnung', 'LernApp']);
  assert.ok(!BROWSER_TABS.some(t => t.id === 'fitwake'));
  assert.ok(PROJECTS.some(p => p.id === 'fitwake'), 'FitWake bleibt ein Projekt (Handy)');
  for (const t of BROWSER_TABS) assert.equal(t.summary, appSummary(PROJECTS.find(p => p.id === t.id)));
});

test('Kurztext: die ersten zwei Sätze der Projekttexte', () => {
  assert.equal(appSummary({info: 'Eins. Zwei. Drei.'}), 'Eins. Zwei.');
  assert.equal(appSummary({info: 'Nur einer.'}), 'Nur einer.');
});

test('Tab-Tasten: Pfeile im Kreis, Pos1/Ende, sonst nichts', () => {
  assert.equal(tabMove(0, 'ArrowRight', 4), 1);
  assert.equal(tabMove(2, 'ArrowRight', 3), 0);
  assert.equal(tabMove(3, 'ArrowRight', 4), 0);
  assert.equal(tabMove(0, 'ArrowLeft', 4), 3);
  assert.equal(tabMove(2, 'Home', 4), 0);
  assert.equal(tabMove(1, 'End', 4), 3);
  assert.equal(tabMove(1, 'Tab', 4), null);
  assert.equal(tabMove(1, 'ArrowDown', 4), null);
});

test('Adresszeile: ohne Schema, ohne Schrägstrich am Ende und ohne index.html', () => {
  assert.equal(addressText('marie', DEMOS, BASE), 'www.bp-solutions.at/demos/marie');
  assert.equal(addressText('fitwake', DEMOS, BASE), 'www.bp-solutions.at/demos/fitwake');
  assert.equal(addressText('nichts', DEMOS, BASE), '');
});

test('Breite je App: Desktopbreite als Standard, „full“ oder Pixel aus der Konfiguration', () => {
  assert.equal(DESKTOP_WIDTH, 1280);
  assert.equal(frameWidth(DEMOS.marie), 1280);
  assert.equal(frameWidth(DEMOS.fitwake), 1280);
  assert.equal(frameWidth(DEMOS.stunden), 'full');
  assert.equal(frameWidth(DEMOS.lernapp), 720);
  assert.equal(frameWidth({browserWidth: -5}), 1280);
  assert.equal(frameWidth({browserWidth: 'breit'}), 1280);
  assert.equal(frameWidth(undefined), 1280);
});

test('Einpassen: Seite in Desktopbreite, per Skalierung in die Fläche; nie vergrößern, Höhe füllt die Fläche', () => {
  assert.deepEqual(frameFit(1280, {w: 1056, h: 495}), {width: 1280, height: Math.ceil(495 / (1056 / 1280)), scale: 1056 / 1280});
  assert.deepEqual(frameFit(1280, {w: 1600, h: 800}), {width: 1280, height: 800, scale: 1});
  assert.deepEqual(frameFit(720, {w: 1000, h: 500}), {width: 720, height: 500, scale: 1});
  assert.deepEqual(frameFit(1280, {w: 330, h: 450}), {width: 390, height: Math.ceil(450 / (330 / 390)), scale: 330 / 390}, 'auf schmalen Bildschirmen Handybreite statt winziger Desktopseite');
  assert.equal(frameFit(1280, {w: 799, h: 450}).width, 390);
  assert.equal(frameFit(1280, {w: 800, h: 450}).width, 1280);
  assert.equal(frameFit(720, {w: 500, h: 450}).width, 720, 'feste Breite unter 1000 bleibt');
  assert.deepEqual(frameFit(1280, {w: 0, h: 0}), {width: 1280, height: 0, scale: 1});
});

test('Zustand: Marie aktiv; Wählen merkt sich den Tab (nur im Speicher); unbekannte IDs ändern nichts', () => {
  const s = initialBrowser();
  assert.equal(s.active, 'marie');
  assert.equal(browserStep(s, {type: 'select', id: 'lernapp'}).active, 'lernapp');
  assert.equal(browserStep(s, {type: 'select', id: 'gibtsnicht'}), s);
  assert.equal(browserStep(s, {type: 'select', id: 'fitwake'}), s, 'kein Tab für FitWake');
  assert.equal(browserStep({active: 'lernapp'}, {type: 'select', id: 'lernapp'}).active, 'lernapp');
});

test('Anordnung: Browserfenster auf dem Desktop, Rand frei, Tabs und Inhalt im Fenster, Leiste frei', () => {
  const screen = {x: 0, y: 0, w: LAYOUT.w, h: LAYOUT.h - LAYOUT.bar};
  const B = BROWSER_LAYOUT;
  assert.ok(inside(B.window, screen));
  assert.ok(B.window.x >= 20 && B.window.y >= 20 && B.window.x + B.window.w <= LAYOUT.w - 20, 'Hintergrund am Rand sichtbar');
  for (const s of LAYOUT.side) assert.ok(s.x + s.w <= B.window.x, 'Randsymbole links frei');
  assert.equal(B.tabs.length, 3);
  for (const t of B.tabs) assert.ok(inside(t, B.window));
  for (let i = 1; i < B.tabs.length; i++) assert.ok(B.tabs[i].x >= B.tabs[i - 1].x + B.tabs[i - 1].w, 'Tabs überlappen nicht');
  assert.ok(inside(B.address, B.window));
  assert.ok(inside(B.content, B.window));
  assert.ok(B.address.y >= B.tabs[0].y + B.tabs[0].h && B.content.y >= B.address.y + B.address.h);
});
