import test from 'node:test';
import assert from 'node:assert/strict';
import {REGISTRY, baseName, nearestInteractive, resolveRegistry, tabOrder, glowLevel, shouldRaycast, aimNdc, handlerFor, placeLabel} from './interactives.js';

const node = (name, parent = null) => ({name, parent});

test('Register: eindeutige Namen und Kennungen, alle Namen mit Präfix interactive_', () => {
  assert.equal(new Set(REGISTRY.map(e => e.name)).size, REGISTRY.length);
  assert.equal(new Set(REGISTRY.map(e => e.id)).size, REGISTRY.length);
  for (const e of REGISTRY) { assert.match(e.name, /^interactive_/); assert.ok(e.label.length > 0 && e.label.length <= 20); assert.ok(['haupt', 'egg', 'info'].includes(e.kind)); }
});

test('Register: sechs Hauptwege, acht Eggs (W9: Schal), eine Info', () => {
  const count = k => REGISTRY.filter(e => e.kind === k).length;
  assert.deepEqual([count('haupt'), count('egg'), count('info')], [6, 8, 1]);
  const byName = n => REGISTRY.find(e => e.name === n);
  assert.equal(byName('interactive_monitor_screen_left').label, 'Chat');
  assert.equal(byName('interactive_monitor_screen_right').label, 'Projekte');
  assert.equal(byName('interactive_phone_screen').label, 'Apps');
  assert.equal(byName('interactive_notebook_page').label, 'Kontakt');
  assert.equal(byName('interactive_cv_book').label, 'Lebenslauf');
  assert.equal(byName('interactive_door').label, 'Schlichte Version');
  assert.equal(byName('interactive_reading_list').kind, 'info');
  assert.deepEqual({id: byName('interactive_scarf').id, kind: byName('interactive_scarf').kind, aria: byName('interactive_scarf').aria}, {id: 'scarf', kind: 'egg', aria: 'Schal: Tipp fürs nächste Spiel'});
});

test('Namen: Blender-Zähler .001 wird ignoriert', () => {
  assert.equal(baseName('interactive_door.001'), 'interactive_door');
  assert.equal(baseName('interactive_door'), 'interactive_door');
  assert.equal(baseName('door.handle.12'), 'door.handle.12');
});

test('Treffer auf ein Kind zählt für das nächste interactive_-Elternteil', () => {
  const door = node('interactive_door', node('Scene'));
  const handle = node('door_handle', door);
  const keyhole = node('door_keyhole', handle);
  assert.equal(nearestInteractive(handle).name, 'interactive_door');
  assert.equal(nearestInteractive(keyhole).name, 'interactive_door');
  assert.equal(nearestInteractive(door).name, 'interactive_door');
  assert.equal(nearestInteractive(node('wall', node('Scene'))), null);
  assert.equal(nearestInteractive(null), null);
});

test('verschachtelt: das nächste interactive_ gewinnt, mit Zähler normalisiert', () => {
  const outer = node('interactive_globe');
  const inner = node('interactive_bull_bear.002', outer);
  assert.equal(nearestInteractive(node('part', inner)).name, 'interactive_bull_bear');
});

test('fehlende Objekte werden gemeldet, vorhandene aufgelöst', () => {
  const {present, missing} = resolveRegistry(REGISTRY, ['interactive_door.001', 'interactive_football', 'Szene']);
  assert.deepEqual(present.map(e => e.id).sort(), ['football', 'simple']);
  assert.equal(missing.length, REGISTRY.length - 2);
  assert.ok(missing.includes('interactive_cv_book'));
});

test('Tab-Reihenfolge: Hauptwege, Info, dann Eggs, sonst Registerreihenfolge', () => {
  const order = tabOrder(REGISTRY).map(e => e.kind);
  assert.deepEqual(order, [...Array(6).fill('haupt'), 'info', ...Array(8).fill('egg')]);
  assert.equal(tabOrder(REGISTRY)[0].id, REGISTRY.find(e => e.kind === 'haupt').id);
});

test('Glimmen: nur Hauptwege, dezent, atmet langsam; ruhig bei reduzierter Bewegung', () => {
  const vals = [];
  for (let t = 0; t < 14; t += .25) vals.push(glowLevel({kind: 'haupt', time: t}));
  assert.ok(Math.min(...vals) > 0 && Math.max(...vals) <= .12, vals.join());
  assert.ok(Math.max(...vals) - Math.min(...vals) > .01, 'es atmet');
  assert.ok(Math.abs(glowLevel({kind: 'haupt', time: 1}) - glowLevel({kind: 'haupt', time: 1.25})) < .01, 'langsam');
  assert.equal(glowLevel({kind: 'egg', time: 3}), 0);
  assert.equal(glowLevel({kind: 'info', time: 3}), 0);
  const still = [0, 1.7, 3.3, 5].map(t => glowLevel({kind: 'haupt', time: t, reduced: true}));
  assert.equal(new Set(still).size, 1);
  assert.ok(still[0] > 0);
});

test('Hover hellt jede Art auf, Hauptwege stärker als ihr Ruhewert', () => {
  for (const kind of ['haupt', 'egg', 'info']) assert.ok(glowLevel({kind, time: 0, hover: true}) > .1);
  assert.ok(glowLevel({kind: 'haupt', time: 0, hover: true}) > glowLevel({kind: 'haupt', time: 0}));
  assert.ok(glowLevel({kind: 'haupt', time: 0, hover: true}) <= .3);
});

test('Raycast nur bei Zeigerbewegung oder Kamerabewegung', () => {
  assert.equal(shouldRaycast({pointerMoved: false, cameraMoved: false, hasPointer: true, locked: false}), false);
  assert.equal(shouldRaycast({pointerMoved: true, cameraMoved: false, hasPointer: true, locked: false}), true);
  assert.equal(shouldRaycast({pointerMoved: false, cameraMoved: true, hasPointer: true, locked: false}), true);
  assert.equal(shouldRaycast({pointerMoved: false, cameraMoved: true, hasPointer: false, locked: false}), false, 'kein Zeiger im Fenster');
  assert.equal(shouldRaycast({pointerMoved: false, cameraMoved: true, hasPointer: false, locked: true}), true, 'Fadenkreuz braucht keinen Zeiger');
});

test('Zielpunkt: Zeigerposition bei freier Maus, Bildmitte bei gefangener', () => {
  const rect = {left: 100, top: 50, width: 800, height: 400};
  assert.deepEqual(aimNdc({locked: false, clientX: 500, clientY: 250, rect}), {x: 0, y: -0});
  assert.deepEqual(aimNdc({locked: false, clientX: 100, clientY: 50, rect}), {x: -1, y: 1});
  assert.deepEqual(aimNdc({locked: true, clientX: 100, clientY: 50, rect}), {x: 0, y: 0});
});

test('Aktion: eingehängte Funktion oder Platzhalter „Kommt bald“', () => {
  const fn = () => 1;
  assert.equal(handlerFor({id: 'chat'}, {chat: fn}), fn);
  const fallback = handlerFor({id: 'globe'}, {chat: fn});
  assert.equal(fallback.soon, true);
  assert.equal(typeof fallback, 'function');
});

test('Etikett: neben dem Zeiger, springt auf die andere Seite statt aus dem Bild', () => {
  const vp = {vw: 1000, vh: 600, w: 80, h: 26};
  assert.deepEqual(placeLabel({x: 100, y: 100, ...vp}), {left: 114, top: 118});
  const right = placeLabel({x: 960, y: 100, ...vp});
  assert.ok(right.left + 80 <= 992 && right.left < 960, 'links vom Zeiger');
  const bottom = placeLabel({x: 100, y: 590, ...vp});
  assert.ok(bottom.top + 26 <= 592 && bottom.top < 590, 'über dem Zeiger');
  for (const p of [{x: -50, y: -50}, {x: 5000, y: 5000}]) { const r = placeLabel({...p, ...vp}); assert.ok(r.left >= 8 && r.top >= 8 && r.left + 80 <= 992 && r.top + 26 <= 592); }
});

test('Hervorhebung je Eintrag verstärkbar (Lebenslauf-Buch), nur das Ruheglimmen, mit Obergrenze', () => {
  const cv = REGISTRY.find(e => e.id === 'cv');
  assert.ok(cv.boost > 1 && cv.boost <= 3);
  assert.ok(glowLevel({kind: 'haupt', time: 0, boost: 2}) > glowLevel({kind: 'haupt', time: 0}));
  assert.equal(glowLevel({kind: 'egg', time: 0, boost: 3}), 0);
  assert.ok(glowLevel({kind: 'haupt', time: 1.75, boost: cv.boost}) <= 0.2, 'bleibt dezent');
  assert.equal(glowLevel({kind: 'haupt', time: 0, hover: true, boost: 2}) - glowLevel({kind: 'haupt', time: 0, boost: 2}), 0.17);
});

test('Eggs: sprechende Namen für Bildleser, Hover-Etiketten bleiben kurz und neugierig', () => {
  const eggs = REGISTRY.filter(e => e.kind === 'egg');
  for (const e of eggs) { assert.ok(e.aria && e.aria.length > e.label.length, e.id); assert.ok(e.label.length <= 8, e.id); }
  const byId = id => REGISTRY.find(e => e.id === id).aria;
  assert.equal(byId('football'), 'Fußball: anstoßen');
  assert.equal(byId('headphones'), 'Kopfhörer: Musik an oder aus');
  assert.match(byId('gamepad'), /Pong/);
  assert.match(byId('fairy_lights'), /Farbe/);
});

test('Eggs: für jedes Egg ist eine Aktion eingehängt, kein „Kommt bald“ mehr', async () => {
  const {EGG_IDS} = await import('./eggs/index.js');
  assert.deepEqual([...EGG_IDS].sort(), REGISTRY.filter(e => e.kind === 'egg').map(e => e.id).sort());
});

// Befund I: Das Schwebeetikett lag über dem Bildschirminhalt der Monitore. Mit avoid (Pixelrechteck der Bildfläche)
// weicht es über oder unter die Fläche aus; ohne avoid bleibt alles wie bisher.
test('Etikett: weicht der Bildschirmfläche aus (darüber, sonst darunter), bleibt im Bild', () => {
  const vp = {vw: 1280, vh: 800, w: 80, h: 26};
  const avoid = {left: 500, top: 300, right: 800, bottom: 450};
  const overlaps = (r, a) => r.left < a.right && r.left + 80 > a.left && r.top < a.bottom && r.top + 26 > a.top;
  const r = placeLabel({x: 600, y: 350, ...vp, avoid});
  assert.ok(!overlaps(r, avoid), JSON.stringify(r));
  assert.ok(r.top + 26 <= avoid.top, 'darüber');
  const low = placeLabel({x: 600, y: 40, ...vp, avoid: {left: 500, top: 20, right: 800, bottom: 200}});
  assert.ok(low.top >= 200, 'kein Platz darüber: darunter');
  assert.deepEqual(placeLabel({x: 100, y: 100, ...vp, avoid}), {left: 114, top: 118}, 'abseits der Fläche unverändert');
  assert.deepEqual(placeLabel({x: 600, y: 350, ...vp}), {left: 614, top: 368}, 'ohne avoid unverändert');
});
