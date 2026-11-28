import * as THREE from 'three';

// Lichtleiste über den Monitoren (Objekte bar, bar_light, bar_stand im Elternobjekt „desk“). Die Stange steht hinter der
// Leiste; aus Augenhöhe sah man darunter eine Lücke, und die Leiste verdeckte den unteren Rand der Bilder dahinter.
// Beim Laden: Leiste und Leuchtstreifen tiefer, Stange gekürzt, kurzer Querarm von der Stange zur Leiste.
// Ohne neues Backen: Die gebackenen UVs der Teile bleiben gültig; der Arm hat kein gebackenes Licht (dunkles Metall).
export const DROP_METERS = 0.06;

/** Reine Rechnung in lokalen Einheiten des Elternobjekts. dropWorld in Metern (Welt), raum.scale = Maßstab von desk. */
export function lowerPlan(raum, dropWorld) {
  const d = dropWorld / raum.scale;
  const {bar, light, stand} = raum;
  const barY = bar.y - d;
  const unten = stand.y - stand.halfLen;
  const laenge = barY - unten;                                  // Stange endet oben auf Höhe der Leistenmitte
  const armVon = stand.z - stand.half, armBis = bar.z - bar.halfZ;
  return {
    bar: {y: barY},
    light: {y: light.y - d},
    stand: {y: unten + laenge / 2, scaleY: laenge / (2 * stand.halfLen)},
    arm: {y: barY, z: (armVon + armBis) / 2, depth: armBis - armVon, size: 2 * stand.half},
  };
}

const halfExtent = (o, axis) => { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; return (b.max[axis] - b.min[axis]) / 2 * o.scale[axis]; };

/** Wendet die Absenkung an. Vor createBakedLight aufrufen, damit der Arm als ungebackenes Objekt behandelt wird. */
export function lowerMonitorLight(model, dropWorld = DROP_METERS) {
  const bar = model.getObjectByName('bar'), light = model.getObjectByName('bar_light'), stand = model.getObjectByName('bar_stand');
  if (!bar?.isMesh || !light || !stand?.isMesh || bar.parent !== stand.parent) return false;
  const raum = {
    scale: bar.parent.getWorldScale(new THREE.Vector3()).y,
    bar: {y: bar.position.y, z: bar.position.z, halfY: halfExtent(bar, 'y'), halfZ: halfExtent(bar, 'z')},
    light: {y: light.position.y},
    stand: {y: stand.position.y, z: stand.position.z, halfLen: halfExtent(stand, 'y'), half: halfExtent(stand, 'z')},
  };
  const p = lowerPlan(raum, dropWorld);
  bar.position.y = p.bar.y; light.position.y = p.light.y;
  stand.position.y = p.stand.y; stand.scale.y *= p.stand.scaleY;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(p.arm.size, p.arm.size, p.arm.depth), stand.material);
  arm.name = 'bar_arm'; arm.position.set(stand.position.x, p.arm.y, p.arm.z);
  stand.parent.add(arm);
  return true;
}
