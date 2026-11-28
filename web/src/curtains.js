import * as THREE from 'three';

// Vorhänge (curtain_fold*) reichten fast bis zum Boden und gingen an den Enden durch die Fensterbank (sill*).
// Entscheidung des Nutzers (24.11.2026): Vorhänge enden knapp über der Fensterbank. Beim Laden werden die Falten
// von der Schiene aus nach oben gestaucht; die gebackenen UVs bleiben gültig, kein neues Backen nötig.
export const CURTAIN_GAP = 0.01;   // Meter über der Oberkante der Fensterbank
// Three.js entfernt Punkte aus Namen: aus „curtain_fold.001“ wird „curtain_fold001“.
export const isCurtain = name => /^curtain_fold\.?\d*$/.test(name);
export const isSill = name => /^sill\.?\d*$/.test(name);

/** Neue Höhe eines Punktes: oben fest, unten auf ziel, linear dazwischen. Nur kürzen, nie verlängern. */
export function shortenY(y, oben, unten, ziel) {
  if (unten >= ziel) return y;
  return oben - (oben - y) * (oben - ziel) / (oben - unten);
}

export function shortenCurtains(model) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3(), sillTop = [];
  model.traverse(o => { if (o.isMesh && isSill(o.name)) sillTop.push(box.setFromObject(o).max.y); });
  if (!sillTop.length) return 0;
  const ziel = Math.max(...sillTop) + CURTAIN_GAP;
  let n = 0;
  model.traverse(o => {
    if (!o.isMesh || !isCurtain(o.name)) return;
    const w = new THREE.Box3().setFromObject(o);
    if (w.min.y >= ziel) return;
    const pos = o.geometry.attributes.position, v = new THREE.Vector3(), inv = o.matrixWorld.clone().invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      v.y = shortenY(v.y, w.max.y, w.min.y, ziel);
      v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
    n++;
  });
  return n;
}
