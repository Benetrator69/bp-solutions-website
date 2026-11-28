import test from 'node:test';
import assert from 'node:assert/strict';
import {pixelRatioFor, roomCovered, isPhoneLayout, PHONE_MAX_RATIO} from './render-policy.js';

test('Pixeldichte: Handy gedeckelt, Desktop wie bisher bis 2', () => {
  assert.equal(PHONE_MAX_RATIO, 1.5);
  assert.equal(pixelRatioFor({devicePixelRatio: 3, phone: true}), 1.5);
  assert.equal(pixelRatioFor({devicePixelRatio: 2, phone: true}), 1.5);
  assert.equal(pixelRatioFor({devicePixelRatio: 1, phone: true}), 1);
  assert.equal(pixelRatioFor({devicePixelRatio: 3, phone: false}), 2);
  assert.equal(pixelRatioFor({devicePixelRatio: 1.25, phone: false}), 1.25);
  assert.equal(pixelRatioFor({devicePixelRatio: undefined, phone: true}), 1);
});

test('Handy-Layout: schmal und grobe Zeigerart', () => {
  assert.equal(isPhoneLayout({width: 390, coarse: true}), true);
  assert.equal(isPhoneLayout({width: 649, coarse: true}), true);
  assert.equal(isPhoneLayout({width: 650, coarse: true}), false);
  assert.equal(isPhoneLayout({width: 844, coarse: true}), false, 'Querformat nutzt die Desktop-Standpunkte');
  assert.equal(isPhoneLayout({width: 390, coarse: false}), false, 'schmales Desktop-Fenster bleibt beim alten Layout');
});

test('Raum verdeckt: nur wenn eine Nahansicht ihn auf schmalen Bildschirmen ganz überdeckt (Chat, Desktop, Handy-Simulator)', () => {
  assert.equal(roomCovered({openIndex: 0, width: 390}), true);
  assert.equal(roomCovered({openIndex: 1, width: 390}), true);
  assert.equal(roomCovered({openIndex: 2, width: 390}), true);
  assert.equal(roomCovered({openIndex: 3, width: 390}), false, 'Notizbuch lässt oben einen Streifen frei');
  assert.equal(roomCovered({openIndex: 4, width: 390}), false);
  assert.equal(roomCovered({openIndex: 5, width: 390}), false);
  assert.equal(roomCovered({openIndex: -1, width: 390}), false);
  assert.equal(roomCovered({openIndex: 0, width: 1280}), false, 'Desktop zeigt den Raum um den Monitor');
});

// W9: Querformat am Handy (z. B. 844 × 390) nutzt das Desktop-Layout, bekommt aber denselben Pixeldeckel wie das Hochformat.
import {smallTouch} from './render-policy.js';
test('Pixeldeckel auch im Querformat kleiner Touch-Geräte', () => {
  assert.equal(smallTouch({width: 844, height: 390, coarse: true}), true);
  assert.equal(smallTouch({width: 390, height: 844, coarse: true}), true);
  assert.equal(smallTouch({width: 1024, height: 768, coarse: true}), false, 'Tablet');
  assert.equal(smallTouch({width: 844, height: 390, coarse: false}), false, 'kleines Desktop-Fenster');
  assert.equal(pixelRatioFor({devicePixelRatio: 3, phone: smallTouch({width: 844, height: 390, coarse: true})}), 1.5);
});
