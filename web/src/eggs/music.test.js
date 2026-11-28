import test from 'node:test';
import assert from 'node:assert/strict';
import {SONG, loopSeconds, schedule, midiToFreq, nextVolume, START_GAIN, MASTER_MAX, VOLUME_MIN, fadeSeconds} from './music.js';

const events = schedule();
const beat = 60 / SONG.bpm;
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('Eigenkomposition: 112 BPM, 8 Takte im Vierviertel, Schleife taktgenau', () => {
  assert.equal(SONG.bpm, 112); assert.equal(SONG.bars, 8); assert.equal(SONG.beatsPerBar, 4);
  assert.ok(near(loopSeconds(), 32 * 60 / 112));
  assert.ok(loopSeconds() > 16.9 && loopSeconds() < 17.3);
  assert.match(SONG.note, /Eigenkomposition/);
});

test('Ereignisse liegen innerhalb der Schleife und auf dem Achtelraster', () => {
  for (const e of events) { assert.ok(e.t >= 0 && e.t + e.dur <= loopSeconds() + 1e-9, JSON.stringify(e)); const eighths = e.t / (beat / 2); assert.ok(Math.abs(eighths - Math.round(eighths)) < 1e-9, `Raster ${e.kind} ${e.t}`); }
});

test('Schlagzeug: Kick auf jedem Viertel, Klatschen auf 2 und 4, Hi-Hat auf den Achtel-Offbeats', () => {
  const of = k => events.filter(e => e.kind === k);
  assert.equal(of('kick').length, 32);
  of('kick').forEach((e, i) => assert.ok(near(e.t, i * beat)));
  assert.equal(of('clap').length, 16);
  of('clap').forEach(e => { const b = Math.round(e.t / beat) % 4; assert.ok(b === 1 || b === 3); });
  assert.equal(of('hat').length, 32);
  of('hat').forEach(e => assert.ok(near((e.t / (beat / 2)) % 2, 1)));
});

test('Töne: Bass, Akkorde und Melodie im sinnvollen Bereich, Melodie in a-Moll-Pentatonik', () => {
  const of = k => events.filter(e => e.kind === k);
  for (const e of of('bass')) assert.ok(e.midi >= 28 && e.midi <= 56, `Bass ${e.midi}`);
  for (const e of of('chord')) assert.ok(e.midi >= 45 && e.midi <= 79, `Akkord ${e.midi}`);
  const lead = of('lead');
  assert.ok(lead.length >= 12);
  for (const e of lead) { assert.ok(e.midi >= 64 && e.midi <= 88, `Lead ${e.midi}`); assert.ok([9, 0, 2, 4, 7].includes(e.midi % 12), `Tonleiter ${e.midi}`); }
  assert.ok(of('chord').length >= 8 * 3, 'drei bis vier Töne je Takt');
});

test('Frequenzen: a1 = 440 Hz bei MIDI 69', () => { assert.equal(midiToFreq(69), 440); assert.ok(near(midiToFreq(57), 220)); });

test('Lautstärke: leise Startlautstärke, begrenzt, in kleinen Schritten', () => {
  assert.equal(START_GAIN, 0.15);
  assert.ok(MASTER_MAX <= 0.3);
  assert.ok(nextVolume(0.15, 1) > 0.15 && nextVolume(0.15, 1) <= 0.2);
  assert.ok(nextVolume(0.15, -1) < 0.15);
  assert.equal(nextVolume(MASTER_MAX, 1), MASTER_MAX);
  assert.equal(nextVolume(VOLUME_MIN, -1), VOLUME_MIN, 'leiser geht bis zu einer Untergrenze, ganz aus ist „Musik aus“');
});

test('Ein- und Ausblenden weich', () => { assert.ok(fadeSeconds.in >= 0.4 && fadeSeconds.out >= 0.4); });
