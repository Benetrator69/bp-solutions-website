import test from 'node:test';
import assert from 'node:assert/strict';
import {BPM, DISCO_PALETTE, DISCO_LIMITS, relLuma, discoColor, createDisco, measure} from './disco.js';

test('Palette: kein hartes Rot, ähnliche Helligkeit der Farben', () => {
  for (const c of DISCO_PALETTE) { assert.match(c, /^#[0-9A-F]{6}$/i); const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); assert.ok(!(r > 200 && g < 80 && b < 80), `zu rot: ${c}`); }
  const l = DISCO_PALETTE.map(relLuma);
  assert.ok(Math.max(...l) - Math.min(...l) <= DISCO_LIMITS.maxLumaStep, l.join());
});

test('Taktgeber: 112 BPM, Farbe wechselt weich im Viertelraster', () => {
  assert.equal(BPM, 112);
  const beat = 60 / BPM;
  assert.equal(discoColor(0).index, 0);
  assert.equal(discoColor(beat * 4 + 0.001).index, 1, 'nach vier Vierteln die nächste Farbe');
  const a = discoColor(beat * 3.0).color, b = discoColor(beat * 3.5).color, c = discoColor(beat * 4.0).color;
  assert.notEqual(a, b); assert.notEqual(b, c);
});

test('Sicherheitsgrenzen: höchstens 1 Hz, geringe Amplitude, kein Blitzen über 30 Sekunden', () => {
  const m = measure(30);
  assert.ok(m.flashHz <= DISCO_LIMITS.maxFlashHz, `Frequenz ${m.flashHz}`);
  assert.ok(m.maxLumaStep <= DISCO_LIMITS.maxLumaStep, `Stufe ${m.maxLumaStep}`);
  assert.ok(m.maxLumaPerSecond <= DISCO_LIMITS.maxLumaPerSecond, `Rate ${m.maxLumaPerSecond}`);
  assert.ok(DISCO_LIMITS.maxFlashHz <= 1 && DISCO_LIMITS.maxFlashHz < 3);
  assert.ok(DISCO_LIMITS.opacity <= 0.3);
});

function fakeAdapter() {
  const state = {tint: null, opacity: 0, shown: false, extra: 'x'};
  return {state, snapshot: () => structuredClone(state), restore: s => Object.assign(state, structuredClone(s)),
    apply: (color, opacity) => { state.tint = color; state.opacity = opacity; state.shown = true; }};
}

test('Ausschalten stellt den Raum exakt wieder her', () => {
  const adapter = fakeAdapter(), before = structuredClone(adapter.state);
  const disco = createDisco({adapter, reduced: false});
  disco.start(); disco.update(1.3); disco.update(4.4);
  assert.notDeepEqual(adapter.state, before);
  disco.stop();
  assert.deepEqual(adapter.state, before);
  disco.stop();
  assert.deepEqual(adapter.state, before, 'doppeltes Stoppen ändert nichts');
});

test('reduzierte Bewegung: kein Lichtwechsel, Raum bleibt unberührt', () => {
  const adapter = fakeAdapter(), before = structuredClone(adapter.state);
  const disco = createDisco({adapter, reduced: true});
  disco.start(); disco.update(2); disco.update(9);
  assert.deepEqual(adapter.state, before);
  assert.equal(disco.running, true);
  disco.stop(); assert.deepEqual(adapter.state, before); assert.equal(disco.running, false);
});
