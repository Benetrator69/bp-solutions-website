import test from 'node:test';
import assert from 'node:assert/strict';
import {sketchSeries, sketchPath, BULL_BEAR, SKETCH_CAPTION} from './bull-bear.js';

test('Skizze: deterministisch, immer gleich, im Bereich 0 bis 1', () => {
  const a = sketchSeries(7, 48), b = sketchSeries(7, 48);
  assert.deepEqual(a, b);
  assert.equal(a.length, 48);
  assert.ok(a.every(v => v >= 0 && v <= 1));
  assert.notDeepEqual(sketchSeries(8, 48), a);
});

test('Skizze: sieht nach Auf und Ab aus, nicht nach Gerade (keine echten Kurse)', () => {
  const s = sketchSeries(7, 48);
  let ups = 0, downs = 0; for (let i = 1; i < s.length; i++) (s[i] > s[i - 1] ? ups++ : downs++);
  assert.ok(ups > 10 && downs > 10, `${ups}/${downs}`);
  assert.ok(Math.max(...s) - Math.min(...s) > 0.5, 'füllt die Höhe');
});

test('Pfad: gültiger SVG-Pfad in den Grenzen der Zeichenfläche', () => {
  const d = sketchPath(sketchSeries(7, 10), 200, 80, 6);
  assert.match(d, /^M[\d.]+ [\d.]+( L[\d.]+ [\d.]+){9}$/);
  for (const m of [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)]) { assert.ok(+m[1] >= 0 && +m[1] <= 200 && +m[2] >= 0 && +m[2] <= 80); }
});

test('Texte: genau der Wortlaut des Nutzers, an einer Stelle', () => {
  assert.deepEqual(BULL_BEAR, {heading: 'Bulle oder Bär?', text: 'Ich frage die Daten, Minute für Minute. Die Antwort steht noch aus.', button: 'Mitrechnen?'});
  assert.ok(Object.isFrozen(BULL_BEAR));
});

test('Texte: keine Ergebnisse, keine Prognosewerte, keine Anlagehinweise', () => {
  const all = Object.values(BULL_BEAR).join(' ');
  assert.doesNotMatch(all, /prognos|vorhersag|ergebnis|treffer|genauigkeit|kauf|verkauf|rendite|gewinn|verlust|empfehl|anlage|invest|signal|erfolg|long|short|kursziel/i);
  assert.doesNotMatch(all, /\d/, 'keine Zahlen, also keine Werte');
  assert.doesNotMatch(all, /%|€|\$|punkte/i);
  assert.match(SKETCH_CAPTION, /Skizze/);
  assert.match(SKETCH_CAPTION, /erfunden/);
});
