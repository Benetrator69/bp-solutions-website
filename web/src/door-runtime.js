import * as THREE from 'three';
import {doorWants, doorAngle} from './door-logic.js';

// N1: Tür an der Vorderwand öffnet sich beim Nähern einen Spalt (Drehachse an der Scharnierkante), dahinter Dunkelheit wie
// gebaut; zugleich erscheint der Knopf „Zur schlichten Version →“. Wechsel nur per Klick/Tippen/Enter, nie automatisch.
export function createDoor({model, camera, url, reduced}) {
  const door = model.getObjectByName('interactive_door');
  if (!door) return {tick() {}, state: () => null};
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(door), center = box.getCenter(new THREE.Vector3());
  const hinges = []; model.traverse(o => { if (/^door_hinge/.test(o.name)) hinges.push(o.getWorldPosition(new THREE.Vector3())); });
  // Scharnierseite: Mittel der Scharniere; ohne Scharniere die linke Kante
  const hingeX = hinges.length ? (Math.abs(hinges.reduce((s, p) => s + p.x, 0) / hinges.length - box.min.x) < Math.abs(hinges.reduce((s, p) => s + p.x, 0) / hinges.length - box.max.x) ? box.min.x : box.max.x) : box.min.x;
  const freeDx = (hingeX === box.min.x ? box.max.x : box.min.x) - hingeX;
  const pivot = new THREE.Group(); pivot.name = 'door_pivot';
  pivot.position.set(hingeX, center.y, center.z);
  door.parent.add(pivot); pivot.updateMatrixWorld(true); pivot.attach(door);
  const sign = -Math.sign(freeDx) || 1;    // freie Kante schwenkt nach außen (+z, in den dunklen Flur)

  const cta = Object.assign(document.createElement('a'), {id: 'door-cta', className: 'door-cta', href: url, hidden: true});
  cta.innerHTML = 'Zur schlichten Version <span aria-hidden="true">→</span>';
  document.body.append(cta);

  let open = false, progress = 0, last = performance.now();
  const tmp = new THREE.Vector3();
  return {
    tick() {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      open = doorWants({cam: {x: camera.position.x, z: camera.position.z}, yaw: camera.rotation.y, door: {x: center.x, z: center.z}, open});
      const target = open ? 1 : 0;
      if (progress !== target) {
        progress = reduced() ? target : Math.max(0, Math.min(1, progress + Math.sign(target - progress) * dt / .7));
        pivot.rotation.y = sign * doorAngle(progress, reduced());
      }
      camera.updateMatrixWorld(); const ahead = tmp.copy(center).applyMatrix4(camera.matrixWorldInverse).z < 0;   // D6: Tür im Rücken -> kein Knopf
      const show = open && progress > .5 && ahead;
      if (cta.hidden === show) cta.hidden = !show;
      if (show) {   // Knopf über der Türmitte, im Bild gehalten
        tmp.copy(center).project(camera);
        const half = cta.offsetWidth / 2 + 12, halfH = cta.offsetHeight / 2 + 12;
        const x = Math.max(half, Math.min(innerWidth - half, (tmp.x + 1) / 2 * innerWidth)), y = Math.max(halfH, Math.min(innerHeight - 140, (1 - tmp.y) / 2 * innerHeight));
        cta.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
      }
    },
    state: () => ({open, progress, angle: pivot.rotation.y, shown: !cta.hidden}),
  };
}
