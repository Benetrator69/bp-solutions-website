// Egg 5: Globus. Dreht sich zwei Umdrehungen mit sanftem Anlauf und Auslauf und bleibt in der Ausgangslage stehen;
// danach erscheint das Etikett „Salzburg“ mit einem kleinen Punkt.
export const GLOBE_TURNS = 2;
export const GLOBE_SECONDS = 3;
export const LABEL_TEXT = 'Salzburg';
export const LABEL_SECONDS = 5;
export const globeAngle = t => { const x = Math.min(1, Math.max(0, t)); return GLOBE_TURNS * 2 * Math.PI * x * x * (3 - 2 * x); };
