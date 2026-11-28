import test from 'node:test';
import assert from 'node:assert/strict';
import {ausblickMode, sunPath, ausblickState, advanceTime} from './ausblick.js';
import {roomTime} from './time.js';

const at = hour => { const d = new Date(2026, 10, 18, 0, 0, 0); d.setHours(hour); return roomTime(d); };

test('Ausblick: Standard Achensee, ?ausblick=alt bringt die alte Landschaft zurück', () => {
  assert.equal(ausblickMode(''), 'achensee');
  assert.equal(ausblickMode('?flaechen=3&ausblick=achensee'), 'achensee');
  assert.equal(ausblickMode('?view=desk'), 'achensee');
  assert.equal(ausblickMode('?ausblick=alt'), null);
  assert.equal(ausblickMode('?ausblick=irgendwas'), 'achensee');
});

test('Sonne geht rechts über den Alpen auf und links über dem See unter', () => {
  // Fenster: Alpenblick sieht az 0,85–1,5, Hauptgipfel bei az 1,28; Seeblick sieht az −1,5 bis −0,85
  const morning = sunPath(6.5), noon = sunPath(13), evening = sunPath(19);
  assert.ok(morning.az > 1.3 && morning.az < 1.7, `Morgen az ${morning.az}`);
  assert.ok(evening.az < -0.8 && evening.az > -1.3, `Abend az ${evening.az}`);
  assert.ok(noon.az > 1.28, `mittags rechts vom Hauptgipfel, az ${noon.az}`);
  assert.ok(noon.h > morning.h && noon.h > evening.h, 'mittags am höchsten');
  assert.ok(morning.h > -0.05 && morning.h < 0.3, 'morgens flach über dem Horizont');
});

test('Sonnenbahn ist stetig und bleibt nachts unter dem Horizont', () => {
  for (let x = 0; x < 24; x += 0.25) {
    const a = sunPath(x), b = sunPath(x + 0.25);
    assert.ok(Math.abs(a.az - b.az) < 0.15, `Sprung bei ${x}`);   // höchstens etwa 0,6 rad je Stunde
  }
  assert.ok(sunPath(2).h < 0);
  assert.ok(sunPath(23).h < 0);
});

test('Wärme wird je nach Tageshälfte Morgen- oder Abendlicht', () => {
  const m = ausblickState(at(7)), e = ausblickState(at(18.5)), d = ausblickState(at(13)), n = ausblickState(at(2));
  assert.ok(m.dawn > 0.8 && m.dusk === 0, `Morgen ${JSON.stringify(m)}`);
  assert.ok(e.dusk > 0.6 && e.dawn === 0, `Abend ${JSON.stringify(e)}`);
  assert.ok(d.dawn < 0.05 && d.dusk < 0.05, 'mittags kein Farbstich');
  assert.ok(n.dawn < 0.05 && n.dusk < 0.05, 'nachts kein Farbstich');
  assert.equal(m.sunAz, sunPath(at(7).hour).az);
});

test('Bewegungszeit läuft normal weiter und steht bei reduzierter Bewegung', () => {
  assert.equal(advanceTime(10, 0.5, false), 10.5);
  assert.equal(advanceTime(10, 0.5, true), 10);
  assert.equal(advanceTime(10, 5, false), 10.5, 'lange Pausen (Tab im Hintergrund) erzeugen keinen Sprung');
  assert.equal(advanceTime(10, -1, false), 10);
});
