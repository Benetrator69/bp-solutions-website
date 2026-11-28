// Egg 2: Fußball. Kleine, einfache Bewegungskurve: zwei Hüpfer (bis ca. 25 cm), dabei ein Stück nach vorn rollen und
// zurück an den Platz. Der Schatten ist gebacken, deshalb bleibt die Bewegung klein.
export const BALL_DURATION = 1;     // Sekunden
export const BALL_HEIGHT = 0.25;    // Meter, höchster Punkt
const HOP = 0.28, ROLL = 0.3;

const clamp01 = t => Math.min(1, Math.max(0, t));
// t = 0..1 (Anteil der Dauer). dx: Rollen in Richtung +x (zum Teppich), y: Höhe, spin: Drehung um z.
export function ballArc(t) {
  t = clamp01(t);
  return {dx: ROLL * Math.sin(Math.PI * t), dz: 0, y: t === 0 || t === 1 ? 0 : HOP * Math.abs(Math.sin(2 * Math.PI * t)) * (1 - 0.5 * t), spin: 0 - 4 * Math.PI * t};
}
