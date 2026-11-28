// node --test site/lokal/tests
import test from 'node:test';
import assert from 'node:assert/strict';
import {esc} from '../../assets/schlicht-daten.js';

test('esc maskiert HTML-Sonderzeichen und verträgt fehlende Werte', () => {
  assert.equal(esc(`<a href="x">Tom's & Co</a>`), '&lt;a href=&quot;x&quot;&gt;Tom&#39;s &amp; Co&lt;/a&gt;');
  assert.equal(esc(undefined), '');
  assert.equal(esc(2026), '2026');
});
