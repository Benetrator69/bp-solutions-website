import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createSeewelt, REF, WATER_Y, SET_FAR, uDepthAB, depthFor, atUv, SIDES} from './index.js';

// Entwickler-Seite: Kulisse (beide Hälften, Winter) allein ansehen (web/seewelt.html, nur Entwicklungsserver). Raum als Umriss mit Fenstern,
// Bezugspunkt als Kugel. ?jahreszeit= wählt die Bilder (bisher nur winter).
if (!import.meta.env.DEV) throw new Error('nur Entwicklung');
const renderer = new THREE.WebGLRenderer({antialias: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#10141c');
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, SET_FAR * 1.5);
uDepthAB.value.copy(depthFor(camera.near, camera.far));
const season = new URLSearchParams(location.search).get('jahreszeit') || 'winter';
const set = SIDES.map(side => createSeewelt({season, side, base: import.meta.env.BASE_URL})); set.forEach(h => scene.add(h.group));
// Raum 4,2 × 5,2 m (Seitenwände x = ±2,1, Rückwand z ≈ −2,7, Vorderwand z ≈ 2,5), Fenster links z −2,38…−1,07, Brüstung 0,88 m
const room = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.2, 2.9, 5.2)), new THREE.LineBasicMaterial({color: 0xffd27a}));
room.position.set(0, 1.45, -0.1); scene.add(room);
for (const x of [-2.1, 2.1]) {
  const win = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.31, 1.5)), new THREE.LineBasicMaterial({color: 0x7ad1ff}));
  win.position.set(x, 0.88 + 0.75, -1.725); win.rotation.y = Math.PI / 2; scene.add(win);
}
const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12), new THREE.MeshBasicMaterial({color: 0xff4060})); eye.position.copy(REF); scene.add(eye);
const controls = new OrbitControls(camera, renderer.domElement); controls.maxDistance = 20000; controls.enableDamping = true;
const VIEWS = {   // Kamera, Ziel
  fenster: [[-0.45, 1.4, -0.95], [-2.1, 1.42, -1.75]],
  rechts: [[0.45, 1.4, -0.95], [2.1, 1.42, -1.75]],
  seite: [[-8, 40, 60], [-60, WATER_Y, -20]],
  oben: [[-120, 420, 40], [-120, WATER_Y, -40]],
  weit: [[600, 900, 2600], [-1500, 0, -1200]],
};
// Birke: Kronenmitte, von der Seite (quer zum Blick vom Bezugspunkt) und von schräg oben
const crown = atUv('links', 0.22, 0.42, 14), across = crown.clone().sub(REF).setY(0).normalize();
VIEWS.birke_seite = [crown.clone().add(new THREE.Vector3(-across.z, 0, across.x).multiplyScalar(-16)).toArray(), crown.toArray()];
VIEWS.birke_oben = [crown.clone().addScaledVector(across, 4).add(new THREE.Vector3(0, 16, 0)).toArray(), crown.toArray()];
VIEWS.birke_ref = [REF.toArray(), crown.toArray()];
const blick = name => { const [p, t] = VIEWS[name] ?? VIEWS.seite; camera.position.set(...p); controls.target.set(...t); controls.update(); };
document.querySelectorAll('[data-blick]').forEach(b => b.addEventListener('click', () => blick(b.dataset.blick)));
blick(new URLSearchParams(location.search).get('blick') || 'seite');
const keys = new Set(); addEventListener('keydown', e => keys.add(e.code)); addEventListener('keyup', e => keys.delete(e.code));
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  camera.getWorldDirection(fwd); right.crossVectors(fwd, camera.up).normalize();
  const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 60 : 6) * Math.max(1, camera.position.distanceTo(controls.target) / 50) * dt;
  move.set(0, 0, 0);
  if (keys.has('KeyW')) move.add(fwd); if (keys.has('KeyS')) move.sub(fwd);
  if (keys.has('KeyD')) move.add(right); if (keys.has('KeyA')) move.sub(right);
  if (keys.has('KeyE')) move.y += 1; if (keys.has('KeyQ')) move.y -= 1;
  if (move.lengthSq()) { move.normalize().multiplyScalar(speed); camera.position.add(move); controls.target.add(move); }
  controls.update(); renderer.render(scene, camera);
});
Object.assign(window, {__seewelt: {renderer, scene, camera, controls, set, blick}});
