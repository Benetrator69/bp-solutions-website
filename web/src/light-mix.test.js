import test from 'node:test';
import assert from 'node:assert/strict';
import {roomTime} from './time.js';
import {moodWeights, topMoods, startMoods, wantedMoods, renormalize, MOODS} from './light-mix.js';
const at = (h, m = 0) => new Date(2026, 10, 14, h, m, 0);
const w = date => moodWeights(roomTime(date));
const sum = g => MOODS.reduce((s, m) => s + g[m], 0);

test('fünf Stimmungen: Tag, Abend, Nacht, Morgen, trüb (Reihenfolge = Lightmap-Kanal im Shader)', () => {
  assert.deepEqual(MOODS, ['day', 'dusk', 'night', 'dawn', 'trueb']);
});

test('Gewichte summieren sich zu 1 und sind nie negativ, jede Minute des Tages', () => {
  for (let minute = 0; minute < 1440; minute++) {
    const g = w(at(0, minute));
    for (const m of MOODS) assert.ok(g[m] >= 0 && g[m] <= 1, `${minute} ${m}`);
    assert.ok(Math.abs(sum(g) - 1) < 1e-12, `${minute}`);
  }
});
test('Gewichte sind stetig über alle Minuten inklusive Mittag und Mitternacht', () => {
  for (let minute = 0; minute < 1440; minute++) {
    const a = w(at(0, minute)), b = w(at(0, minute + 1));
    for (const m of MOODS) assert.ok(Math.abs(a[m] - b[m]) < 0.03, `${minute}: ${m} ${a[m]} -> ${b[m]}`);
  }
});
test('Ankerzeiten: 7 Uhr Morgen, 13 Uhr Tag, 18 Uhr Abend, 23 Uhr Nacht (je mindestens 0,9)', () => {
  assert.ok(w(at(7)).dawn >= 0.9, JSON.stringify(w(at(7))));
  assert.ok(w(at(13)).day >= 0.9);
  assert.ok(w(at(18)).dusk >= 0.9);
  assert.ok(w(at(23)).night >= 0.9);
});
test('Morgens kein Abendlicht und abends kein Morgenlicht', () => {
  for (const h of [5, 6, 7, 8, 9, 10]) assert.ok(w(at(h)).dusk < 1e-3, `${h} Uhr`);
  for (const h of [15, 17, 18, 19, 20, 22]) assert.ok(w(at(h)).dawn < 1e-3, `${h} Uhr`);
});
test('ohne Uhrzeit (alter Aufruf) zählt die Wärme als Abend', () => {
  const g = moodWeights({daylight: 1, warmth: 0.5});
  assert.equal(g.dusk, 0.5); assert.equal(g.dawn, 0);
});

test('Start lädt nur, was sichtbar zählt: 13 Uhr nur Tag, Übergänge höchstens zwei', () => {
  assert.deepEqual(startMoods(w(at(13))), ['day']);
  assert.deepEqual(startMoods(w(at(23))), ['night']);
  assert.deepEqual(startMoods(w(at(7))), ['dawn']);
  const mixed = startMoods(w(at(8, 40)));
  assert.equal(mixed.length, 2); assert.ok(mixed.includes('dawn') && mixed.includes('day'), mixed.join());
  assert.ok(startMoods({day: .4, dusk: .3, night: .3, dawn: 0}).length <= 2);
  assert.deepEqual(startMoods({day: 0, dusk: 0, night: 0, dawn: 0}), ['day']);
});

test('Umnormieren auf die geladenen Stimmungen', () => {
  assert.deepEqual(topMoods(w(at(13))).slice(0, 1), ['day']);
  const r = renormalize({day: .2, dusk: .5, night: .3, dawn: 0}, new Set(['dusk', 'night']));
  assert.ok(Math.abs(r.dusk - .625) < 1e-12 && r.day === 0 && r.dawn === 0);
  assert.equal(renormalize({day: 0, dusk: 0, night: 1, dawn: 0}, new Set(['day'])).day, 1);
});

test('Nachladen erst ab 1 % Gewicht: am Nachmittag bis 14 Uhr bleibt es beim Tag', () => {
  for (const [h, m] of [[13, 0], [13, 30], [14, 0]]) assert.deepEqual(wantedMoods(w(at(h, m))), ['day'], `${h}:${m}`);
  assert.ok(wantedMoods(w(at(16, 0))).includes('dusk'));
  assert.deepEqual(wantedMoods({day: .995, dusk: .005, night: 0, dawn: 0}), ['day']);
});

const wk = (date, kind) => moodWeights(roomTime(date), kind);

test('klares Wetter: trüb bleibt 0, Gewichte wie ohne Wetter', () => {
  for (let m = 0; m < 24 * 60; m += 7) {
    const date = at(Math.floor(m / 60), m % 60);
    assert.deepEqual(wk(date, 'klar'), w(date));
    assert.equal(wk(date, 'klar').trueb, 0);
  }
});

test('trübes Wetter: kein Tageslicht mit Sonne, Wärme × 0,3, Summe 1, stetig', () => {
  for (const kind of ['bewoelkt', 'regen', 'schnee', 'nebel']) {
    let prev = null;
    for (let m = 0; m < 24 * 60; m++) {
      const g = wk(at(Math.floor(m / 60), m % 60), kind);
      assert.equal(g.day, 0);
      assert.ok(Math.abs(sum(g) - 1) < 1e-9);
      assert.ok(MOODS.every(k => g[k] >= 0));
      if (prev) assert.ok(MOODS.every(k => Math.abs(g[k] - prev[k]) < 0.02), `Sprung um ${m} min`);
      prev = g;
    }
    assert.ok(wk(at(13), kind).trueb > 0.9);
    assert.ok(wk(at(23), kind).night > 0.9);
    const clear = w(at(7)), dull = wk(at(7), kind);
    assert.ok(Math.abs(dull.dawn - 0.3 * clear.dawn) < 1e-9);
  }
});
