import {moodWeights} from './light-mix.js';
// C2: Leuchtende Materialien im Browser. lamps ist 0 am Tag, 1 in der Nacht (time.js).
// Lichtstreifen und Wandleuchte sind tags ganz aus und folgen dem gebackenen Licht (Abend- + Nacht-Stimmung),
// damit Schirm und Lichtfleck an der Wand gleichzeitig angehen; die übrigen glimmen leicht wie bisher.
const OFF_BY_DAY = new Set(['strip_glow', 'sconce_shade']);
export const GLOW_MATERIALS = new Set(['fairy', 'globe', 'lamp_shade', 'bar_glow', ...OFF_BY_DAY]);
export function glowIntensity(material, lamps, state) {
  if (!OFF_BY_DAY.has(material)) return 0.15 + lamps * 1.2;
  const w = moodWeights(state);
  return Math.min(1, w.dusk + w.night) * 1.2;
}
