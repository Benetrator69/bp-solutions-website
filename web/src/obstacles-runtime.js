import * as THREE from 'three';
import {OBSTACLE_NAMES, CAMERA_RADIUS, inflate, boundsFromWalls} from './collision.js';

// N1: Hindernisse für das Gehen aus dem geladenen GLB (Bounding-Boxes nach Namen, x/z-Grundriss) und Raumgrenzen aus den
// vier Wänden. Fehlt ein Objekt, wird es übersprungen; fehlen Wände, gilt der alte Gehbereich (navigation.js ohne Hindernisse).
export function obstaclesFromModel(model, names = OBSTACLE_NAMES) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3(), found = [], rects = [];
  for (const name of names) {
    const o = model.getObjectByName(name);
    if (!o) continue;
    box.setFromObject(o);
    if (box.isEmpty()) continue;
    found.push(name);
    rects.push(inflate({minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z}, CAMERA_RADIUS));
  }
  // Raumgrenzen: Rück- und Vorderwand über ihre Innenflächen; die Seitenwände tragen Fensternischen und Bänke (ihre Box reicht
  // weit in den Raum), deshalb seitlich der Boden minus Wandstärke.
  const wall = n => { const o = model.getObjectByName(n); return o ? new THREE.Box3().setFromObject(o) : null; };
  const [floor, b, f] = ['floor', 'wall_back', 'wall_front'].map(wall);
  const SIDE_WALL = 0.07;
  const bounds = floor && b && f ? boundsFromWalls({left: {maxX: floor.min.x + SIDE_WALL}, right: {minX: floor.max.x - SIDE_WALL}, back: {maxZ: b.max.z}, front: {minZ: f.min.z}}, CAMERA_RADIUS) : null;
  return {rects, bounds, found};
}
