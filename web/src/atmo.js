// Teil B: Regen, im Browser erzeugt (keine Datei, keine Lizenz). Regeln in atmo-logic.js.
// Verborgen/stumm: Quellen werden nach dem Ausblenden gestoppt (spart Strom); der Kontext läuft weiter (Musik).
import {atmoGain, FADE_IN_S, CROSSFADE_S} from './atmo-logic.js';

function noise(ctx, seconds = 4) {
  const b = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return b;
}
function rain(ctx, out) {   // Rauschen an Scheibe und Fensterbrett, dazu einzelne Tropfen
  const buf = noise(ctx), src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
  const bed = ctx.createGain(); bed.gain.value = 0.5;
  src.connect(hp).connect(lp).connect(bed).connect(out); src.start();
  const timer = setInterval(() => {
    const t = ctx.currentTime + Math.random() * 0.06, d = ctx.createBufferSource(); d.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 2500; bp.Q.value = 8;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4 + Math.random() * 0.6, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    const pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8;
    d.connect(bp).connect(g).connect(pan).connect(out); d.start(t, Math.random() * 3, 0.05);
  }, 70);
  return () => { clearInterval(timer); src.stop(); };
}
const VOICES = {regen: rain};

export function createAtmo(sound) {
  let target = null, flags = {music: false, muted: false, hidden: false};
  const voices = new Map();
  function apply(fade) {
    const ctx = sound.ctx;
    if (!ctx) return;
    for (const name of Object.keys(VOICES)) {
      const want = name === target ? atmoGain(name, flags) : 0;
      let v = voices.get(name);
      if (!v && want > 0) {
        const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(sound.master);
        v = {gain, stop: VOICES[name](ctx, gain), end: 0}; voices.set(name, v);
      }
      if (!v) continue;
      const t = ctx.currentTime, p = v.gain.gain;
      p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(want, t + fade);
      clearTimeout(v.end);
      if (want === 0) v.end = setTimeout(() => { v.stop(); v.gain.disconnect(); voices.delete(name); }, fade * 1000 + 100);
    }
  }
  sound.onReady(() => apply(FADE_IN_S));
  return {
    get target() { return target; },
    setTarget(next) { if (next !== target) { target = next; apply(CROSSFADE_S); } },
    set(next) {
      if (!Object.entries(next).some(([k, v]) => flags[k] !== v)) return;
      flags = {...flags, ...next};
      apply(next.hidden ? 0.2 : 1);
    },
  };
}
