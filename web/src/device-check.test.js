import test from 'node:test';
import assert from 'node:assert/strict';
import {decideDevice, isSoftwareRenderer, schwachParam, THRESHOLDS} from './device-check.js';

const good = {connection: {effectiveType: '4g', saveData: false}, deviceMemory: 8, hardwareConcurrency: 8, gl: {renderer: 'ANGLE (Apple, Apple M2, OpenGL 4.1)', maxTextureSize: 16384}};

test('gute Geräte bekommen kein Angebot', () => {
  assert.deepEqual(decideDevice(good), {offer: false, reasons: []});
});

test('jedes einzelne Merkmal löst das Angebot aus und wird benannt', () => {
  const cases = [
    [{connection: {saveData: true}}, 'saveData'],
    [{connection: {effectiveType: '2g'}}, 'langsam'],
    [{connection: {effectiveType: 'slow-2g'}}, 'langsam'],
    [{deviceMemory: 2}, 'speicher'],
    [{deviceMemory: 1}, 'speicher'],
    [{hardwareConcurrency: 2}, 'kerne'],
    [{hardwareConcurrency: 1}, 'kerne'],
    [{gl: {renderer: 'Google SwiftShader', maxTextureSize: 8192}}, 'software'],
    [{gl: {renderer: 'ANGLE (Apple, Apple M2)', maxTextureSize: 2048}}, 'textur'],
  ];
  for (const [patch, reason] of cases) {
    const r = decideDevice({...good, ...patch});
    assert.equal(r.offer, true, JSON.stringify(patch));
    assert.ok(r.reasons.includes(reason), `${JSON.stringify(patch)} → ${r.reasons}`);
  }
});

test('Grenzwerte: knapp darüber bleibt unauffällig', () => {
  assert.equal(decideDevice({...good, deviceMemory: 4}).offer, false);
  assert.equal(decideDevice({...good, hardwareConcurrency: 4}).offer, false);
  assert.equal(decideDevice({...good, connection: {effectiveType: '3g'}}).offer, false);
  assert.equal(decideDevice({...good, gl: {renderer: 'Mali-G78', maxTextureSize: 4096}}).offer, false);
  assert.equal(THRESHOLDS.deviceMemory, 2); assert.equal(THRESHOLDS.cores, 2); assert.equal(THRESHOLDS.textureSize, 4096);
});

test('fehlende Angaben (Safari kennt deviceMemory nicht) lösen nichts aus', () => {
  assert.deepEqual(decideDevice({connection: undefined, deviceMemory: undefined, hardwareConcurrency: undefined, gl: null}), {offer: false, reasons: []});
  assert.equal(decideDevice({gl: {renderer: '', maxTextureSize: 0}}).offer, false);
});

test('Software-Renderer erkennen', () => {
  for (const r of ['Google SwiftShader', 'llvmpipe (LLVM 15.0.7)', 'Microsoft Basic Render Driver', 'Mesa softpipe', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)']) assert.equal(isSoftwareRenderer(r), true, r);
  for (const r of ['Apple GPU', 'Adreno (TM) 740', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)', 'Mali-G78', '']) assert.equal(isSoftwareRenderer(r), false, r);
});

test('Entscheidung per Adresse: ?schwach=ja zeigt die Karte immer, ?schwach=nein nie', () => {
  assert.equal(schwachParam('?schwach=ja'), 'ja');
  assert.equal(schwachParam('?x=1&schwach=nein'), 'nein');
  assert.equal(schwachParam(''), null);
  assert.equal(schwachParam('?schwach=vielleicht'), null);
  assert.deepEqual(decideDevice(good, 'ja'), {offer: true, reasons: ['gewählt']});
  assert.deepEqual(decideDevice({...good, deviceMemory: 1}, 'nein'), {offer: false, reasons: []});
});

test('Hinweistext nennt die Gründe sachlich, ohne „du“, und verweist auf die schlichte Version', async () => {
  const {offerText} = await import('./device-check.js');
  const t = offerText(['saveData', 'speicher']);
  assert.match(t, /Datensparmodus/); assert.match(t, /Arbeitsspeicher/); assert.match(t, /schlichte Version/);
  assert.doesNotMatch(t, /\b(du|dein\w*|dir|dich)\b/i);
  assert.match(offerText(['software']), /Grafik/);
  assert.match(offerText(['gewählt']), /schlichte Version/);
  assert.match(offerText([]), /schlichte Version/);
});

// Wunsch des Nutzers (24.11.2026): Am Handy direkt zur schlichten Version; Tablets und PCs laden den Raum.
import {isPhone, phoneRedirect} from './device-check.js';
test('Handys werden erkannt, Tablets und PCs nicht', () => {
  assert.ok(isPhone({coarse: true, screenW: 390, screenH: 844}), 'iPhone hoch');
  assert.ok(isPhone({coarse: true, screenW: 844, screenH: 390}), 'iPhone quer');
  assert.ok(isPhone({coarse: true, screenW: 412, screenH: 915}), 'Android');
  assert.ok(!isPhone({coarse: true, screenW: 768, screenH: 1024}), 'iPad');
  assert.ok(!isPhone({coarse: true, screenW: 1180, screenH: 820}), 'iPad Air quer');
  assert.ok(!isPhone({coarse: false, screenW: 390, screenH: 844}), 'kleines Fenster am PC');
  assert.ok(!isPhone({coarse: false, screenW: 1440, screenH: 900}), 'PC');
});
test('Weiterleitung am Handy, außer mit ?schwach=nein (zum Testen oder wer den Raum trotzdem will)', () => {
  const handy = {coarse: true, screenW: 390, screenH: 844};
  assert.equal(phoneRedirect(handy, ''), true);
  assert.equal(phoneRedirect(handy, '?schwach=nein'), false);
  assert.equal(phoneRedirect({coarse: false, screenW: 1440, screenH: 900}, ''), false);
});

// Wunsch des Nutzers (19.12.2026): Am Handy nicht mehr direkt umleiten, sondern wählen lassen („Am Laptop besser“).
import {withPhoneHint, offerText as offerTextHandy} from './device-check.js';
test('Handy: Auswahlkarte mit Hinweis „Laptop“, andere Gründe bleiben erhalten', () => {
  assert.deepEqual(withPhoneHint({offer: false, reasons: []}, true), {offer: true, reasons: ['handy']});
  assert.deepEqual(withPhoneHint({offer: true, reasons: ['speicher']}, true), {offer: true, reasons: ['handy', 'speicher']});
  const kein = {offer: false, reasons: []};
  assert.equal(withPhoneHint(kein, false), kein);
  assert.match(offerTextHandy(['handy']), /Laptop/);
  assert.match(offerTextHandy(['handy']), /schlichte Version/);
});
