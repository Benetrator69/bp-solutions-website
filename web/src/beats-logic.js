// Teil B: Eigene LoFi-Beats (lofi_set.py) als Schleifen am rechten Monitor. Reine Daten und Regeln, ohne DOM und Audio.
// loop: Länge der Schleife in s. Sie ist ein Vielfaches des Takt-Blocks (16 Schläge) und eine ganze Zahl von Sekunden,
// damit der durchgehende Binaural-Sinus (carrier links, carrier + beat rechts) an der Naht in Phase bleibt.
export const BEATS_TRACKS = [
  {id: 1, title: 'total focus.', file: 'lofi/lofi-1.m4a', bpm: 72, carrier: 200, beat: 10, loop: 280},
  {id: 2, title: 'focus music.', file: 'lofi/lofi-2.m4a', bpm: 80, carrier: 220, beat: 14, loop: 300},
  {id: 3, title: 'calm focus.', file: 'lofi/lofi-3.m4a', bpm: 70, carrier: 180, beat: 6, loop: 288},
  {id: 4, title: 'deep focus.', file: 'lofi/lofi-4.m4a', bpm: 84, carrier: 210, beat: 12, loop: 320},
];
export const BEATS_SUBTITLE = 'Schleife · Kopfhörer für den Binaural-Effekt';
export const BEATS_ERROR = 'Der Track lädt gerade nicht.';

export const blockSeconds = bpm => 16 * 60 / bpm;
export function phaseOk({bpm, carrier, beat, loop}) {
  const block = blockSeconds(bpm), blocks = loop / block;
  return Number.isInteger(loop) && Math.abs(blocks - Math.round(blocks)) * block < 0.001
    && Number.isInteger(loop * carrier) && Number.isInteger(loop * (carrier + beat));
}

export const initialBeats = () => ({track: 1, playing: false, volume: 0.7, error: false});
export function beatsStep(s, a) {
  switch (a.type) {
    case 'select': return a.id !== s.track && BEATS_TRACKS.some(t => t.id === a.id) ? {...s, track: a.id, error: false} : s;
    case 'play': return s.playing && !s.error ? s : {...s, playing: true, error: false};
    case 'pause': return s.playing ? {...s, playing: false} : s;
    case 'toggle': return beatsStep(s, {type: s.playing ? 'pause' : 'play'});
    case 'volume': { const v = Math.min(1, Math.max(0, Number(a.value) || 0)); return v === s.volume ? s : {...s, volume: v}; }
    case 'error': return {...s, playing: false, error: true};
    default: return s;
  }
}
