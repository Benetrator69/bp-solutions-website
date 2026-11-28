// Gezeichnete Symbole (W4/W5), gemeinsam für Desktop und Handy: App-Platzhalter, Randsymbole, Dummy-Symbole des Handys.
// Eigene, einfache Zeichen im Stil des Raums; keine Systemsymbole fremder Hersteller.
const C = {cream: '#FBEBD0', paper: '#FBF3E2', ink: '#2B2623', wine: '#6E2233'};
export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function drawGlyph(g, glyph, x, y, s, ink) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  if (glyph === 'beleg') {                                               // Beleg mit Zeilen und gezacktem Rand
    g.beginPath(); g.moveTo(28, 18); g.lineTo(72, 18); g.lineTo(72, 80);
    for (let i = 0; i < 4; i++) { g.lineTo(66.5 - i * 11, 86); g.lineTo(61 - i * 11, 80); }
    g.lineTo(28, 80); g.closePath(); g.stroke();
    for (const ly of [36, 50]) { g.beginPath(); g.moveTo(39, ly); g.lineTo(61, ly); g.stroke(); }
    g.beginPath(); g.moveTo(39, 64); g.lineTo(52, 64); g.stroke();
  } else if (glyph === 'sonne') {                                        // Sonnenaufgang über einer Linie
    g.beginPath(); g.arc(50, 66, 20, Math.PI, 0); g.fill();
    for (let k = 0; k < 5; k++) { const a = Math.PI + (k + 0.5) * Math.PI / 5; g.beginPath(); g.moveTo(50 + Math.cos(a) * 30, 66 + Math.sin(a) * 30); g.lineTo(50 + Math.cos(a) * 40, 66 + Math.sin(a) * 40); g.stroke(); }
    g.beginPath(); g.moveTo(16, 74); g.lineTo(84, 74); g.stroke();
  } else if (glyph === 'uhr') {
    g.beginPath(); g.arc(50, 50, 31, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(50, 50); g.lineTo(50, 31); g.moveTo(50, 50); g.lineTo(64, 58); g.stroke();
  } else if (glyph === 'wetter') {                                      // Sonne hinter einer Wolke
    g.beginPath(); g.arc(60, 38, 16, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 6; k++) { const a = -Math.PI * 0.95 + k * Math.PI / 5; g.beginPath(); g.moveTo(60 + Math.cos(a) * 23, 38 + Math.sin(a) * 23); g.lineTo(60 + Math.cos(a) * 30, 38 + Math.sin(a) * 30); g.stroke(); }
    g.beginPath(); g.moveTo(26, 76); g.arc(32, 64, 12, Math.PI * 0.6, Math.PI * 1.6); g.arc(48, 56, 15, Math.PI * 1.1, Math.PI * 1.95); g.arc(66, 66, 11, Math.PI * 1.4, Math.PI * 0.45); g.closePath(); g.fill();
  } else if (glyph === 'zeiger') {                                      // Zifferblatt mit Strichen und drei Zeigern
    g.beginPath(); g.arc(50, 50, 34, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2B2623'; g.lineWidth = 4;
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.moveTo(50 + Math.cos(a) * 26, 50 + Math.sin(a) * 26); g.lineTo(50 + Math.cos(a) * 30, 50 + Math.sin(a) * 30); g.stroke(); }
    g.lineWidth = 6; g.beginPath(); g.moveTo(50, 50); g.lineTo(50, 30); g.moveTo(50, 50); g.lineTo(64, 56); g.stroke();
    g.strokeStyle = '#C9457A'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(50, 58); g.lineTo(38, 24); g.stroke();
  } else if (glyph === 'stift') {                                       // Zettel mit Zeilen und schrägem Stift
    for (const ly of [32, 48, 64]) { g.beginPath(); g.moveTo(20, ly); g.lineTo(ly === 64 ? 44 : 58, ly); g.stroke(); }
    g.save(); g.translate(64, 62); g.rotate(-Math.PI / 4);
    g.fillRect(-6, -30, 12, 42); g.beginPath(); g.moveTo(-6, 14); g.lineTo(6, 14); g.lineTo(0, 26); g.closePath(); g.fill(); g.restore();
  } else if (glyph === 'buch') {                                         // aufgeschlagenes Buch
    g.beginPath(); g.moveTo(50, 32); g.quadraticCurveTo(34, 22, 16, 26); g.lineTo(16, 74); g.quadraticCurveTo(34, 70, 50, 80);
    g.quadraticCurveTo(66, 70, 84, 74); g.lineTo(84, 26); g.quadraticCurveTo(66, 22, 50, 32); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(50, 32); g.lineTo(50, 80); g.stroke();
  }
  g.restore();
}
export function drawAppIcon(g, project, x, y, size, image) {
  g.save();
  g.shadowColor = 'rgba(30,36,64,0.28)'; g.shadowBlur = size * 0.08; g.shadowOffsetY = size * 0.03;
  if (image) { g.drawImage(image, x, y, size, size); g.restore(); return; }   // echtes Icon (eigene runde Ecken), keine Farbfläche darunter
  roundRect(g, x, y, size, size, size * 0.22); g.fillStyle = project.color; g.fill();
  g.restore();
  g.save(); roundRect(g, x, y, size, size, size * 0.22); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x, y, size, size * 0.42);              // leichter gemalter Glanz
  g.restore();
  drawGlyph(g, project.glyph, x + size * 0.1, y + size * 0.1, size * 0.8, project.ink);
}
export function drawSideIcon(g, kind, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineJoin = 'round';
  if (kind === 'ordner') {
    g.fillStyle = '#C98A3C'; roundRect(g, 6, 18, 40, 20, 6); g.fill();
    g.fillStyle = '#E2A85A'; roundRect(g, 6, 28, 88, 60, 8); g.fill();
    g.fillStyle = 'rgba(90,58,34,0.35)'; g.fillRect(6, 34, 88, 4);
  } else if (kind === 'notiz') {
    g.fillStyle = C.paper; roundRect(g, 18, 8, 64, 84, 6); g.fill();
    g.fillStyle = C.wine; g.fillRect(18, 8, 64, 14);
    g.strokeStyle = '#7C93B5'; g.lineWidth = 3;
    for (let ly = 38; ly < 86; ly += 12) { g.beginPath(); g.moveTo(26, ly); g.lineTo(74, ly); g.stroke(); }
  } else {
    g.fillStyle = C.paper; g.beginPath(); g.moveTo(20, 8); g.lineTo(62, 8); g.lineTo(80, 26); g.lineTo(80, 92); g.lineTo(20, 92); g.closePath(); g.fill();
    g.fillStyle = '#D9C9AA'; g.beginPath(); g.moveTo(62, 8); g.lineTo(62, 26); g.lineTo(80, 26); g.closePath(); g.fill();
    g.fillStyle = C.ink; for (let ly = 40; ly < 84; ly += 11) g.fillRect(30, ly, ly % 2 ? 30 : 40, 4);
  }
  g.restore();
}

// Symbol als Bild für HTML (einmal in ein Canvas gezeichnet).
export function iconImage(draw, size = 192) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return Object.assign(document.createElement('img'), {src: c.toDataURL('image/png'), alt: '', width: size, height: size, decoding: 'async'});
}
