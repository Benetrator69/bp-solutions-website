import test from 'node:test';
import assert from 'node:assert/strict';
import {createSound} from './sound.js';
import {createBeatsPlayer} from './beats-player.js';

class FakeNode { constructor() { this.out = []; this.gain = {value: 1}; } connect(n) { this.out.push(n); return n; } disconnect() {} getFloatTimeDomainData(a) { a.fill(0.25); } }
class FakeCtx {
  constructor() { FakeCtx.made++; this.state = 'suspended'; this.destination = new FakeNode(); this.resumed = 0; this.suspended = 0; }
  createGain() { return new FakeNode(); } createAnalyser() { return new FakeNode(); } createMediaElementSource(a) { this.media = a; return new FakeNode(); }
  resume() { this.resumed++; this.state = 'running'; return Promise.resolve(); } suspend() { this.suspended++; return Promise.resolve(); }
}
FakeCtx.made = 0;
class FakeAudio {
  constructor() { this.handlers = {}; this.src = ''; this.paused = true; FakeAudio.last = this; }
  addEventListener(type, fn) { this.handlers[type] = fn; }
  play() { if (FakeAudio.fail) return Promise.reject(Object.assign(new Error('x'), {name: 'NotSupportedError'})); this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

test('sound: Kontext erst bei unlock, nur einmal, nie suspend', () => {
  const s = createSound({Ctx: FakeCtx});
  assert.equal(s.ctx, null);
  const seen = [];
  s.onReady(c => seen.push(c));
  const c = s.unlock();
  assert.equal(s.unlock(), c);
  assert.equal(seen.length, 1);
  assert.ok(c.resumed >= 1);
  assert.equal(c.suspended, 0);
  assert.equal(createSound({Ctx: undefined}).unlock(), null);
});

test('player: Play lädt den gewählten Track, Wechsel beim Spielen spielt den neuen, Pause hält an', async () => {
  const sound = createSound({Ctx: FakeCtx});
  const p = createBeatsPlayer({sound, base: 'https://bp-solutions.at/raum/', Audio: FakeAudio});
  const states = [];
  p.subscribe(s => states.push(s));
  await p.play();
  assert.equal(FakeAudio.last.src, 'https://bp-solutions.at/raum/lofi/lofi-1.m4a');
  assert.equal(FakeAudio.last.loop, true);
  assert.equal(FakeAudio.last.preload, 'none');
  assert.equal(p.state.playing, true);
  await p.select(3);
  assert.equal(FakeAudio.last.src, 'https://bp-solutions.at/raum/lofi/lofi-3.m4a');
  assert.equal(p.state.playing, true);
  const buf = new Float32Array(8);
  assert.equal(p.wave(buf), true);
  assert.equal(buf[0], 0.25);
  p.pause();
  assert.equal(FakeAudio.last.paused, true);
  assert.equal(p.wave(buf), false);
  p.setVolume(0.3);
  assert.equal(p.state.volume, 0.3);
  assert.ok(states.length >= 3);
});

test('player: Fehler beim Laden setzt Fehlerzustand, Erneut versuchen spielt wieder', async () => {
  const p = createBeatsPlayer({sound: createSound({Ctx: FakeCtx}), base: 'https://x/', Audio: FakeAudio});
  FakeAudio.fail = true;
  await p.play();
  assert.deepEqual([p.state.playing, p.state.error], [false, true]);
  FakeAudio.fail = false;
  await p.play();
  assert.deepEqual([p.state.playing, p.state.error], [true, false]);
  FakeAudio.last.handlers.error();
  assert.equal(p.state.error, true);
});

test('player: System-Pause und -Play (Medientaste, Kopfhörer) folgen dem Element, Quellwechsel-Pause zählt nicht', async () => {
  const p = createBeatsPlayer({sound: createSound({Ctx: FakeCtx}), base: 'https://x/', Audio: FakeAudio});
  await p.play();
  FakeAudio.last.handlers.pause();
  assert.equal(p.state.playing, false);
  FakeAudio.last.handlers.play();
  assert.equal(p.state.playing, true);
  // Titelwechsel: das Element pausiert beim Setzen von src, das darf den Wechsel nicht abbrechen
  const a = FakeAudio.last, orig = a.play.bind(a);
  a.play = () => { a.handlers.pause(); return orig(); };
  await p.select(2);
  assert.equal(p.state.playing, true);
});

test('player: seek setzt currentTime, ohne Element ohne Wirkung', async () => {
  const p = createBeatsPlayer({sound: createSound({Ctx: FakeCtx}), base: 'https://x/', Audio: FakeAudio});
  p.seek(5);
  await p.play();
  p.seek(275);
  assert.equal(FakeAudio.last.currentTime, 275);
});
