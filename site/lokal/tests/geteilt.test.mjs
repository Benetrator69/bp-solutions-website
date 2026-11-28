// node --test site/lokal/tests  ·  gemeinsame Dateien mit dem Raum dürfen nicht auseinanderlaufen
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GETEILT, pfad} from '../geteilt.mjs';

test('Liste der geteilten Dateien', () => {
  assert.deepEqual(GETEILT.map(([q]) => q), [
    'web/src/contact-logic.js', 'web/src/contact-client.js', 'web/src/chat-logic.js', 'web/src/chat-answers.js', 'web/src/download-frage.js', 'web/src/seitenwechsel.js',
    'server/contact/index.php', 'server/tips/index.php', 'server/tips/lib.php',
  ]);
});

for (const [quelle, ziel] of GETEILT) {
  test(`${ziel} ist identisch mit ${quelle}`, () => {
    assert.equal(readFileSync(pfad(ziel), 'utf8'), readFileSync(pfad(quelle), 'utf8'), 'node site/lokal/geteilt.mjs ausführen');
  });
}
