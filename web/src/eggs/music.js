// Egg 7: Musik. EIGENKOMPOSITION dieses Projekts, zur Laufzeit mit der Web Audio API synthetisiert (keine Aufnahme, keine
// Datei, nichts Bekanntes nachgespielt): 112 BPM, Vierviertel, 8 Takte als Schleife, Akkorde Am – F – C – G – Am – F – G – Em,
// Bass auf den Grundtönen, kleine Melodie in a-Moll-Pentatonik. Damit gibt es kein Urheberrechts- und kein Ladegewichtsproblem.
export const SONG = {bpm: 112, bars: 8, beatsPerBar: 4, note: 'Eigenkomposition des Projekts, zur Laufzeit synthetisiert; keine Aufnahme und keine fremde Melodie.'};
export const START_GAIN = 0.15, MASTER_MAX = 0.3, VOLUME_MIN = 0.03, VOLUME_STEP = 0.03;
export const fadeSeconds = {in: 0.8, out: 0.8};

export const loopSeconds = () => SONG.bars * SONG.beatsPerBar * 60 / SONG.bpm;
export const midiToFreq = m => 440 * 2 ** ((m - 69) / 12);
export const nextVolume = (v, dir) => Math.min(MASTER_MAX, Math.max(VOLUME_MIN, Math.round((v + dir * VOLUME_STEP) * 1000) / 1000));

// je Takt: Akkord (4 Töne), Basis-Grundton, Melodie in Achteln (null = Pause)
const BARS = [
  {chord: [57, 60, 64, 67], bass: 45, lead: [76, null, 72, null, 74, 76, null, null]},   // Am
  {chord: [53, 57, 60, 65], bass: 41, lead: [72, null, null, 69, null, 72, 74, null]},   // F
  {chord: [55, 60, 64, 67], bass: 48, lead: [76, null, 79, null, 76, null, 74, 72]},     // C
  {chord: [55, 59, 62, 67], bass: 43, lead: [74, null, null, 72, null, 69, null, null]}, // G
  {chord: [57, 60, 64, 67], bass: 45, lead: [81, null, 79, null, 76, null, 74, null]},   // Am
  {chord: [53, 57, 60, 65], bass: 41, lead: [72, null, 74, 76, null, null, 72, null]},   // F
  {chord: [55, 59, 62, 67], bass: 43, lead: [74, null, 76, null, 79, null, 76, 74]},     // G
  {chord: [52, 59, 64, 67], bass: 40, lead: [72, null, null, null, 69, null, null, null]}, // Em
];
const BASS_STEPS = [[0, 0], [3, 0], [4, 0], [6, 7]];   // (Achtel im Takt, Halbtöne über dem Grundton)

export function schedule() {
  const beat = 60 / SONG.bpm, eighth = beat / 2, out = [];
  BARS.forEach((bar, b) => {
    const t0 = b * SONG.beatsPerBar * beat;
    bar.chord.forEach(midi => out.push({t: t0, dur: 4 * beat - 0.06, kind: 'chord', midi, gain: 0.5}));
    for (const [step, up] of BASS_STEPS) out.push({t: t0 + step * eighth, dur: eighth * 1.6, kind: 'bass', midi: bar.bass + up, gain: 0.9});
    bar.lead.forEach((midi, i) => { if (midi) out.push({t: t0 + i * eighth, dur: eighth * 1.6, kind: 'lead', midi, gain: 0.55}); });
    for (let q = 0; q < 4; q++) {
      out.push({t: t0 + q * beat, dur: 0.25, kind: 'kick', gain: 1});
      if (q === 1 || q === 3) out.push({t: t0 + q * beat, dur: 0.12, kind: 'clap', gain: 0.6});
      out.push({t: t0 + q * beat + eighth, dur: 0.05, kind: 'hat', gain: 0.35});
    }
  });
  return out.sort((a, b) => a.t - b.t);
}
