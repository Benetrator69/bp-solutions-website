// Egg 4: Pong-ähnliches Spiel (reine Logik, fester Zeitschritt). Kleines Feld, ein Schläger gegen einen einfachen
// Computergegner, Punkte bis 5. Die Darstellung steht in pong-view.js.
export const FIELD = {w: 160, h: 90, paddleW: 3, paddleH: 16, paddleX: 6, ball: 3, win: 5, dt: 1 / 60, ballSpeed: 62};
export const PADDLE_SPEED = 70, CPU_SPEED = 48, BALL_BOOST = 1.07, BALL_MAX = 130;
const HALF = FIELD.paddleH / 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lcg = seed => (Math.imul(seed, 1664525) + 1013904223) >>> 0;

export const initialPong = (seed = 1) => ({status: 'serve', ball: {x: FIELD.w / 2, y: FIELD.h / 2, vx: 0, vy: 0}, player: {y: FIELD.h / 2}, cpu: {y: FIELD.h / 2}, score: {player: 0, cpu: 0}, winner: null, seed, rally: 0});

// Aufschlag: Richtung wechselt mit dem Spielstand, die Neigung kommt aus dem Zufall mit festem Startwert.
export function startPong(state) {
  if (state.status !== 'serve') return state;
  const seed = lcg(state.seed), tilt = ((seed >>> 8) % 61) - 30;
  const dir = (state.score.player + state.score.cpu) % 2 === 0 ? 1 : -1;
  return {...state, status: 'play', seed, ball: {x: FIELD.w / 2, y: FIELD.h / 2, vx: dir * FIELD.ballSpeed, vy: tilt}};
}

function point(state, who) {
  const score = {...state.score, [who]: state.score[who] + 1};
  const over = score[who] >= FIELD.win;
  return {...state, score, status: over ? 'over' : 'serve', winner: over ? who : null, rally: 0, ball: {x: FIELD.w / 2, y: FIELD.h / 2, vx: 0, vy: 0}};
}

export function stepPong(state, input = {}, dt = FIELD.dt) {
  if (state.status !== 'play') return state;
  const {dir = 0, targetY = null} = input;
  const py = targetY !== null ? clamp(targetY, HALF, FIELD.h - HALF) : clamp(state.player.y + dir * PADDLE_SPEED * dt, HALF, FIELD.h - HALF);
  let {x, y, vx, vy} = state.ball;
  const aim = vx > 0 ? y : FIELD.h / 2, diff = aim - state.cpu.y;
  const cy = clamp(state.cpu.y + (Math.abs(diff) < 2 ? 0 : Math.sign(diff) * Math.min(Math.abs(diff), CPU_SPEED * dt)), HALF, FIELD.h - HALF);
  x += vx * dt; y += vy * dt;
  const r = FIELD.ball / 2;
  if (y < r) { y = r; vy = Math.abs(vy); } else if (y > FIELD.h - r) { y = FIELD.h - r; vy = -Math.abs(vy); }
  const hit = (paddleY, edgeX, towards) => {   // Ball trifft Schläger: Richtung drehen, schneller, Neigung nach Trefferstelle
    vx = Math.abs(vx) * BALL_BOOST * towards; vy += (y - paddleY) / HALF * 40;
    const speed = Math.hypot(vx, vy); if (speed > BALL_MAX) { vx *= BALL_MAX / speed; vy *= BALL_MAX / speed; }
    x = edgeX;
  };
  const leftEdge = FIELD.paddleX + FIELD.paddleW, rightEdge = FIELD.w - FIELD.paddleX - FIELD.paddleW;
  if (vx < 0 && x - r <= leftEdge && x - r >= FIELD.paddleX - 2 && Math.abs(y - py) <= HALF + r) hit(py, leftEdge + r, 1);
  else if (vx > 0 && x + r >= rightEdge && x + r <= rightEdge + FIELD.paddleW + 2 && Math.abs(y - cy) <= HALF + r) hit(cy, rightEdge - r, -1);
  const next = {...state, player: {y: py}, cpu: {y: cy}, ball: {x, y, vx, vy}, rally: state.rally};
  if (x < 0) return point(next, 'cpu');
  if (x > FIELD.w) return point(next, 'player');
  return next;
}

// Fester Zeitschritt mit Akkumulator; lange Pausen (Tab im Hintergrund) werden begrenzt.
export function advance(state, input, elapsed, acc = 0) {
  acc += Math.min(Math.max(elapsed, 0), 0.1);
  while (acc >= FIELD.dt - 1e-9) { state = stepPong(state, input); acc -= FIELD.dt; }
  return {state, acc: Math.max(0, acc)};
}
