import test from 'node:test';
import assert from 'node:assert/strict';
import {TOUR, TOUR_SLOTS, tourSchedule} from './tour-logic.js';

test('D: Reihenfolge Monitore, Lebenslauf, Notizbuch, Handy, Tür; Eggs nie', () => {
  assert.deepEqual(TOUR_SLOTS, [['chat', 'projects'], ['cv'], ['contact'], ['apps'], ['simple']]);
  const s = tourSchedule({visible: () => true, reduced: false});
  assert.deepEqual(s.map(x => x.ids), TOUR_SLOTS);
  assert.deepEqual(s.map(x => x.start), [0, 600, 1200, 1800, 2400]);
  assert.ok(s.at(-1).end <= TOUR.maxMs);
});
test('D: nicht sichtbare Dinge werden übersprungen, ohne Lücke', () => {
  const s = tourSchedule({visible: id => id !== 'simple' && id !== 'projects', reduced: false});
  assert.deepEqual(s.map(x => x.ids), [['chat'], ['cv'], ['contact'], ['apps']]);
  assert.deepEqual(s.map(x => x.start), [0, 600, 1200, 1800]);
});
test('D: reduzierte Bewegung: alle gleichzeitig 3 s', () => {
  const s = tourSchedule({visible: () => true, reduced: true});
  assert.equal(s.length, 1);
  assert.deepEqual(s[0], {ids: ['chat', 'projects', 'cv', 'contact', 'apps', 'simple'], start: 0, end: 3000});
});
test('D: nichts sichtbar, nichts geplant', () => assert.deepEqual(tourSchedule({visible: () => false, reduced: false}), []));
