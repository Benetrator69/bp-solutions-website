// Teil B: ein gemeinsamer AudioContext für Atmo und LoFi. Er entsteht erst bei einer Geste (Autoplay-Regeln der Browser)
// und wird nie mit suspend angehalten: Die Musik läuft für die Wellenlinie durch denselben Kontext.
export function createSound({Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext} = {}) {
  let ctx = null, master = null;
  const ready = new Set();
  function unlock() {
    if (!Ctx) return null;
    if (!ctx) {
      try { if (globalThis.navigator?.audioSession) navigator.audioSession.type = 'playback'; } catch { /* ältere Browser */ }   // iPhone: sonst schaltet der Stummschalter Web Audio ab
      ctx = new Ctx(); master = ctx.createGain(); master.connect(ctx.destination);
      ready.forEach(fn => fn(ctx, master));
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  return {
    unlock,
    get ctx() { return ctx; },
    get master() { return master; },
    onReady(fn) { ready.add(fn); if (ctx) fn(ctx, master); },
  };
}
