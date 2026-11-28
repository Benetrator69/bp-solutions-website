// W8: Wischen zwischen den Plätzen. Das untere Drittel gehört dem Wischen, darüber bleibt freies Ziehen das Umsehen.
// Wischen zählt erst ab deutlicher waagrechter Strecke, überwiegend waagrecht und schnell genug (oder sehr lang).
export const SWIPE_ZONE_FROM = 2 / 3;
export const MIN_DX = 56;            // Pixel: kürzer ist ein Ziehen oder Tippen
export const LONG_DX = 120;          // Pixel: ab hier zählt auch ein langsames Wischen
export const DOMINANCE = 1.8;        // waagrecht mindestens so viel mal senkrecht
export const MIN_SPEED = 0.3;        // Pixel je Millisekunde

export const zoneFor = (y, height) => (y >= height * SWIPE_ZONE_FROM ? 'swipe' : 'look');

// Ergebnis beim Loslassen: 'next' (nach links gewischt), 'prev' (nach rechts) oder null.
export function classifyRelease({dx, dy, dt}) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < MIN_DX || ax < DOMINANCE * ay) return null;
  const fast = ax / Math.max(dt, 1) >= MIN_SPEED;
  if (!fast && ax < LONG_DX) return null;
  return dx < 0 ? 'next' : 'prev';
}
