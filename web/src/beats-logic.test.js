import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BEATS_TRACKS, BEATS_SUBTITLE, BEATS_ERROR, blockSeconds, phaseOk, initialBeats, beatsStep} from './beats-logic.js';

test('vier Titel wie die Videos, Dateien lofi-1..4, keine Wirkungs- oder Frequenzangaben', () => {
  assert.deepEqual(BEATS_TRACKS.map(t => t.title), ['total focus.', 'focus music.', 'calm focus.', 'deep focus.']);
  assert.deepEqual(BEATS_TRACKS.map(t => t.file), ['lofi/lofi-1.m4a', 'lofi/lofi-2.m4a', 'lofi/lofi-3.m4a', 'lofi/lofi-4.m4a']);
  assert.equal(BEATS_SUBTITLE, 'Schleife · Kopfhörer für den Binaural-Effekt');
  assert.equal(BEATS_ERROR, 'Der Track lädt gerade nicht.');
  const texte = [BEATS_SUBTITLE, BEATS_ERROR, ...BEATS_TRACKS.map(t => t.title)].join(' ');
  assert.doesNotMatch(texte, /hz|alpha|beta|theta|konzentr|gesund|wirk/i);
});

test('Schleifen phasenrichtig: Vielfaches des Takt-Blocks und ganze Sekunden (Binaural-Sinus passt an der Naht)', () => {
  assert.deepEqual(BEATS_TRACKS.map(t => [t.bpm, t.carrier, t.beat, t.loop]), [[72, 200, 10, 280], [80, 220, 14, 300], [70, 180, 6, 288], [84, 210, 12, 320]]);
  assert.equal(blockSeconds(80), 12);
  for (const t of BEATS_TRACKS) assert.ok(phaseOk(t), t.title);
  assert.ok(!phaseOk({bpm: 72, carrier: 200, beat: 10, loop: 300}), '300 s sind bei 72 BPM kein ganzer Block');
  assert.ok(!phaseOk({bpm: 80, carrier: 200, beat: 10, loop: 300.5}), 'halbe Sekunde passt nicht zum Sinus');
});

test('Skript nutzt dieselben Längen wie BEATS_TRACKS', () => {
  const sh = readFileSync(new URL('../tools/lofi_schleifen.sh', import.meta.url), 'utf8');
  for (const t of BEATS_TRACKS) assert.match(sh, new RegExp(`\\b${t.id} ${t.bpm} ${t.loop}\\b`), t.title);
});

test('Player-Zustand: wählen, spielen, pausieren, Lautstärke, Fehler', () => {
  const s = initialBeats();
  assert.deepEqual(s, {track: 1, playing: false, volume: 0.7, error: false});
  assert.equal(beatsStep(s, {type: 'select', id: 1}), s);
  assert.equal(beatsStep(s, {type: 'select', id: 9}), s);
  assert.equal(beatsStep(s, {type: 'select', id: 3}).track, 3);
  const p = beatsStep(s, {type: 'play'});
  assert.equal(p.playing, true);
  assert.equal(beatsStep(p, {type: 'play'}), p);
  assert.equal(beatsStep(p, {type: 'toggle'}).playing, false);
  assert.equal(beatsStep(s, {type: 'pause'}), s);
  assert.equal(beatsStep(s, {type: 'volume', value: 2}).volume, 1);
  assert.equal(beatsStep(s, {type: 'volume', value: 'x'}).volume, 0);
  const e = beatsStep(p, {type: 'error'});
  assert.deepEqual([e.playing, e.error], [false, true]);
  assert.equal(beatsStep(e, {type: 'play'}).error, false, 'Erneut versuchen löscht den Fehler');
  assert.equal(beatsStep(e, {type: 'select', id: 2}).error, false);
});
