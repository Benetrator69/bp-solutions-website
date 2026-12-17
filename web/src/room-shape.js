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
  room: {position: [0, 1.44, -.32], target: [0, 1.29, -2.77], yawRange: FULL_TURN}   // fester Standpunkt, die Maus schaut ganz herum,
};
