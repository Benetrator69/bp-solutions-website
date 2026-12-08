// Teil B: LoFi-Wiedergabe. Ein <audio> (Schleife) läuft über den gemeinsamen Kontext: Lautstärke-Gain, Analyser für die
// Welle, Master für den Lautsprecher-Knopf. preload none: geladen wird erst beim ersten Play.
import {BEATS_TRACKS, initialBeats, beatsStep} from './beats-logic.js';

export function createBeatsPlayer({sound, base = globalThis.location?.href ?? '/', Audio = globalThis.Audio} = {}) {
  let state = initialBeats(), audio = null, gain = null, analyser = null, loaded = null, switching = false;
  const listeners = new Set();
  const set = action => { const next = beatsStep(state, action); if (next !== state) { state = next; listeners.forEach(fn => fn(state)); } };
  function ensure() {
    const ctx = sound.unlock();
    if (!ctx || !Audio) return false;
    if (!audio) {
      audio = new Audio(); audio.preload = 'none'; audio.loop = true;
      audio.addEventListener('error', () => { loaded = null; set({type: 'error'}); });   // shortcut: loaded zurücksetzen, damit „Erneut versuchen“ neu lädt
      // System-Pause/-Play (Medientasten, Kopfhörer, Anruf) übernehmen; die Pause beim Quellwechsel nicht
      audio.addEventListener('pause', () => { if (!switching) set({type: 'pause'}); });
      audio.addEventListener('play', () => set({type: 'play'}));
      gain = ctx.createGain(); gain.gain.value = state.volume;
      analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.85;
      ctx.createMediaElementSource(audio).connect(gain);
      gain.connect(analyser); gain.connect(sound.master);
    }
    return true;
  }
  async function play() {
    set({type: 'play'});
    if (!ensure()) { set({type: 'error'}); return; }
    const track = BEATS_TRACKS.find(t => t.id === state.track);
    if (loaded !== track.id) { switching = true; audio.src = new URL(track.file, base).href; loaded = track.id; }
    try { await audio.play(); } catch (e) { if (e?.name !== 'AbortError') { loaded = null; set({type: 'error'}); } } finally { switching = false; }   // AbortError: inzwischen gewechselt
  }
  function pause() { set({type: 'pause'}); audio?.pause(); }
  return {
    get state() { return state; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    play, pause,
    seek(seconds) { if (audio) audio.currentTime = seconds; },   // nur für die Hörprobe an der Schleifennaht (DEV)
    toggle: () => (state.playing ? pause() : play()),
    async select(id) { const was = state.playing; set({type: 'select', id}); if (was && loaded !== state.track) await play(); },
    setVolume(v) { set({type: 'volume', value: v}); if (gain) gain.gain.value = state.volume; },
    wave(out) { if (!analyser || !state.playing) return false; analyser.getFloatTimeDomainData(out); return true; },
  };
}
