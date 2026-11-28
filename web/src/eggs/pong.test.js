import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELD, initialPong, startPong, stepPong, advance, PADDLE_SPEED, CPU_SPEED} from './pong.js';

const play = (over = {}) => { const s = startPong(initialPong(1)); return {...s, ...over, ball: {...s.ball, ...(over.ball ?? {})}}; };
const still = {dir: 0, targetY: null};

test('Start: im Aufschlagzustand, Ball in der Mitte, Stand 0:0', () => {
  const s = initialPong(1);
  assert.equal(s.status, 'serve');
  assert.deepEqual(s.score, {player: 0, cpu: 0});
  assert.equal(s.ball.x, FIELD.w / 2);
  assert.equal(stepPong(s, still), s, 'ohne Start bewegt sich nichts');
  assert.equal(startPong(s).status, 'play');
});

test('Ball fliegt, prallt an Ober- und Unterkante ab', () => {
  let s = play({ball: {x: 80, y: 1, vx: 0, vy: -40}});
  s = stepPong(s, still);
  assert.ok(s.ball.vy > 0, 'nach unten abgelenkt');
  let t = play({ball: {x: 80, y: FIELD.h - 1, vx: 0, vy: 40}});
  t = stepPong(t, still);
  assert.ok(t.ball.vy < 0);
  assert.ok(t.ball.y >= 0 && t.ball.y <= FIELD.h);
});

test('Schläger links wirft den Ball zurück, schneller und mit Effet', () => {
  const x = FIELD.paddleX + FIELD.paddleW + 0.5;
  const s0 = play({player: {y: 45}, ball: {x, y: 45, vx: -60, vy: 0}});
  const s = stepPong(s0, still);
  assert.ok(s.ball.vx > 60, `schneller: ${s.ball.vx}`);
  const high = stepPong(play({player: {y: 45}, ball: {x, y: 39, vx: -60, vy: 0}}), still);
  assert.ok(high.ball.vy < 0, 'oberes Ende lenkt nach oben');
  const miss = stepPong(play({player: {y: 10}, ball: {x, y: 80, vx: -60, vy: 0}}), still);
  assert.ok(miss.ball.vx < 0, 'daneben: Ball fliegt weiter');
});

test('Tempo bleibt begrenzt', () => {
  let s = play({player: {y: 45}, ball: {x: FIELD.paddleX + FIELD.paddleW + 0.5, y: 45, vx: -200, vy: 0}});
  s = stepPong(s, still);
  assert.ok(Math.hypot(s.ball.vx, s.ball.vy) <= 130 + 1e-9);
});

test('Punkt: Ball links durch = Computer, rechts durch = Spieler; danach neuer Aufschlag', () => {
  const left = stepPong(play({player: {y: 5}, ball: {x: 0.2, y: 80, vx: -60, vy: 0}}), still);
  assert.deepEqual(left.score, {player: 0, cpu: 1}); assert.equal(left.status, 'serve');
  const right = stepPong(play({cpu: {y: 5}, ball: {x: FIELD.w - 0.2, y: 80, vx: 60, vy: 0}}), still);
  assert.deepEqual(right.score, {player: 1, cpu: 0}); assert.equal(right.status, 'serve');
  assert.equal(right.ball.x, FIELD.w / 2);
});

test('Spielende bei 5 Punkten mit Sieger', () => {
  const s = stepPong(play({score: {player: 4, cpu: 2}, cpu: {y: 5}, ball: {x: FIELD.w - 0.2, y: 80, vx: 60, vy: 0}}), still);
  assert.equal(s.status, 'over'); assert.equal(s.winner, 'player'); assert.equal(s.score.player, 5);
  const c = stepPong(play({score: {player: 1, cpu: 4}, player: {y: 5}, ball: {x: 0.2, y: 80, vx: -60, vy: 0}}), still);
  assert.equal(c.status, 'over'); assert.equal(c.winner, 'cpu');
  assert.equal(stepPong(c, still), c, 'nach Spielende nichts mehr');
});

test('Spieler: Pfeiltasten mit begrenzter Geschwindigkeit, Mauszeiger direkt, nie aus dem Feld', () => {
  const s = stepPong(play({player: {y: 45}}), {dir: 1, targetY: null});
  assert.ok(Math.abs(s.player.y - (45 + PADDLE_SPEED * FIELD.dt)) < 1e-9);
  const m = stepPong(play({player: {y: 45}}), {dir: 0, targetY: 20});
  assert.ok(m.player.y < 45 && m.player.y >= FIELD.paddleH / 2);
  let t = play({player: {y: 45}}); for (let i = 0; i < 400; i++) t = stepPong({...t, ball: {x: 80, y: 45, vx: 0, vy: 0}}, {dir: -1, targetY: null});
  assert.equal(t.player.y, FIELD.paddleH / 2);
});

test('Computer: folgt dem Ball, aber langsamer als der Ball schnell sein kann (schlagbar)', () => {
  assert.ok(CPU_SPEED < FIELD.ballSpeed);
  const s = stepPong(play({cpu: {y: 45}, ball: {x: 100, y: 10, vx: 60, vy: 0}}), still);
  assert.ok(s.cpu.y < 45 && 45 - s.cpu.y <= CPU_SPEED * FIELD.dt + 1e-9);
});

test('fester Zeitschritt: gleiche Eingaben ergeben gleiche Spiele, Akkumulator rechnet Reste mit', () => {
  const run = () => { let st = startPong(initialPong(3)), acc = 0; for (let i = 0; i < 300; i++) ({state: st, acc} = advance(st, still, 1 / 30, acc)); return st; };
  assert.deepEqual(run(), run());
  const r = advance(startPong(initialPong(1)), still, 0.01, 0);
  assert.equal(r.acc, 0.01); assert.deepEqual(r.state, startPong(initialPong(1)));
  const big = advance(startPong(initialPong(1)), still, 5, 0);
  assert.ok(big.acc < FIELD.dt + 1e-9, 'lange Pausen werden begrenzt');
});
