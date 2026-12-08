import * as THREE from 'three';

// A3-3 Tiefe der Kulisse. Der Raum behält camera.far 260: Jede Änderung von far rundet die Tiefe im Raum anders und lässt an fast
// deckungsgleichen Raumflächen einzelne Kantenpixel umspringen (gemessen: far 1200 wie 21000, ≈ 460 Pixel in der Startansicht).
// Die Kulisse schreibt ihre Tiefe darum selbst: dieselbe Nahebene, aber far = SET_FAR. Für dieselbe Entfernung ist sie damit um
// ≈ 2·10⁻⁴ kleiner als im Raum, was wenige cm hinter einer Raumfläche ausgeglichen ist; die Kulisse liegt überall Meter dahinter.
export const SET_FAR = 21000;                // Himmelsschale + Weg der Kamera im Raum
// clip.z = A·z_view + B wie in PerspectiveCamera, nur mit eigenem far
export const depthFor = (near, far) => new THREE.Vector2(-(far + near) / (far - near), -2 * far * near / (far - near));
export const uDepthAB = {value: depthFor(0.05, SET_FAR)};
// Vertex-Shader der Kulisse und der Birke
export const DEPTH_GLSL = /* glsl */`
uniform vec2 uDepthAB;
vec4 project(vec4 w){ vec4 v = viewMatrix * w, c = projectionMatrix * v; c.z = uDepthAB.x * v.z + uDepthAB.y; return c; }`;
// Defines aller Kulissen-Shader: kein Bildschirm-Schnee aus dem Baustein, die Flocken sind echt (schnee.js)
export const SET_DEFINES = {SCREEN_SNOW: 0};
