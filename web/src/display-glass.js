import * as THREE from 'three';

// W13: Bildschirme im Raum wirken wie leuchtende Displays hinter Glas statt wie helle Aufkleber.
// - Helligkeit folgt der Tageszeit (tagsüber gedämpft, nachts voll), als Farbfaktor des Display-Materials.
// - Glas: ein Überzug mit derselben Geometrie: schmaler dunkler Innenrand, leichte Vignette, schräger Glanzverlauf
//   und Fresnel bei flachem Blick (wie das Fensterglas in window-glass.js).
// - Nachts ein sehr schwacher Lichtschein auf der Tischplatte vor jedem Monitor (additives Flächenstück, nicht gebacken).
// Alles wird nur bei Änderung der Uhrzeit gesetzt (einmal pro Sekunde), keine Dauer-Animation.
export const DISPLAY = {day: 0.66, night: 1, glassDay: 0.13, glassNight: 0.05, spillNight: 0.28};

const mix = (a, b, t) => a + (b - a) * t;
export const displayLevel = state => mix(DISPLAY.night, DISPLAY.day, state.daylight);
export const glassStrength = state => mix(DISPLAY.glassNight, DISPLAY.glassDay, state.daylight);
export const spillLevel = state => DISPLAY.spillNight * Math.max(0, 1 - state.daylight * 1.6) * (state.daylight > 0.6 ? 0 : 1);

const vertexShader = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
void main() {
  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
// Ausgabe vormultipliziert: dunkler Rand/Vignette dunkeln ab, Glanz hellt auf.
const fragmentShader = /* glsl */`
uniform float strength, edge, vignette, aspect;
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
void main() {
  vec2 d = min(vUv, 1.0 - vUv) * vec2(aspect, 1.0);
  float border = 1.0 - smoothstep(0.0, edge, min(d.x, d.y));            // (kaum noch) Innenrand: ein dunkler Rahmen im Display wirkte wie ein zweiter Bildschirm
  float vig = smoothstep(0.35, 0.95, length((vUv - 0.5) * vec2(1.0, 1.15)) * 1.3) * vignette;
  float dark = clamp(border * 0.75 + vig, 0.0, 0.85);
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 3.0);
  float s = vUv.x * 0.7 + (1.0 - vUv.y);                                // Glanzverlauf von oben links
  float sheen = strength * (0.55 * smoothstep(0.9, 0.0, s) + 0.35 * smoothstep(0.05, 0.0, abs(s - 0.62)) + 1.6 * f);
  sheen *= 1.0 - dark;
  gl_FragColor = vec4(vec3(sheen), clamp(dark + sheen, 0.0, 0.9));
}`;

function glassFor(mesh, aspect) {
  const material = new THREE.ShaderMaterial({
    uniforms: {strength: {value: DISPLAY.glassDay}, edge: {value: 0.002}, vignette: {value: 0.3}, aspect: {value: aspect}},
    vertexShader, fragmentShader, transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
  });
  const glass = new THREE.Mesh(mesh.geometry, material);
  glass.name = 'display_glass'; glass.raycast = () => {}; glass.renderOrder = 3;
  mesh.add(glass);
  return material;
}

function spillTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grad = g.createRadialGradient(64, 40, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.35)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// displays: [{mesh, tint, spill}] — mesh = Display-Fläche mit MeshBasicMaterial (map), tint = Farbe des Scheins.
export function createDisplayGlass(model, displays) {
  const glasses = [], spills = [], materials = [];
  const box = new THREE.Box3(), center = new THREE.Vector3(), size = new THREE.Vector3(), normal = new THREE.Vector3();
  const texture = spillTexture();
  for (const d of displays) {
    if (!d.mesh?.material) continue;
    materials.push(d.mesh.material);
    d.mesh.geometry.computeBoundingBox();
    const gs = d.mesh.geometry.boundingBox.getSize(size);
    glasses.push(glassFor(d.mesh, Math.max(gs.x, gs.y, 1e-6) / Math.max(Math.min(gs.x, gs.y), 1e-6)));
    if (!d.spill) continue;
    // Schein: flach auf der Tischplatte vor dem Monitor (Unterkante des Monitorfußes = Tischhöhe)
    d.mesh.updateMatrixWorld(true);
    box.setFromObject(d.spill.base); box.getCenter(center); box.getSize(size);
    normal.set(0, 0, 1).transformDirection(d.mesh.matrixWorld);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.25, 0.55), new THREE.MeshBasicMaterial({map: texture, color: d.tint, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
    quad.name = 'display_spill'; quad.raycast = () => {}; quad.rotation.x = -Math.PI / 2;
    quad.position.set(center.x, box.min.y + 0.004, center.z + Math.sign(normal.z || 1) * 0.3);
    quad.visible = false; model.add(quad); spills.push(quad);
  }
  return {
    setTime(state) {
      const level = displayLevel(state), glass = glassStrength(state), spill = spillLevel(state);
      for (const m of materials) m.color.setScalar(level);
      for (const m of glasses) m.uniforms.strength.value = glass;
      for (const q of spills) { q.material.opacity = spill; q.visible = spill > 0.005; }
    },
    count: () => ({displays: materials.length, spills: spills.length}),
  };
}
