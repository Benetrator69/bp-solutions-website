// W8: Wischen zwischen den Plätzen. Das untere Drittel gehört dem Wischen, darüber bleibt freies Ziehen das Umsehen.
// Wischen zählt erst ab deutlicher waagrechter Strecke, überwiegend waagrecht und schnell genug (oder sehr lang).
export const SWIPE_ZONE_FROM = 2 / 3;
export const MIN_DX = 56;            // Pixel: kürzer ist ein Ziehen oder Tippen
export const LONG_DX = 120;          // Pixel: ab hier zählt auch ein langsames Wischen
export const DOMINANCE = 1.8;        // waagrecht mindestens so viel mal senkrecht
export const MIN_SPEED = 0.3;        // Pixel je Millisekunde

export const zoneFor = (y, height) => (y >= height * SWIPE_ZONE_FROM ? 'swipe' : 'look');

// D: auch senkrecht (nach oben = nächster Platz, nach unten = voriger), gleiche Schwellen mit vertauschten Achsen.
export function classifyRelease({dx, dy, dt}) {
  const pick = (main, side) => {
    const a = Math.abs(main), b = Math.abs(side);
    if (a < MIN_DX || a < DOMINANCE * b) return 0;
    if (a / Math.max(dt, 1) < MIN_SPEED && a < LONG_DX) return 0;
    return main < 0 ? 1 : -1;
  };
  const r = pick(dx, dy) || pick(dy, dx);
  return r === 1 ? 'next' : r === -1 ? 'prev' : null;
}

// Finger und Stift ziehen den Blick auf jedem Gerät (auch am iPad); die Maus nur mit der linken Taste.
export const startsDrag = ({pointerType, button}) => pointerType !== 'mouse' || button === 0;
