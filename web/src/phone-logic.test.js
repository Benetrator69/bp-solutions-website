import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHONE_APPS, MINIS, HOME_LAYOUT, initialPhone, phoneStep, deviceScale, DEVICE, reserveV, demoTarget, allowedDemoUrl, demoReachable,
  germanDate, homeMove, weatherText, demoNote,
} from './phone-logic.js';

test('Apps und Mini-Ansichten: vier Apps mit den Ids aus W4, drei Dummys', () => {
  assert.deepEqual(PHONE_APPS.map(a => a.id), ['marie', 'fitwake', 'stunden', 'lernapp']);
  assert.deepEqual(PHONE_APPS.map(a => a.label), ['Marie', 'FitWake', 'Stunden', 'LernApp']);
  assert.deepEqual(MINIS.map(m => m.id), ['wetter', 'uhr', 'notizen']);
  assert.deepEqual(HOME_LAYOUT.flat().length, 9);           // 4 Apps + 3 Dummys im Raster, 2 im Dock
});

test('Zustandsautomat: gesperrt -> Start -> App -> Start, Esc-Kette und Schließen', () => {
  let s = initialPhone();
  assert.equal(s.screen, 'locked');
  assert.equal(phoneStep(s, {type: 'open', id: 'marie'}).state.screen, 'locked');   // gesperrt: erst entsperren
  s = phoneStep(s, {type: 'unlock'}).state;
  assert.equal(s.screen, 'home');
  s = phoneStep(s, {type: 'open', id: 'fitwake'}).state;
  assert.deepEqual([s.screen, s.app], ['app', 'fitwake']);
  let r = phoneStep(s, {type: 'back'});
  assert.deepEqual([r.state.screen, r.close], ['home', false]);
  r = phoneStep(r.state, {type: 'open', id: 'wetter'});
  assert.deepEqual([r.state.screen, r.state.mini], ['mini', 'wetter']);
  r = phoneStep(r.state, {type: 'home'});
  assert.equal(r.state.screen, 'home');
  r = phoneStep(r.state, {type: 'back'});
  assert.equal(r.close, true);                                  // Esc auf dem Startbildschirm schließt die Nahansicht
  assert.equal(phoneStep(initialPhone(), {type: 'back'}).close, true);
  assert.equal(phoneStep(s, {type: 'open', id: 'unbekannt'}).state, s);
});

test('Direkt öffnen (vom Desktop): überspringt die Sperre; Sperren setzt zurück', () => {
  let s = phoneStep(initialPhone(), {type: 'direct', id: 'marie'}).state;
  assert.deepEqual([s.screen, s.app], ['app', 'marie']);
  assert.equal(phoneStep(s, {type: 'direct', id: 'nix'}).state, s);
  s = phoneStep(s, {type: 'lock'}).state;
  assert.deepEqual(s, initialPhone());
});

test('deviceScale: Gerät passt ins Fenster, nie größer als 1; schmal = bildschirmfüllend ohne Rahmen', () => {
  const big = deviceScale({vw: 1920, vh: 1200});
  assert.equal(big.full, false);
  assert.equal(big.scale, 1);
  const small = deviceScale({vw: 1280, vh: 800});
  assert.ok(small.scale < 1 && small.scale > 0.5);
  assert.ok(DEVICE.h * small.scale <= 800 - reserveV(1280) + 1e-9);
  const mid = deviceScale({vw: 800, vh: 800});
  assert.ok(DEVICE.h * mid.scale <= 800 - reserveV(800) + 1e-9);
  assert.ok(reserveV(800) > reserveV(1280));                    // Leiste unter dem Gerät braucht Platz
  assert.deepEqual(deviceScale({vw: 390, vh: 844}), {full: true, scale: 1});
  assert.deepEqual(deviceScale({vw: 360, vh: 740}), {full: true, scale: 1});
});

test('allowedDemoUrl: nur eigene Herkunft oder ausdrücklich erlaubte Herkünfte', () => {
  const base = 'https://www.bp-solutions.at/';
  assert.equal(allowedDemoUrl('/demos/marie/', base), true);
  assert.equal(allowedDemoUrl('demos/fitwake/index.html', base), true);
  assert.equal(allowedDemoUrl('https://evil.example/x', base), false);
  assert.equal(allowedDemoUrl('https://bp-solutions.at/demos/marie/', base), false);
  assert.equal(allowedDemoUrl('https://bp-solutions.at/demos/marie/', base, ['https://bp-solutions.at']), true);
  assert.equal(allowedDemoUrl('javascript:alert(1)', base), false);
  assert.equal(allowedDemoUrl('', base), false);
});

test('demoReachable: 200 + HTML und nicht die Startseite des Raums (Rückfall des Servers)', () => {
  assert.equal(demoReachable({status: 200, contentType: 'text/html; charset=utf-8', body: '<html><title>Marie Demo</title>'}), true);
  assert.equal(demoReachable({status: 200, contentType: 'text/html', body: '<main id="room" aria-label="Interaktives 3D-Arbeitszimmer">'}), false);
  assert.equal(demoReachable({status: 404, contentType: 'text/html', body: ''}), false);
  assert.equal(demoReachable({status: 200, contentType: 'application/json', body: '{}'}), false);
  assert.equal(demoReachable({status: 0}), false);
});

test('demoTarget: Adresse aus der Konfiguration, sonst Platzhalter; Art bestimmt den Hinweis', () => {
  const demos = {fitwake: {url: 'demos/fitwake/index.html', kind: 'mockup'}, marie: {url: '/demos/marie/', kind: 'demo'}, stunden: {url: 'https://evil.example/', kind: 'demo'}};
  const base = 'http://localhost:5189/';
  assert.deepEqual(demoTarget('fitwake', demos, base), {type: 'frame', url: 'http://localhost:5189/demos/fitwake/index.html', kind: 'mockup', ownNotice: false});
  assert.deepEqual(demoTarget('marie', demos, base), {type: 'frame', url: 'http://localhost:5189/demos/marie/', kind: 'demo', ownNotice: false});
  assert.deepEqual(demoTarget('stunden', demos, base), {type: 'placeholder', reason: 'not_allowed'});
  assert.deepEqual(demoTarget('lernapp', demos, base), {type: 'placeholder', reason: 'missing'});
  assert.equal(demoNote('demo'), 'Demo mit Beispieldaten. Eingaben bleiben nur in diesem Browser und werden nicht übertragen.');
  assert.equal(demoNote('mockup'), null);                       // das FitWake-Mockup zeigt seinen Hinweis selbst
});

test('germanDate: Wochentag, Tag und Monat auf Deutsch', () => {
  assert.equal(germanDate(new Date(2026, 10, 18)), 'Mittwoch, 18. November');
  assert.equal(germanDate(new Date(2027, 0, 3)), 'Sonntag, 3. Jänner');
  assert.equal(germanDate(new Date(2026, 2, 1)), 'Sonntag, 1. März');
});

test('homeMove: Pfeile im Raster mit Dock als letzter Reihe, Ränder halten', () => {
  // Reihen: [0,1,2,3] [4,5,6] Dock [7,8]
  assert.equal(homeMove(0, 'ArrowRight'), 1);
  assert.equal(homeMove(3, 'ArrowRight'), 3);
  assert.equal(homeMove(1, 'ArrowDown'), 5);
  assert.equal(homeMove(3, 'ArrowDown'), 6);                    // kürzere Reihe: letzte Stelle
  assert.equal(homeMove(5, 'ArrowDown'), 8);
  assert.equal(homeMove(7, 'ArrowUp'), 4);
  assert.equal(homeMove(8, 'ArrowDown'), 8);
  assert.equal(homeMove(4, 'ArrowUp'), 0);
  assert.equal(homeMove(6, 'End'), 8);
  assert.equal(homeMove(6, 'Home'), 0);
  assert.equal(homeMove(2, 'Enter'), null);
});

test('weatherText: passt zur Tageszeit des Raums, ohne erfundene Messwerte', () => {
  for (const label of ['Morgen', 'Tag', 'Abend', 'Nacht']) {
    const w = weatherText(label);
    assert.ok(w.title && w.line);
    assert.doesNotMatch(`${w.title} ${w.line}`, /\d/);
  }
  assert.notEqual(weatherText('Tag').title, weatherText('Nacht').title);
});

// Entscheidung des Nutzers (22.11.2026): Demos mit eigenem Hinweis bekommen unseren gemeinsamen Hinweis nicht zusätzlich.
import {APP_DEMOS} from './site-config.js';
test('eigener Hinweis der Demo: kein zweiter Hinweis von uns (Handy und Browser)', () => {
  const base = 'http://localhost:5189/';
  const t = demoTarget('marie', {marie: {url: '/demos/marie/', kind: 'demo', ownNotice: true}}, base);
  assert.equal(t.ownNotice, true);
  assert.equal(demoNote(t), null);
  assert.equal(demoNote({kind: 'demo', ownNotice: false}), 'Demo mit Beispieldaten. Eingaben bleiben nur in diesem Browser und werden nicht übertragen.');
  assert.equal(demoNote({kind: 'mockup', ownNotice: false}), null);
  for (const id of ['marie', 'stunden', 'lernapp']) assert.equal(APP_DEMOS[id].ownNotice, true, id);
});
