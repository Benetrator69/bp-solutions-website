import test from 'node:test';
import assert from 'node:assert/strict';
import {SEASONS, seasonFor, weatherFor, dayKey, KINDS, WEATHER_TABLE, WEATHER_LEVELS, blendLevels, windFor} from './weather.js';

const d = (y, m, t, h = 12) => new Date(y, m - 1, t, h, 0, 0);

test('vier Jahreszeiten in fester Reihenfolge', () => {
  assert.deepEqual(SEASONS, ['fruehling', 'sommer', 'herbst', 'winter']);
  assert.deepEqual(Object.keys(WEATHER_TABLE).sort(), [...SEASONS].sort());
});

test('Jahreszeit nach Monat: Mär–Mai Frühling, Jun–Aug Sommer, Sep–Nov Herbst, Dez–Feb Winter', () => {
  const want = {1: 'winter', 2: 'winter', 3: 'fruehling', 4: 'fruehling', 5: 'fruehling', 6: 'sommer', 7: 'sommer', 8: 'sommer',
    9: 'herbst', 10: 'herbst', 11: 'herbst', 12: 'winter'};
  for (const [m, s] of Object.entries(want)) assert.equal(seasonFor(d(2026, Number(m), 15)), s, `Monat ${m}`);
  for (const [y, m, t, h, s] of [[2026, 2, 28, 23, 'winter'], [2026, 3, 1, 0, 'fruehling'], [2026, 5, 31, 23, 'fruehling'],
    [2026, 6, 1, 0, 'sommer'], [2026, 8, 31, 23, 'sommer'], [2026, 9, 1, 0, 'herbst'], [2026, 11, 30, 23, 'herbst'], [2026, 12, 1, 0, 'winter']]) {
    assert.equal(seasonFor(d(y, m, t, h)), s, `${t}.${m}.`);
  }
});

test('Frühlingstabelle: Summe 1, kein Schnee, Werte laut Plan', () => {
  assert.deepEqual(WEATHER_TABLE.fruehling, {klar: 0.45, bewoelkt: 0.20, regen: 0.25, nebel: 0.10});
});

test('dayKey nutzt Ortszeit', () => {
  assert.equal(dayKey(d(2026, 12, 1, 0)), '2026-12-01');
  assert.equal(dayKey(d(2026, 2, 9, 23)), '2026-02-09');
});

test('gleicher Tag → gleiches Wetter, egal welche Uhrzeit', () => {
  for (let t = 1; t <= 28; t++) {
    const a = weatherFor(d(2026, 7, t, 0)), b = weatherFor(d(2026, 7, t, 23));
    assert.deepEqual(a, b);
  }
});

test('Verteilung über 20 Jahre: je Jahreszeit höchstens ±3 Prozentpunkte von der Tabelle', () => {
  const count = Object.fromEntries(SEASONS.map(k => [k, {}])), total = Object.fromEntries(SEASONS.map(k => [k, 0]));
  for (let day = new Date(2026, 0, 1, 12); day.getFullYear() < 2046; day.setDate(day.getDate() + 1)) {
    const w = weatherFor(day);
    count[w.season][w.kind] = (count[w.season][w.kind] || 0) + 1; total[w.season]++;
  }
  for (const season of Object.keys(WEATHER_TABLE)) for (const [kind, p] of Object.entries(WEATHER_TABLE[season])) {
    const share = (count[season][kind] || 0) / total[season];
    assert.ok(Math.abs(share - p) <= 0.03, `${season}/${kind}: ${share.toFixed(3)} statt ${p}`);
  }
});

test('Winter nie Regen, Frühling, Sommer und Herbst nie Schnee', () => {
  for (const season of Object.keys(WEATHER_TABLE)) {
    const kinds = Object.keys(WEATHER_TABLE[season]);
    assert.ok(kinds.every(k => KINDS.includes(k)));
    if (season === 'winter') assert.ok(!kinds.includes('regen')); else assert.ok(!kinds.includes('schnee'));
    const sum = Object.values(WEATHER_TABLE[season]).reduce((s, p) => s + p, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9);
  }
});

test('URL-Schalter ?wetter= und ?jahreszeit=, ungültige Werte werden ignoriert', () => {
  const day = d(2026, 7, 10);
  assert.equal(weatherFor(day, '?wetter=schnee').kind, 'schnee');
  assert.equal(weatherFor(day, '?jahreszeit=winter').season, 'winter');
  assert.equal(weatherFor(day, '?jahreszeit=fruehling').season, 'fruehling');
  assert.deepEqual(weatherFor(day, '?wetter=hagel&jahreszeit=lenz'), weatherFor(day, ''));
});

test('Wetterstärken: klar ist leer und voll warm, trübe Arten haben Wärme 0,3', () => {
  assert.deepEqual(WEATHER_LEVELS.klar, {cloud: 0, rain: 0, snow: 0, fog: 0, warm: 1, waves: 0.5});
  for (const k of KINDS.filter(k => k !== 'klar')) assert.equal(WEATHER_LEVELS[k].warm, 0.3);
  assert.equal(WEATHER_LEVELS.regen.rain, 1); assert.equal(WEATHER_LEVELS.schnee.snow, 1); assert.equal(WEATHER_LEVELS.nebel.fog, 1);
});

test('Überblenden: linear, begrenzt auf 0…1', () => {
  const a = WEATHER_LEVELS.klar, b = WEATHER_LEVELS.regen;
  assert.deepEqual(blendLevels(a, b, 0), a);
  assert.deepEqual(blendLevels(a, b, 2), b);
  assert.equal(blendLevels(a, b, 0.5).rain, 0.5);
});

test('A2-4: Wellenstärke je Wetter', () => {
  const want = {klar: 0.5, bewoelkt: 0.6, regen: 0.8, schnee: 0.4, nebel: 0.25};
  for (const k of KINDS) assert.equal(WEATHER_LEVELS[k].waves, want[k], k);
});

test('A2-4: Wind je Kalendertag fest, nur −1 oder +1, über ein Jahr beide Richtungen 40–60 %', () => {
  assert.equal(windFor(d(2026, 7, 10, 0)), windFor(d(2026, 7, 10, 23)));
  let left = 0, n = 0;
  for (let day = new Date(2026, 0, 1, 12); day.getFullYear() < 2027; day.setDate(day.getDate() + 1)) {
    const w = windFor(day); assert.ok(w === -1 || w === 1); if (w === -1) left++; n++;
  }
  assert.ok(left / n >= 0.4 && left / n <= 0.6, `links ${(left / n).toFixed(2)}`);
});

test('A2-4: Prüfparameter ?wind=links|rechts, ungültig wird ignoriert', () => {
  const day = d(2026, 7, 10);
  assert.equal(windFor(day, '?wind=links'), -1);
  assert.equal(windFor(day, '?wind=rechts'), 1);
  assert.equal(windFor(day, '?wind=oben'), windFor(day));
});
