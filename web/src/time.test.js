import test from 'node:test';
import assert from 'node:assert/strict';
import { roomTime } from './time.js';
const at = (h,m=0,s=0) => new Date(2026,10,14,h,m,s);
test('clock uses local time with padded hours, minutes and seconds', () => {
  assert.equal(roomTime(at(7,4,9)).clock, '07:04:09');
  assert.equal(roomTime(at(0)).clock, '00:00:00');
  assert.equal(roomTime(at(23,59,59)).clock, '23:59:59');
});
test('day is bright, night has lamps, evening is golden', () => {
  assert.ok(roomTime(at(12)).daylight > .99);
  assert.equal(roomTime(at(2)).daylight, 0);
  assert.ok(roomTime(at(2)).lamps > .99);
  assert.ok(roomTime(at(18)).warmth > roomTime(at(12)).warmth);
});
test('all transitions including midnight are continuous', () => {
  for (let minute=0;minute<1440;minute++) {
    const a=roomTime(at(0,minute));
    const b=roomTime(at(0,minute+1));
    for (const key of ['daylight','lamps','warmth']) {
      assert.ok(a[key]>=0 && a[key]<=1);
      assert.ok(Math.abs(a[key]-b[key]) < .025, `${minute}: ${key}`);
    }
  }
});
