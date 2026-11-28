// W8 Handy-Ansicht: feste Standpunkte fürs Hochformat (Wischen, Punktleiste, Pfeile). Auf schmalen Bildschirmen ist das Bild
// nur ca. 41 Grad breit (vertikales Sichtfeld 78 Grad), deshalb stehen die Standpunkte näher an den Dingen als am Desktop.
// Positionen und Dinge (at) sind aus der Szene (R1 bis R3) abgelesene Näherungen; der Test prüft, dass jedes aufgeführte Ding
// im Bild liegt. Acht Plätze, damit jeder Punkt der Leiste auch auf 360 px Breite ca. 44 px breit bleibt.
import {FULL_TURN} from './look.js';
export const SPOT_ASPECT_MIN = 9 / 19.5;                       // schmalstes übliches Hochformat
export const FOV_V = 78 * Math.PI / 180;
export const HALF_FOV_V = FOV_V / 2;
export const HALF_FOV_H = Math.atan(Math.tan(HALF_FOV_V) * SPOT_ASPECT_MIN);

export const PHONE_SPOTS = [
  {id: 'room', label: 'Raum', position: [0, 1.3, 0.55], target: [0, 1.0, -2.3], yawRange: FULL_TURN,
    things: [{id: 'chat', at: [-0.32, 1.15, -2.55]}, {id: 'projects', at: [0.33, 1.15, -2.55]}]},
  {id: 'desk', label: 'Schreibtisch', position: [0, 1.25, -0.2], target: [0, 1.1, -2.5], yawRange: 0.6,
    things: [{id: 'chat', at: [-0.32, 1.15, -2.55]}, {id: 'projects', at: [0.33, 1.15, -2.55]}]},
  {id: 'notes', label: 'Notizbuch · Handy', position: [-0.5, 1.42, -1.4], target: [-0.68, 0.98, -2.04], yawRange: 0.5,
    things: [{id: 'contact', at: [-0.8, 0.95, -1.96]}, {id: 'apps', at: [-0.57, 1.03, -2.12]}]},
  {id: 'shelf', label: 'Regal', position: [-0.95, 1.25, -0.55], target: [-1.9, 0.5, -1.4], yawRange: 0.55,
    things: [{id: 'cv', at: [-1.82, 0.41, -1.31]}]},
  {id: 'wall', label: 'Rückwand', position: [0, 1.45, 0.35], target: [0, 1.85, -2.7], yawRange: 0.6,
    things: [{id: 'bull_bear', at: [0.76, 2.3, -2.63]}, {id: 'globe', at: [-0.88, 2.3, -2.63]}]},
  {id: 'lake', label: 'Seeblick', position: [-0.35, 1.4, -0.85], target: [-2.1, 1.45, -1.75], yawRange: 0.55,
    things: [{id: 'fairy_lights', at: [-2.1, 1.7, -1.75]}]},
  {id: 'alps', label: 'Alpenblick', position: [0.35, 1.4, -0.85], target: [2.1, 1.45, -1.75], yawRange: 0.55,
    things: [{id: 'fairy_lights', at: [2.1, 1.7, -1.75]}]},
  {id: 'reading', label: 'Leseecke', position: [0.7, 1.45, -0.85], target: [1.8, 0.75, -2.0], yawRange: 0.55,
    things: [{id: 'reading_list', at: [1.8, 0.74, -2.0]}]},
];

export const phoneViews = () => Object.fromEntries(PHONE_SPOTS.map(s => [s.id, {position: s.position, target: s.target, yawRange: s.yawRange}]));
export const stepSpot = (index, dir) => (index + dir + PHONE_SPOTS.length) % PHONE_SPOTS.length;
// Beim Drehen des Geräts: Desktop-Ansicht auf den nächstliegenden Platz abbilden.
export const spotForDesktopView = name => (PHONE_SPOTS.some(s => s.id === name) ? name : 'room');
