// Teil A: Foto-Ausblick. Reine Rechenlogik (Ausschnitte, Abbildung Blickrichtung → Bild, Dateien); Shader in landscape-photo.js.
// Winkel wie in ausblick.js: az = atan(x, −z), −π/2 = linkes Fenster (See), +π/2 = rechtes Fenster (Gipfel, Pertisau).
// Quelle: vier gemalte Panoramen des Achensees (Benedikt Pirker, Aussicht/neu), deckungsgleich, im Rechenrahmen 7795 × 3761.
export const SOURCE = {w: 7795, h: 3761};
// Ausschnitte A1 in Quellpixeln (Tiefe danach neu erzeugen: web/tools/aussicht_tiefe.py).
// azC = Mitte des sichtbaren Bereichs je Fenster: Glas bei x = ±2,1 m, z −2,38…−1,07 m; von der Startansicht (0; 1,42; 1,1)
// aus |az| 0,54…0,77, aus den Nahansichten bis 1,5 → Mitte ≈ 1,02. FOV_H deckt 0,47…1,57 ab (kein Klemmen am Rand).
export const CROPS = {
  links: {x: 1169, y: 0, w: 3508, h: 3761, azC: -1.02},
  rechts: {x: 3048, y: 0, w: 3508, h: 3761, azC: 1.02},
};
export const FOV_H = 1.1;                  // Winkelbreite eines Ausschnitts in Radiant (≈ 63°)
export const HORIZON_V = 0.52;             // Seehorizont im Ausschnitt, 0 = unten, 1 = oben
const clamp01 = x => Math.min(1, Math.max(0, x));
export const fovV = side => FOV_H * CROPS[side].h / CROPS[side].w;
// h = Höhe über dem Horizont als tan des Höhenwinkels (wie im Shader)
export function cropUv(az, h, side) {
  return {u: clamp01(0.5 + (az - CROPS[side].azC) / FOV_H), v: clamp01(HORIZON_V + Math.atan(h) / fovV(side))};
}
// C1: Ausserhalb [0, 1] wird gespiegelt und mit dem Überstand zunehmend unscharf (Mip-Stufe LOD_MAX nach LOD_RAMP), damit es als
// unscharfe Fortsetzung wirkt, nicht als Kaleidoskop. Gleiche Formeln wie mirror01()/blurLod im Foto-Shader (landscape-photo.js).
export const LOD_MAX = 6, LOD_RAMP = 0.025;
export const mirror01 = t => Math.min(0.999, Math.max(0.001, 1 - Math.abs(1 - (((t % 2) + 2) % 2))));
export function blurLod(over) {
  const s = Math.min(1, Math.max(0, over) / LOD_RAMP);
  return LOD_MAX * s * s * (3 - 2 * s);   // Steigung 0 am Rand: keine Naht an der Spiegelachse
}
// Nach jedem Austausch der Bilder oder Hilfskarten erhöhen: feste Dateinamen, der Anhang verhindert gemischten Browser-Cache.
export const AUSSICHT_VERSION = 'a2';
export function photoFiles(season, small, base = '/') {
  const size = small ? 1024 : 2048, dir = `${base}aussicht/`, v = `?v=${AUSSICHT_VERSION}`;
  return {links: `${dir}${season}_links_${size}.webp${v}`, rechts: `${dir}${season}_rechts_${size}.webp${v}`,
    tiefeLinks: `${dir}tiefe_links_${season}.webp${v}`, tiefeRechts: `${dir}tiefe_rechts_${season}.webp${v}`};
}

// Parallaxe: Kamera seitlich/vertikal gegenüber dem Start verschoben → Bild um höchstens PARALLAX_MAX (Anteil der Ausschnittsbreite)
// verschoben; der Shader multipliziert mit (1 − Tiefe), nahe Bäume wandern also stärker als Berge, der Himmel gar nicht.
// Nur die Position zählt, nie die Blickrichtung (reines Drehen verschiebt in echt fast nichts, das Bild würde schwimmen).
export const PARALLAX_MAX = 0.03;
// Grenze erst nach PARALLAX_SPAN_M Metern: Seeblick/Alpenblick liegen 1,51 m quer zum Start, dort wirkt die Kamerafahrt noch.
const PARALLAX_SPAN_M = 2, PARALLAX_PER_M = PARALLAX_MAX / PARALLAX_SPAN_M;
// Bezugspunkt = Startansicht ROOM_VIEWS.room.position (room-shape.js). Nicht camera.position beim Anlegen nehmen:
// die Navigation setzt die Kamera erst im ersten Frame (navigation.js, camera.position.copy in der Bildschleife).
export const PARALLAX_REF = {x: 0, y: 1.42, z: 1.1};
// small: kleine und schwache Geräte bekommen halbe Stärke (Grenze dann PARALLAX_MAX / 2)
export function parallaxShift(cam, ref, side, {small = false} = {}) {
  const c = CROPS[side].azC, dx = cam.x - ref.x, dz = cam.z - ref.z, k = small ? 0.5 : 1;
  const lateral = dx * Math.cos(c) + dz * Math.sin(c);           // „rechts“ des Fensterblicks
  const clampP = x => k * Math.max(-PARALLAX_MAX, Math.min(PARALLAX_MAX, x * PARALLAX_PER_M)) + 0;
  return {du: clampP(lateral), dv: clampP(cam.y - ref.y)};
}
// A2-4: Effekte je Gerät. reduced (prefers-reduced-motion): alles steht still; small (schwach/klein): keine Regenringe,
// kein Glitzern, eine Schicht Niederschlag weniger.
export const effectsFor = ({small, reduced}) => ({animate: !reduced, rings: !small, glitter: !small, precipLayers: small ? 2 : 3});
// A2-5: Zug der Zusatzwolken und der Wolkendecke in Radiant Azimut je Sekunde (Fenster der Startansicht 0,23 rad in ≈ 105 s)
export const CLOUD_DRIFT = 0.0022;

// Uferlichter in Quellpixeln (Pertisau rechts, Ufer links); nachts mit roomTime().lamps eingeblendet.
export const SHORE_LIGHTS = [
  {x: 2800, y: 1795, side: 'links'},   // x 1000 und 1650 entfallen: lagen in den gemalten Bildern in der Birke
  {x: 5800, y: 1795, side: 'rechts'}, {x: 5870, y: 1790, side: 'rechts'}, {x: 5950, y: 1798, side: 'rechts'},
  {x: 6020, y: 1792, side: 'rechts'}, {x: 6140, y: 1800, side: 'rechts'},
];
export const shoreUniforms = () => SHORE_LIGHTS.map(({x, y, side}) => {
  const c = CROPS[side];
  return [(x - c.x) / c.w, 1 - (y - c.y) / c.h, side === 'rechts' ? 1 : 0];
});
