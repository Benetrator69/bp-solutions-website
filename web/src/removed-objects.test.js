import test from 'node:test';
import assert from 'node:assert/strict';
import {isRemovedObject} from './removed-objects.js';

test('die vier Haftnotizen vor den Bildschirmen sind entfernt, anderes bleibt', () => {
  for (const name of ['sticky_note', 'sticky_note001', 'sticky_note.002', 'sticky_note003']) assert.equal(isRemovedObject(name), true, name);
  for (const name of ['notebook_line', 'bw_art_notes', 'interactive_notebook_page', 'keycap', '']) assert.equal(isRemovedObject(name), false, name);
});
