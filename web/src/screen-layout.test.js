import test from 'node:test';
import assert from 'node:assert/strict';
import {fitDistance, rectFromPoints, settledRect, cycleFocus, availableBox} from './screen-layout.js';

test('fitDistance: Fläche passt in den Anteil des Bildes, der knappere Rand entscheidet', () => {
  const tan = Math.tan(31 * Math.PI / 180);
  // 0,6 × 0,34 m, 62° Sichtwinkel, 16:10, 80 % Breite und 75 % Höhe
  const d = fitDistance({width: .6, height: .34, fovDeg: 62, aspect: 1.6, fx: .8, fy: .75});
  const visH = 2 * d * tan, visW = visH * 1.6;
  assert.ok(.6 / visW <= .8 + 1e-9 && .34 / visH <= .75 + 1e-9);
  assert.ok(Math.abs(.6 / visW - .8) < 1e-9 || Math.abs(.34 / visH - .75) < 1e-9);
});

test('availableBox: Ränder für Kopfleiste und Zurück-Leiste, schmal = ganzer Bildschirm', () => {
  // W13: Der Monitor füllt den Großteil des Fensters (Rand und Gehäuse bleiben sichtbar)
  assert.deepEqual(availableBox({vw: 1280, vh: 800}), {fx: (1280 - 2 * 64) / 1280, fy: (800 - 2 * 92) / 800, full: false});
  assert.ok(availableBox({vw: 1280, vh: 800}).fx >= .85 && availableBox({vw: 1280, vh: 800}).fy >= .75);
  assert.equal(availableBox({vw: 390, vh: 844}).full, true);
});

test('rectFromPoints: umschließendes Rechteck projizierter Ecken (Normalkoordinaten -> Pixel)', () => {
  const r = rectFromPoints([{x: -.5, y: .5}, {x: .5, y: .5}, {x: -.5, y: -.5}, {x: .5, y: -.5}], 1000, 800);
  assert.deepEqual(r, {left: 250, top: 200, width: 500, height: 400});
});

test('settledRect: ruhig, wenn sich keine Kante um mehr als einen halben Pixel bewegt', () => {
  const a = {left: 10, top: 10, width: 100, height: 50};
  assert.equal(settledRect(a, {...a, left: 10.3}), true);
  assert.equal(settledRect(a, {...a, width: 101}), false);
  assert.equal(settledRect(null, a), false);
});

test('cycleFocus: Tab läuft im Kreis, Umschalt+Tab rückwärts, ohne Fokus an den Anfang/ans Ende', () => {
  assert.equal(cycleFocus(2, 3, false), 0);
  assert.equal(cycleFocus(0, 3, true), 2);
  assert.equal(cycleFocus(1, 3, false), null);   // mitten drin: Browser macht weiter
  assert.equal(cycleFocus(-1, 3, false), 0);
  assert.equal(cycleFocus(-1, 3, true), 2);
  assert.equal(cycleFocus(0, 0, false), null);
});

// W13: HTML-Fläche genau IN der Bildschirmfläche (CSS matrix3d aus vier Ecken)
import {homography, applyHomography, cssMatrix3d, panelSize, cornersToPixels, cornerError, screenPlane} from './screen-layout.js';
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const RECT = (w, h) => [{x: 0, y: 0}, {x: w, y: 0}, {x: 0, y: h}, {x: w, y: h}];

test('Homographie: bildet die vier Ecken genau ab, auch perspektivisch verzerrt', () => {
  for (const dst of [
    [{x: 10, y: 20}, {x: 410, y: 20}, {x: 10, y: 320}, {x: 410, y: 320}],                 // nur verschoben/skaliert
    [{x: 100, y: 80}, {x: 900, y: 120}, {x: 120, y: 560}, {x: 880, y: 600}],              // Trapez (Perspektive)
    [{x: 300, y: 100}, {x: 1000, y: 60}, {x: 260, y: 500}, {x: 1030, y: 560}],
  ]) {
    const H = homography(RECT(800, 450), dst);
    RECT(800, 450).forEach((p, i) => { const q = applyHomography(H, p); near(q.x, dst[i].x, 1e-6); near(q.y, dst[i].y, 1e-6); });
  }
});

test('Homographie: Einheitsfall ergibt die Einheitsmatrix; matrix3d in CSS-Spaltenordnung', () => {
  const H = homography(RECT(100, 50), RECT(100, 50));
  [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, i) => near(H[i], v, 1e-9));
  const m = cssMatrix3d(homography(RECT(100, 50), [{x: 5, y: 7}, {x: 105, y: 7}, {x: 5, y: 57}, {x: 105, y: 57}]));
  assert.match(m, /^matrix3d\(/);
  const v = m.slice(9, -1).split(',').map(Number);
  assert.equal(v.length, 16);
  near(v[0], 1); near(v[5], 1); near(v[10], 1); near(v[12], 5); near(v[13], 7); near(v[15], 1);
});

test('Ecken: Normalkoordinaten -> Pixel; Fläche aus den mittleren Kantenlängen; Abweichung in Pixeln', () => {
  const px = cornersToPixels([{x: -.5, y: .5}, {x: .5, y: .5}, {x: -.5, y: -.5}, {x: .5, y: -.5}], 1000, 800);
  assert.deepEqual(px, [{x: 250, y: 200}, {x: 750, y: 200}, {x: 250, y: 600}, {x: 750, y: 600}]);
  const size = panelSize([{x: 0, y: 0}, {x: 400, y: 0}, {x: 0, y: 300}, {x: 420, y: 300}]);
  near(size.w, 410); near(size.h, (300 + Math.hypot(20, 300)) / 2);
  assert.equal(cornerError([{x: 0, y: 0}, {x: 1, y: 1}], [{x: 0, y: 2}, {x: 1, y: 1}]), 2);
});

test('Fläche: nie größer als der projizierte Bildschirm (Kanten der Fläche = Kanten der Ecken)', () => {
  const dst = [{x: 100, y: 80}, {x: 900, y: 120}, {x: 120, y: 560}, {x: 880, y: 600}];
  const {w, h} = panelSize(dst), H = homography(RECT(w, h), dst);
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
    const q = applyHomography(H, {x, y});
    assert.ok(q.x >= 100 - 1e-6 && q.x <= 900 + 1e-6 && q.y >= 80 - 1e-6 && q.y <= 600 + 1e-6);
  }
});

// Bildschirm-bündig: die Bildfläche liegt auf der Vorderseite der Blender-Bildschirmfläche, nicht davor
test('screenPlane: Fläche liegt auf der Vorderseite der Bildschirm-Box, volle Breite und Höhe', () => {
  const p = screenPlane({min: [-0.77, 1.158, -2.469], max: [-0.044, 1.568, -2.391]});
  assert.ok(Math.abs(p.position[0] - (-0.407)) < 1e-9 && Math.abs(p.position[1] - 1.363) < 1e-9);
  assert.ok(Math.abs(p.position[2] - (-2.391 + p.lift)) < 1e-12);
  assert.ok(p.lift > 0 && p.lift <= 0.002, 'nur ein Hauch vor der Fläche (gegen Flimmern), nicht 4,6 cm');
  assert.ok(Math.abs(p.width - 0.726) < 1e-9 && Math.abs(p.height - 0.41) < 1e-9);
  assert.deepEqual(p.half.map(v => +v.toFixed(6)), [0.363, 0.205]);
});

// Befund 2026-11-24: Die Monitore stehen im GLB um die Hochachse gedreht (links ≈ 5,7°, rechts ≈ −6,9°, Tisch 1,28-fach).
// Die Bildfläche entsteht aus der lokalen Geometrie-Box von m_screen und dessen Weltmatrix: bündig auf der Vorderseite,
// gleich gedreht, Normale = Monitor-Normale (früher: achsparallele Welt-Hülle, ungedreht, Rechteck über schrägem Gehäuse).
const composeTRS = ([tx, ty, tz], [qx, qy, qz, qw], s) => {   // wie THREE.Matrix4.compose (Spaltenordnung)
  const n = Math.hypot(qx, qy, qz, qw); qx /= n; qy /= n; qz /= n; qw /= n;
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz, xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2, wx = qw * x2, wy = qw * y2, wz = qw * z2;
  return [(1 - (yy + zz)) * s, (xy + wz) * s, (xz - wy) * s, 0, (xy - wz) * s, (1 - (xx + zz)) * s, (yz + wx) * s, 0, (xz + wy) * s, (yz - wx) * s, (1 - (xx + yy)) * s, 0, tx, ty, tz, 1];
};
const apply = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

for (const [name, qy] of [['links', 0.05], ['rechts', -0.06]]) {
  test(`screenPlane: gedrehter Monitor (${name}) – Ecken ≤ 1 mm auf der Vorderseite von m_screen, Normale = Monitor-Normale`, () => {
    const matrix = composeTRS([-0.4, 1.36, -2.43], [0, qy, 0, Math.sqrt(1 - qy * qy)], 1.28);
    const min = [-0.28, -0.16, -0.012], max = [0.28, 0.16, 0.004];
    const p = screenPlane({min, max, matrix});
    near(p.width, 0.56 * 1.28, 1e-9); near(p.height, 0.32 * 1.28, 1e-9);
    const z = apply(matrix, [0, 0, 1]), o = apply(matrix, [0, 0, 0]), len = dist(z, o);
    const want = [(z[0] - o[0]) / len, (z[1] - o[1]) / len, (z[2] - o[2]) / len];
    assert.ok(dist(p.normal, want) < 1e-9, `Normale ${p.normal} != ${want}`);
    assert.ok(Math.abs(p.normal[0]) > 0.09, 'Normale ist mitgedreht, nicht +z');
    const front = [[min[0], max[1]], [max[0], max[1]], [min[0], min[1]], [max[0], min[1]]].map(([x, y]) => apply(matrix, [x, y, max[2]]));
    const [hw, hh] = p.half;
    const corners = [[-hw, hh], [hw, hh], [-hw, -hh], [hw, -hh]].map(([u, v]) => p.position.map((c, i) => c + u * p.xAxis[i] + v * p.yAxis[i]));
    corners.forEach((c, i) => assert.ok(dist(c, front[i]) <= 0.001 + 1e-9, `Ecke ${i}: ${dist(c, front[i])} m`));
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    assert.ok(Math.abs(dot(p.xAxis, p.normal)) < 1e-9 && Math.abs(dot(p.yAxis, p.normal)) < 1e-9 && Math.abs(dot(p.xAxis, p.yAxis)) < 1e-9, 'Achsen senkrecht');
  });
}

// Nahansicht: Die HTML-Fläche richtet sich nach der echten Vorderseite von m_screen, nicht nach der 1 mm davor
// schwebenden Bildfläche – aus 40 cm Abstand wären das sonst rund 2 px zu groß an jeder Ecke.
import {faceCorners} from './screen-layout.js';
test('faceCorners: lokale Ecken der Bildfläche (oben links, oben rechts, unten links, unten rechts) auf der Vorderseite', () => {
  const p = screenPlane({min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5], matrix: composeTRS([0, 1, -2], [0, 0.05, 0, Math.sqrt(1 - 0.0025)], 1)});
  const want = [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]];
  faceCorners(p).forEach((c, i) => { near(c[0], want[i][0], 1e-12); near(c[1], want[i][1], 1e-12); near(c[2], -p.lift, 1e-15); });
});
