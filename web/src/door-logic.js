// N1: Tür an der Vorderwand. Nahe (< 0,9 m) und mit Blick grob zur Tür öffnet sie einen Spalt; Hysterese bis 1,1 m.
// Der Wechsel zur schlichten Version geschieht nie automatisch, nur per Klick/Tippen/Enter.
export const DOOR = {near: 0.9, far: 1.1, cone: 50 * Math.PI / 180, angle: 25 * Math.PI / 180};

// yaw 0 blickt nach -z (look.js); Richtung des Blicks: (-sin yaw, -cos yaw)
export function doorWants({cam, yaw, door, open}) {
  const dx = door.x - cam.x, dz = door.z - cam.z, dist = Math.hypot(dx, dz);
  if (open) return dist <= DOOR.far;
  if (dist > DOOR.near) return false;
  const lx = -Math.sin(yaw), lz = -Math.cos(yaw);
  const cos = (dx * lx + dz * lz) / (dist || 1);
  return cos >= Math.cos(DOOR.cone);
}
const ease = t => t * t * (3 - 2 * t);
export const doorAngle = (progress, reduced) => (reduced ? 0 : DOOR.angle * ease(Math.max(0, Math.min(1, progress))));
