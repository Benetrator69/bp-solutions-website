// Egg 4: Darstellung und Bedienung des Pong-Spiels im linken Monitor (Modus „game“ des Retro-Chats, W4-Schnittstelle).
// Canvas 2D mit fester kleiner Auflösung, requestAnimationFrame nur solange das Spiel offen und nicht pausiert ist, kein Ton.
import {FIELD, initialPong, startPong, advance} from './pong.js';
import {CHAT_COLORS} from '../chat-logic.js';

// W12: Farben und Leuchtschrift wie der Retro-Chat (Phosphorgrün, IBM Plex Mono).
const SCALE = 2, GREEN = CHAT_COLORS.text, DIM = CHAT_COLORS.dim, BG = CHAT_COLORS.bg, GLOW = '102,255,140';

export function createPongMode(ctx) {
  const {root, reduced, font} = ctx;
  const wrap = Object.assign(document.createElement('div'), {className: 'pong', tabIndex: 0});
  wrap.setAttribute('role', 'application'); wrap.setAttribute('aria-label', 'Pong gegen den Computer. Pfeiltasten oder W und S bewegen den Schläger, Leertaste pausiert, Escape geht zurück zum Chat.');
  const canvas = Object.assign(document.createElement('canvas'), {width: FIELD.w * SCALE, height: FIELD.h * SCALE, className: 'pong-canvas'});
  canvas.setAttribute('aria-hidden', 'true');
  const help = Object.assign(document.createElement('p'), {className: 'pong-help', textContent: 'Pfeile oder W / S · Maus oder Finger ziehen · Leertaste: Pause · Esc: zurück zum Chat'});
  const live = Object.assign(document.createElement('p'), {className: 'sr-only'}); live.setAttribute('aria-live', 'polite');
  wrap.append(canvas, help, live); root.append(wrap);
  const g = canvas.getContext('2d');

  let state = initialPong(1), acc = 0, last = 0, raf = 0, paused = false, serveTimer = 0, dir = 0, targetY = null, held = new Set();
  const autoStart = !reduced();
  const say = text => { live.textContent = text; };
  const draw = () => {
    const s = SCALE;
    g.fillStyle = BG; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = DIM; for (let y = 2; y < FIELD.h; y += 8) g.fillRect((FIELD.w / 2 - 0.5) * s, y * s, s, 4 * s);
    g.fillStyle = GREEN;
    g.fillRect(FIELD.paddleX * s, (state.player.y - FIELD.paddleH / 2) * s, FIELD.paddleW * s, FIELD.paddleH * s);
    g.fillRect((FIELD.w - FIELD.paddleX - FIELD.paddleW) * s, (state.cpu.y - FIELD.paddleH / 2) * s, FIELD.paddleW * s, FIELD.paddleH * s);
    if (state.status === 'play') g.fillRect((state.ball.x - FIELD.ball / 2) * s, (state.ball.y - FIELD.ball / 2) * s, FIELD.ball * s, FIELD.ball * s);
    // Leuchtschrift: zwei Durchgänge mit Schatten (weit, nah), dann der Kern
    const glow = draw => { for (const [blur, a] of [[9, 0.35], [3, 0.7]]) { g.shadowColor = `rgba(${GLOW},${a})`; g.shadowBlur = blur; draw(); } g.shadowBlur = 0; draw(); };
    g.font = `500 ${22 * s / 2}px ${font}`; g.textAlign = 'center';
    glow(() => { g.fillText(String(state.score.player), (FIELD.w / 2 - 14) * s, 16 * s); g.fillText(String(state.score.cpu), (FIELD.w / 2 + 14) * s, 16 * s); });
    g.font = `500 ${14 * s / 2}px ${font}`;
    const msg = paused ? 'Pause · Leertaste weiter' : state.status === 'serve' ? (autoStart ? '' : 'Leertaste startet')
      : state.status === 'over' ? `${state.winner === 'player' ? 'Gewonnen' : 'Verloren'} · Leertaste: neues Spiel` : '';
    if (msg) glow(() => g.fillText(msg, FIELD.w / 2 * s, (FIELD.h / 2 + 5) * s));
  };
  const scheduleServe = () => { clearTimeout(serveTimer); if (autoStart && state.status === 'serve') serveTimer = setTimeout(() => { if (!paused && state.status === 'serve') { state = startPong(state); loop(); } }, 900); };
  function frame(now) {
    raf = 0; const before = state.score.player + state.score.cpu, was = state.status;
    ({state, acc} = advance(state, {dir, targetY}, last ? (now - last) / 1000 : 0, acc)); last = now;
    if (state.score.player + state.score.cpu !== before) say(`Stand ${state.score.player} zu ${state.score.cpu}`);
    if (state.status === 'over' && was !== 'over') say(`${state.winner === 'player' ? 'Gewonnen' : 'Verloren'}, ${state.score.player} zu ${state.score.cpu}`);
    draw();
    if (state.status === 'serve') scheduleServe();
    if (state.status === 'play' && !paused) raf = requestAnimationFrame(frame); else last = 0;
  }
  function loop() { if (!raf && !paused) { last = 0; raf = requestAnimationFrame(frame); } }
  function pause() { if (paused) return; paused = true; cancelAnimationFrame(raf); raf = 0; last = 0; clearTimeout(serveTimer); draw(); }
  function resume() { if (!paused) return; paused = false; last = 0; if (state.status === 'play') loop(); else scheduleServe(); draw(); }
  const space = () => {
    if (state.status === 'over') { state = initialPong(state.seed + 1); acc = 0; paused = false; draw(); autoStart ? scheduleServe() : null; return; }
    if (state.status === 'serve') { paused = false; state = startPong(state); loop(); return; }
    paused ? resume() : pause();
  };
  const KEYS = {ArrowUp: -1, w: -1, W: -1, ArrowDown: 1, s: 1, S: 1};
  const setDir = () => { const v = [...held]; dir = v.length ? v[v.length - 1] : 0; if (dir) targetY = null; };
  wrap.addEventListener('keydown', e => {
    if (e.key in KEYS) { e.preventDefault(); held.delete(KEYS[e.key]); held.add(KEYS[e.key]); setDir(); }
    else if (e.key === ' ') { e.preventDefault(); space(); }
  });
  wrap.addEventListener('keyup', e => { if (e.key in KEYS) { held.delete(KEYS[e.key]); setDir(); } });
  const toY = e => { const r = canvas.getBoundingClientRect(); return (e.clientY - r.top) / r.height * FIELD.h; };
  canvas.addEventListener('pointerdown', e => { wrap.focus({preventScroll: true}); targetY = toY(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ } if (paused) resume(); if (state.status === 'serve' && !autoStart) space(); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) targetY = toY(e); });
  const onVisibility = () => { if (document.hidden) pause(); };
  const onBlur = () => pause();
  document.addEventListener('visibilitychange', onVisibility); window.addEventListener('blur', onBlur);
  wrap.addEventListener('focusout', e => { if (!e.relatedTarget || !wrap.contains(e.relatedTarget)) pause(); });
  wrap.addEventListener('focusin', () => { if (paused && autoStart && state.status !== 'over') resume(); });

  draw();
  if (autoStart) { scheduleServe(); } else paused = false;
  return {
    focus() { wrap.focus({preventScroll: true}); },
    handleEscape() { ctx.exit(); return true; },   // Esc beendet das Spiel und kehrt zum Chat zurück (Verlauf bleibt)
    unmount() { pause(); document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('blur', onBlur); wrap.remove(); },
    getState: () => state,
    get paused() { return paused; },
    get running() { return raf !== 0; },
  };
}
