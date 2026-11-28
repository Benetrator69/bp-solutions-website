// Nahansicht der Bildschirme: reine Rechnungen für Kamera-Abstand, Lage der HTML-Fläche und Fokusfalle.

// Abstand, bei dem eine Fläche (Breite × Höhe in m) höchstens fx der Bildbreite und fy der Bildhöhe einnimmt.
export function fitDistance({width, height, fovDeg, aspect, fx, fy}) {
  const t = 2 * Math.tan(fovDeg * Math.PI / 360);
  return Math.max(height / (fy * t), width / (fx * t * aspect));
}

// Platz für die Fläche: seitlich 64 px, oben/unten je 92 px. W13: Der Monitor füllt den Großteil des Fensters,
// sein Gehäuse bleibt am Rand sichtbar; die Pillen oben rechts und die Zurück-Leiste liegen darüber.
// Schmale Bildschirme bekommen die Nahansicht bildschirmfüllend.
export const NARROW = 650;
export function availableBox({vw, vh}) {
  if (vw < NARROW) return {fx: 1, fy: 1, full: true};
  return {fx: (vw - 2 * 64) / vw, fy: (vh - 2 * 92) / vh, full: false};
}

// Projizierte Ecken (Normalkoordinaten -1..1) zu einem Pixelrechteck.
export function rectFromPoints(points, vw, vh) {
  const xs = points.map(p => (p.x + 1) / 2 * vw), ys = points.map(p => (1 - p.y) / 2 * vh);
  const left = Math.min(...xs), top = Math.min(...ys);
  return {left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top};
}

export function settledRect(a, b, tolerance = 0.5) {
  if (!a || !b) return false;
  return ['left', 'top', 'width', 'height'].every(k => Math.abs(a[k] - b[k]) <= tolerance);
}

// Fokusfalle: Index, auf den Tab springen muss, oder null (Browser darf normal weiter).
export function cycleFocus(index, count, backwards) {
  if (!count) return null;
  if (index < 0) return backwards ? count - 1 : 0;
  if (!backwards && index === count - 1) return 0;
  if (backwards && index === 0) return count - 1;
  return null;
}

// ---------- W13: HTML-Fläche genau IN der Bildschirmfläche ----------
// Ecken immer in der Reihenfolge oben links, oben rechts, unten links, unten rechts.

// Normalkoordinaten (-1..1, y nach oben) -> Pixel (y nach unten).
export const cornersToPixels = (points, vw, vh) => points.map(p => ({x: (p.x + 1) / 2 * vw, y: (1 - p.y) / 2 * vh}));

// Layout-Größe der Fläche: mittlere Kantenlängen der projizierten Ecken (Maßstab nahe 1, Text bleibt scharf).
export function panelSize([tl, tr, bl, br]) {
  const d = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  return {w: (d(tl, tr) + d(bl, br)) / 2, h: (d(tl, bl) + d(tr, br)) / 2};
}

// Homographie H (3 × 3, h8 = 1) mit H·src[i] = dst[i]; Lösung des 8 × 8-Gleichungssystems (Gauß mit Pivotsuche).
export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const {x, y} = src[i], {x: u, y: v} = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const n = 8;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    if (Math.abs(A[c][c]) < 1e-12) throw new Error('Ecken liegen auf einer Linie');
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  return [...b.map((v, i) => v / A[i][i]), 1];
}

export function applyHomography(H, {x, y}) {
  const w = H[6] * x + H[7] * y + H[8];
  return {x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w};
}

// CSS matrix3d (Spaltenordnung) aus H; z bleibt unverändert.
export function cssMatrix3d(H) {
  const m = [H[0], H[3], 0, H[6], H[1], H[4], 0, H[7], 0, 0, 1, 0, H[2], H[5], 0, H[8]];
  return `matrix3d(${m.map(v => +v.toFixed(10)).join(',')})`;
}

// Größte Abweichung zweier Eckenlisten in Pixeln.
export const cornerError = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));

// Bildfläche eines Monitors aus der LOKALEN Geometrie-Box von m_screen (min/max) und dessen Weltmatrix (16 Werte,
// Spaltenordnung wie THREE.Matrix4.elements; ohne matrix: Box liegt schon in Weltkoordinaten). Die Fläche liegt bündig auf
// der Vorderseite (+z der Box), 1 mm in Richtung der Monitor-Normale davor, und ist wie der Monitor gedreht.
// Befund 2026-11-24: Früher entstand sie aus der achsparallelen Welt-Hülle und stand ungedreht – ein Rechteck über einem
// um 5,7° bzw. −6,9° gedrehten Gehäuse; in der Nahansicht ragte die HTML-Fläche bis zu 116 px über das Gehäuse.
// Rückgabe: position (Mitte), width/height/half (m), xAxis/yAxis (Einheitsvektoren rechts/oben), normal (zum Raum), lift.
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export function screenPlane({min, max, matrix = IDENTITY}) {
  const lift = 0.001;   // nur gegen Flimmern (Z-Konflikt mit der ausgeblendeten Fläche, bleibt auch bei Tiefenpuffer-Rundung davor)
  const m = matrix, at = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  const sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), unit = a => a.map(v => v / len(a));
  const tl = at(min[0], max[1], max[2]), tr = at(max[0], max[1], max[2]), bl = at(min[0], min[1], max[2]), br = at(max[0], min[1], max[2]);
  const width = len(sub(tr, tl)), height = len(sub(tl, bl));
  const xAxis = unit(sub(tr, tl)), yAxis = unit(sub(tl, bl));
  const normal = unit([xAxis[1] * yAxis[2] - xAxis[2] * yAxis[1], xAxis[2] * yAxis[0] - xAxis[0] * yAxis[2], xAxis[0] * yAxis[1] - xAxis[1] * yAxis[0]]);
  const position = [0, 1, 2].map(i => (tl[i] + tr[i] + bl[i] + br[i]) / 4 + normal[i] * lift);
  return {position, width, height, half: [width / 2, height / 2], xAxis, yAxis, normal, lift};
}

// Ecken der echten Vorderseite in lokalen Koordinaten der Bildfläche (oben links, oben rechts, unten links, unten rechts):
// lift zurück auf m_screen. Für die HTML-Fläche der Nahansicht (sonst aus 40 cm Abstand ≈ 2 px zu groß je Ecke).
export const faceCorners = ({half: [hw, hh], lift}) => [[-hw, hh, -lift], [hw, hh, -lift], [-hw, -hh, -lift], [hw, -hh, -lift]];
