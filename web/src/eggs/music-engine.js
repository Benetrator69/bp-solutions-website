// Egg 7: Klangerzeugung mit der Web Audio API (Eigenkomposition, siehe music.js). Keine Datei, kein Netzwerk.
import {SONG, schedule, loopSeconds, midiToFreq, nextVolume, START_GAIN, fadeSeconds} from './music.js';

function noiseBuffer(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
  let a = 12345; for (let i = 0; i < d.length; i++) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; d[i] = a / 2147483648 - 1; }   // festes Rauschen
  return b;
}

// Eine Schleife ab t0 in den Ausgang `dest` legen. events kommen aus schedule().
export function buildLoop(ctx, dest, t0, events, noise) {
  const env = (gain, t, dur, peak, attack = 0.005, release = Math.min(0.08, dur)) => {
    gain.gain.setValueAtTime(0.0001, t); gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.setValueAtTime(peak, Math.max(t + attack, t + dur - release)); gain.gain.linearRampToValueAtTime(0.0001, t + dur);
  };
  const osc = (type, freq, t, dur) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.start(t); o.stop(t + dur + 0.02); return o; };
  const chain = (...nodes) => { nodes.reduce((a, b) => (a.connect(b), b)); };
  for (const e of events) {
    const t = t0 + e.t, g = ctx.createGain();
    if (e.kind === 'kick') {
      const o = osc('sine', 140, t, e.dur); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); env(g, t, e.dur, 0.55 * e.gain, 0.002, e.dur * 0.9); chain(o, g, dest);
    } else if (e.kind === 'clap' || e.kind === 'hat') {
      const src = ctx.createBufferSource(); src.buffer = noise; src.start(t, 0, e.dur + 0.02);
      const f = ctx.createBiquadFilter(); f.type = e.kind === 'clap' ? 'bandpass' : 'highpass'; f.frequency.value = e.kind === 'clap' ? 1500 : 7000;
      env(g, t, e.dur, (e.kind === 'clap' ? 0.2 : 0.07) * e.gain, 0.002, e.dur * 0.8); chain(src, f, g, dest);
    } else if (e.kind === 'bass') {
      const o = osc('sawtooth', midiToFreq(e.midi), t, e.dur), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      env(g, t, e.dur, 0.2 * e.gain, 0.01, e.dur * 0.5); chain(o, f, g, dest);
    } else if (e.kind === 'chord') {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      for (const detune of [-6, 6]) { const o = osc('triangle', midiToFreq(e.midi), t, e.dur); o.detune.value = detune; o.connect(f); }
      env(g, t, e.dur, 0.028 * e.gain, 0.2, 0.35); chain(f, g, dest);
    } else if (e.kind === 'lead') {
      const o = osc('square', midiToFreq(e.midi), t, e.dur), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
      env(g, t, e.dur, 0.05 * e.gain, 0.01, e.dur * 0.6); chain(o, f, g, dest);
    }
  }
}

// Eine Schleife in einen OfflineAudioContext rendern (Prüfung von Pegel und Länge, ohne etwas zu hören).
export async function renderLoop(sampleRate = 44100) {
  const frames = Math.round(loopSeconds() * sampleRate);
  const ctx = new OfflineAudioContext(1, frames, sampleRate);
  const comp = compressor(ctx); comp.connect(ctx.destination);
  buildLoop(ctx, comp, 0, schedule(), noiseBuffer(ctx));
  const buffer = await ctx.startRendering(), data = buffer.getChannelData(0);
  let peak = 0, sum = 0; for (const v of data) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  return {frames: buffer.length, seconds: buffer.length / sampleRate, peak, rms: Math.sqrt(sum / data.length), sampleRate};
}

function compressor(ctx) {
  const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.knee.value = 12; c.ratio.value = 4; c.attack.value = 0.005; c.release.value = 0.15; return c;
}

export function createMusicPlayer({Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext} = {}) {
  let ctx = null, master = null, timer = 0, nextLoop = 0, volume = START_GAIN, noise = null, stopTimer = 0;
  const events = schedule(), L = loopSeconds();
  const ahead = () => { while (nextLoop < ctx.currentTime + L + 1) { buildLoop(ctx, comp, nextLoop, events, noise); nextLoop += L; } };
  let comp = null, startedAt = 0;
  return {
    // Muss durch eine Nutzeraktion (Klick/Enter) aufgerufen werden (Autoplay-Regeln).
    start() {
      if (ctx || !Ctx) return false;
      clearTimeout(stopTimer);
      ctx = new Ctx(); master = ctx.createGain(); master.gain.value = 0.0001; comp = compressor(ctx);
      comp.connect(master); master.connect(ctx.destination); noise = noiseBuffer(ctx);
      ctx.resume?.();
      startedAt = ctx.currentTime + 0.05; nextLoop = startedAt; ahead(); timer = setInterval(ahead, L * 250);
      master.gain.setValueAtTime(0.0001, ctx.currentTime); master.gain.linearRampToValueAtTime(volume, ctx.currentTime + fadeSeconds.in);
      return true;
    },
    stop() {
      if (!ctx) return;
      const c = ctx; ctx = null; clearInterval(timer);
      master.gain.cancelScheduledValues(c.currentTime); master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), c.currentTime); master.gain.linearRampToValueAtTime(0.0001, c.currentTime + fadeSeconds.out);
      stopTimer = setTimeout(() => c.close?.(), fadeSeconds.out * 1000 + 150);
      this.lastContext = c;
    },
    changeVolume(dir) { volume = nextVolume(volume, dir); if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05); } return volume; },
    get running() { return ctx !== null; },
    get volume() { return volume; },
    get context() { return ctx ?? this.lastContext ?? null; },
    time: () => (ctx ? Math.max(0, ctx.currentTime - startedAt) : 0),
    SONG,
  };
}
