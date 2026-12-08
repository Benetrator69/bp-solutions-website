// Teil B: Atmo nach dem Wetter aus Teil A (weather.js). Reine Regeln; der Klang entsteht in atmo.js.
const BY_KIND = {regen: 'regen'};   // Wind bei Schnee entfällt (Benedikt 07.12.2026: nicht angenehm)
export const atmoTarget = (kind, photo) => (photo ? BY_KIND[kind] ?? null : null);   // ohne Foto-Ausblick kein Wetter im Zimmer
export const ATMO_GAIN = {regen: 0.22};    // immer leiser als die Beats (Player startet bei 0,7)
export const DUCK = 2 / 3;                              // Musik läuft: Atmo um ein Drittel leiser
export const FADE_IN_S = 2, CROSSFADE_S = 4;
export const atmoGain = (target, {music = false, muted = false, hidden = false} = {}) =>
  (!target || muted || hidden ? 0 : ATMO_GAIN[target] * (music ? DUCK : 1));
export const initialMuted = reduced => reduced;          // reduced-motion: kein automatischer Ton
// Lautsprecher-Knopf: stumm merkt sich, ob Musik lief (resume); wieder an spielt sie dann weiter (play).
export const muteStep = (s, musicPlaying) => (s.muted ? {muted: false, resume: false, play: s.resume} : {muted: true, resume: musicPlaying, play: false});
