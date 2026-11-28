import test from 'node:test';
import assert from 'node:assert/strict';
import {bakedLightRequested, lightMapIntensity, blenderToThree, bakedEncode, bakedDecode, bakedKnee, loadMetas} from './baked-light.js';

test('gebackenes Licht ist Standard, ?licht=live schaltet es ab', () => {
  assert.equal(bakedLightRequested(''), true);
  assert.equal(bakedLightRequested('?view=room'), true);
  assert.equal(bakedLightRequested('?licht=gebacken&view=room'), true);
  assert.equal(bakedLightRequested('?licht=live'), false);
  assert.equal(bakedLightRequested('?licht=live&flaechen=3'), false);
});

test('Lightmap-Faktor hebt Lambert-1/PI und PNG-Teiler auf', () => {
  assert.equal(lightMapIntensity(1), Math.PI);
  assert.equal(lightMapIntensity(8), 8 * Math.PI);
});

test('Blender-Richtung wird zu three (x, z, -y)', () => {
  assert.deepEqual(blenderToThree([1, 2, 3]), [1, 3, -2]);
});

test('?flaechen=0 ist Live-Licht ohne Oberflächen, 1 bis 3 bleiben gebacken', () => {
  assert.equal(bakedLightRequested('?flaechen=0'), false);
  assert.equal(bakedLightRequested('?flaechen=3&view=desk'), true);
  assert.equal(bakedLightRequested('?flaechen=1'), true);
  assert.equal(bakedLightRequested('?flaechen=2'), true);
  assert.equal(bakedLightRequested('?flaechen=4'), true);
});

// R4: Knie-Kodierung der Lightmaps (bake_light.py, save_lightmap): gespeichert wird y = x / (x + knee) im sRGB-Verlauf,
// damit dunkle Flächen (Nacht) viele Codewerte bekommen statt der untersten paar.
test('Knie-Kodierung: Hin und zurück ergibt den Bakewert', () => {
  // bis knee * 200 (darüber kappt der letzte Codewert bei knee * 255; nachts liegt das Hellste bei etwa knee * 50)
  for (const knee of [0.05, 0.4, 2]) for (const x of [0, 0.003, 0.03, 0.4, 3, 20].filter(v => v <= knee * 200)) {
    assert.ok(Math.abs(bakedDecode(bakedEncode(x, knee), knee) - x) < 1e-9 * (1 + x));
  }
});

test('Knie-Kodierung: knee 0 heißt alter linearer Stand (Wert bleibt)', () => {
  assert.equal(bakedDecode(0.25, 0), 0.25);
  assert.equal(bakedKnee({scale: 7}), 0);
  assert.equal(bakedKnee({scale: 1, encoding: 'knee', knee: 0.13}), 0.13);
});

test('Knie-Kodierung: weißer Texel wird nicht unendlich', () => {
  assert.ok(Number.isFinite(bakedDecode(1, 0.1)));
  assert.equal(bakedDecode(1, 0.1), 0.1 * 255);
});

test('Knie-Kodierung: ein Codewert im Wandbereich ist feiner als 3 % (vorher über 10 %)', () => {
  const srgbDecode = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const knee = 0.13, wall = 0.028;   // Nacht: Median 0,13, Wand 0,028 (gemessen, R4)
  const code = Math.round(255 * (bakedEncode(wall, knee) ** (1 / 2.4) * 1.055 - 0.055));
  const step = bakedDecode(srgbDecode((code + 1) / 255), knee) / bakedDecode(srgbDecode(code / 255), knee) - 1;
  assert.ok(step < 0.03, `Schritt ${step}`);
});

// L1: vier Stimmungen (Morgen, Tag, Abend, Nacht); fehlt eine Datei, bricht das Laden ab.
test('Stimmungsdaten: alle vier Dateien werden geladen, eine fehlende bricht ab', async () => {
  const files = {'x_day.json': {knee: 1}, 'x_dusk.json': {knee: 2}, 'x_night.json': {knee: 3}, 'x_dawn.json': {knee: 4}};
  const fakeFetch = async url => (files[url] ? {ok: true, json: async () => files[url]} : {ok: false, status: 404, json: async () => { throw new Error('404'); }});
  const metas = await loadMetas(['day', 'dusk', 'night', 'dawn'], m => `x_${m}.json`, fakeFetch);
  assert.deepEqual(Object.keys(metas), ['day', 'dusk', 'night', 'dawn']);
  assert.equal(metas.night.knee, 3);
  await assert.rejects(loadMetas(['day', 'dawn'], m => `x_${m}.json`, async url => (url === 'x_day.json' ? {ok: true, json: async () => ({})} : {ok: false, status: 404})), /dawn/);
  await assert.rejects(loadMetas(['day'], m => `x_${m}.json`, async () => ({ok: false, status: 404})), /day/);
});
