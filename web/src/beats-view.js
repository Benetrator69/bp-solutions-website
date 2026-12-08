// Teil B: Ansicht des LoFi-Players wie Benedikts Videos: schwarz, weiße Welle, großer Titel, kleiner Untertitel.
// Raumtextur (Canvas, drawBeats/drawBeatsWave) und Nahansicht (createBeatsPanel) zeigen denselben Zustand.
import {BEATS_TRACKS, BEATS_SUBTITLE, BEATS_ERROR} from './beats-logic.js';

export const WAVE_POINTS = 96;
const SANS = "Figtree, system-ui, sans-serif";

// Analyser-Daten → WAVE_POINTS Spitzenwerte (je Block der Wert mit dem größten Betrag; ein Mittelwert der Zeitsignale läge fast bei 0 und die Linie bliebe flach); die Ränder laufen wie im Video aus.
export function wavePoints(data, n = WAVE_POINTS) {
  const out = new Float32Array(n);
  if (!data?.length) return out;
  const step = data.length / n;
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    let s = 0; for (let k = a; k < b; k++) if (Math.abs(data[k]) > Math.abs(s)) s = data[k];
    out[i] = s * Math.sin(Math.PI * i / (n - 1)) ** 0.8;
  }
  return out;
}
export const waveRect = r => ({x: r.x, y: Math.round(r.y + r.h * 0.12), w: r.w, h: Math.round(r.h * 0.4)});

export function drawBeatsWave(g, r, wave) {
  const b = waveRect(r), mid = b.y + b.h / 2, amp = b.h * 0.42, x0 = b.x + b.w * 0.1, x1 = b.x + b.w * 0.9;
  g.save(); g.fillStyle = '#000'; g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = 'rgba(255,255,255,0.88)'; g.lineWidth = Math.max(2, r.h * 0.006); g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  wave.forEach((v, i) => { const x = x0 + (x1 - x0) * i / (wave.length - 1), y = mid - Math.max(-1, Math.min(1, v * 4)) * amp; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke(); g.restore();
}

export function drawBeats(g, r, {state, wave = new Float32Array(WAVE_POINTS)}) {
  const track = BEATS_TRACKS.find(t => t.id === state.track) ?? BEATS_TRACKS[0];
  g.save(); g.fillStyle = '#000'; g.fillRect(r.x, r.y, r.w, r.h);
  drawBeatsWave(g, r, wave);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
  g.font = `800 ${Math.round(r.h * 0.13)}px ${SANS}`; g.fillText(track.title, r.x + r.w / 2, r.y + r.h * 0.7);
  g.fillStyle = '#9a9a9a'; g.font = `600 ${Math.round(r.h * 0.04)}px ${SANS}`;
  g.fillText(state.error ? BEATS_ERROR : BEATS_SUBTITLE, r.x + r.w / 2, r.y + r.h * 0.78);
  g.font = `500 ${Math.round(r.h * 0.036)}px ${SANS}`;                 // Titelreihe, aktiver Titel weiß
  BEATS_TRACKS.forEach((t, i) => { g.fillStyle = t.id === track.id ? '#fff' : '#6d6d6d'; g.fillText(t.title, r.x + r.w * (0.2 + i * 0.2), r.y + r.h * 0.9); });
  const px = r.x + r.w * 0.06, py = r.y + r.h * 0.88, s = r.h * 0.035;  // Play- bzw. Pause-Zeichen
  g.fillStyle = '#fff'; g.beginPath();
  if (state.playing) { g.rect(px - s, py - s, s * 0.7, s * 2); g.rect(px + s * 0.3, py - s, s * 0.7, s * 2); }
  else { g.moveTo(px - s * 0.8, py - s); g.lineTo(px + s, py); g.lineTo(px - s * 0.8, py + s); g.closePath(); }
  g.fill(); g.restore();
}

export function drawBeatsIcon(g, x, y, size) {   // Tab-Symbol: schwarzes Quadrat mit weißer Welle
  g.save(); g.fillStyle = '#000'; g.beginPath(); if (g.roundRect) g.roundRect(x, y, size, size, size * 0.22); else g.rect(x, y, size, size); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, size * 0.07); g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i <= 16; i++) { const px = x + size * (0.15 + 0.7 * i / 16), py = y + size / 2 - Math.sin(i * 1.3) * Math.sin(Math.PI * i / 16) * size * 0.22; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.stroke(); g.restore();
}

// Nahansicht: Welle (Canvas), Titel, Untertitel/Fehler, Titelwahl, Play/Pause, Lautstärke.
export function createBeatsPanel(player, {reduced = false, onPlay = () => {}} = {}) {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const canvas = el('canvas', {className: 'beats-wave', width: 1200, height: 260}); canvas.setAttribute('aria-hidden', 'true');
  const title = el('h3', {className: 'beats-title'}), sub = el('p', {className: 'beats-sub'});
  const retry = el('button', {type: 'button', className: 'beats-retry', textContent: 'Erneut versuchen', hidden: true});
  const list = el('div', {className: 'beats-list'}); list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Titel');
  const picks = BEATS_TRACKS.map(t => { const b = el('button', {type: 'button', textContent: t.title}); b.addEventListener('click', () => player.select(t.id)); list.append(b); return b; });
  const play = el('button', {type: 'button', className: 'beats-play'});
  const vol = el('input', {type: 'range', id: 'beats-volume', min: '0', max: '1', step: '0.05'});
  const controls = el('div', {className: 'beats-controls'}, play, el('label', {htmlFor: 'beats-volume', textContent: 'Lautstärke'}), vol);
  play.addEventListener('click', () => { if (!player.state.playing) onPlay(); player.toggle(); });
  retry.addEventListener('click', () => { onPlay(); player.play(); });
  vol.addEventListener('input', () => player.setVolume(Number(vol.value)));
  const node = el('div', {className: 'beats'}, canvas, title, sub, retry, list, controls);
  const g = canvas.getContext('2d'), buf = new Float32Array(2048), full = {x: 0, y: 0, w: canvas.width, h: canvas.height / 0.4};
  let raf = 0;
  const frame = () => {
    raf = 0;
    const has = player.wave(buf);
    g.clearRect(0, 0, canvas.width, canvas.height);
    drawBeatsWave(g, {...full, y: -full.h * 0.12}, has ? wavePoints(buf) : new Float32Array(WAVE_POINTS));
    if (player.state.playing && !reduced) raf = requestAnimationFrame(frame);   // läuft, solange gespielt wird (der Analyser entsteht erst nach dem Play-Zustand)
  };
  function render(s) {
    const track = BEATS_TRACKS.find(t => t.id === s.track);
    title.textContent = track.title;
    sub.textContent = s.error ? BEATS_ERROR : BEATS_SUBTITLE;
    retry.hidden = !s.error;
    picks.forEach((b, i) => b.setAttribute('aria-pressed', String(BEATS_TRACKS[i].id === s.track)));
    play.textContent = s.playing ? 'Pause' : 'Abspielen';
    vol.value = String(s.volume);
    if (!raf) frame();
  }
  const off = player.subscribe(render); render(player.state);
  return {node, stop() { off(); cancelAnimationFrame(raf); raf = 0; }};
}
