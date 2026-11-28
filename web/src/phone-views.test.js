import test from 'node:test';
import assert from 'node:assert/strict';
import {PHONE_SPOTS, phoneViews, stepSpot, spotForDesktopView, SPOT_ASPECT_MIN, HALF_FOV_H, HALF_FOV_V} from './phone-views.js';
import {lookFromTarget} from './look.js';
import {REGISTRY} from './interactives.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

test('Standpunkte: acht, eindeutige Kennungen und kurze Namen', () => {
  assert.equal(PHONE_SPOTS.length, 8);
  assert.equal(new Set(PHONE_SPOTS.map(s => s.id)).size, 8);
  for (const s of PHONE_SPOTS) { assert.ok(s.label.length >= 3 && s.label.length <= 20, s.label); assert.ok(s.id === 'room' ? s.yawRange === Infinity : s.yawRange > 0 && s.yawRange <= 1.2, s.id); }
  assert.deepEqual(PHONE_SPOTS.map(s => s.id), ['room', 'desk', 'notes', 'shelf', 'wall', 'lake', 'alps', 'reading']);
});

test('Gehgrenzen: jeder Standpunkt liegt im Raum (Augenhöhe 1,0 bis 1,9 m, innerhalb der Wände)', () => {
  for (const s of PHONE_SPOTS) {
    const [x, y, z] = s.position;
    assert.ok(Math.abs(x) <= 1.9 && z >= -2.3 && z <= 2.2 && y >= 1.0 && y <= 1.9, `${s.id} ${s.position}`);
    const d = Math.hypot(s.target[0] - x, s.target[2] - z);
    assert.ok(d >= 0.25, `${s.id}: Ziel zu nah`);
  }
});

test('Vollständigkeit: jedes Ding ist von einem Standpunkt aus im schmalen Hochformat gut zu sehen', () => {
  const seen = new Set();
  for (const s of PHONE_SPOTS) {
    assert.ok(s.things.length >= 1, `${s.id} zeigt kein Ding`);
    const base = lookFromTarget(s.position, s.target);
    for (const t of s.things) {
      assert.ok(REGISTRY.some(e => e.id === t.id), `unbekanntes Ding ${t.id}`);
      const look = lookFromTarget(s.position, t.at);
      const dyaw = Math.abs(wrap(look.yaw - base.yaw)), dpitch = Math.abs(look.pitch - base.pitch);
      assert.ok(dyaw <= HALF_FOV_H * 0.85, `${s.id}/${t.id}: seitlich ${dyaw.toFixed(2)} > ${(HALF_FOV_H * 0.85).toFixed(2)}`);
      assert.ok(dpitch <= HALF_FOV_V * 0.8, `${s.id}/${t.id}: hoch/tief ${dpitch.toFixed(2)}`);
      seen.add(t.id);
    }
  }
  for (const id of ['chat', 'projects', 'apps', 'contact', 'cv', 'reading_list']) assert.ok(seen.has(id), `${id} fehlt`);
});

test('Sichtfeld: Annahme für das schmalste übliche Hochformat (9:19,5), vertikal 78 Grad', () => {
  assert.ok(SPOT_ASPECT_MIN > 0.4 && SPOT_ASPECT_MIN < 0.5);
  assert.ok(Math.abs(HALF_FOV_V - 39 * Math.PI / 180) < 1e-9);
  assert.ok(HALF_FOV_H > 0.3 && HALF_FOV_H < 0.4);
});

test('Ansichten fürs Navigationsmodul: gleiche Form wie die Desktop-Standpunkte', () => {
  const v = phoneViews();
  assert.deepEqual(Object.keys(v), PHONE_SPOTS.map(s => s.id));
  for (const view of Object.values(v)) { assert.equal(view.position.length, 3); assert.equal(view.target.length, 3); assert.ok(view.yawRange > 0); }
});

test('Wechsel: reihum in beide Richtungen, am Ende zurück zum Anfang', () => {
  assert.equal(stepSpot(0, 1), 1);
  assert.equal(stepSpot(7, 1), 0);
  assert.equal(stepSpot(0, -1), 7);
  assert.equal(stepSpot(3, -1), 2);
});

test('Wechsel von Desktop- zu Handy-Ansicht beim Drehen des Geräts: nächstliegender Platz, sonst Raum', () => {
  assert.equal(spotForDesktopView('lake'), 'lake');
  assert.equal(spotForDesktopView('desk'), 'desk');
  assert.equal(spotForDesktopView('reading'), 'reading');
  assert.equal(spotForDesktopView('wall'), 'wall');
  assert.equal(spotForDesktopView('irgendwas'), 'room');
});
