import {FULL_TURN} from './look.js';
// Rechteckiger Raum (gerade Seitenwände, 4,2 × 5,2 m): Dateien und Standpunkte.
// Nach jedem Neubacken erhöhen: GLB und Lightmaps haben feste Namen, der Anhang verhindert gemischten Browser-Cache.
export const BAKE_VERSION = 'c2';
export const withVersion = url => `${url}?v=${BAKE_VERSION}`;
export const roomFiles = baked => ({model: withVersion(`room_rect${baked ? '_baked' : ''}.glb`), lightmapPrefix: 'lightmap_rect_'});

// Standorte: Position der Kamera, Blickziel beim Ankommen und wie weit man sich seitlich umsehen darf (Radiant).
// Seitenwände bei x = ±2,1, Fenster dort zwischen z −1,0 und −2,45; Bank gerade an der rechten Wand (x ≈ 1,7).
// Augenhöhe im Rechteckraum bewusst niedriger (Rückmeldung vom 18.11.2026: Blickpunkt war zu hoch).
export const ROOM_VIEWS = {
  room: {position: [0, 1.56, .55], target: [0, 1.16, -1.9], yawRange: FULL_TURN},   // W9: ganz umdrehen (Tür an der Vorderwand)
  wall: {position: [0, 1.5, -.25], target: [0, 1.9, -2.72], yawRange: .7},
  desk: {position: [0, 1.28, -.94], target: [.25, 1.08, -2.17], yawRange: .9},
  lake: {position: [-.45, 1.4, -.95], target: [-2.1, 1.42, -1.75], yawRange: 1.6},
  alps: {position: [.45, 1.4, -.95], target: [2.1, 1.42, -1.75], yawRange: 1.6},
};
