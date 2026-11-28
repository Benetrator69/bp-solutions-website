// Gemeinsame Quellen mit dem Raum (eine Pflegestelle): Die Dateien werden aus web/src bzw. server/ unverändert
// nach site/ übernommen, weil die schlichte Version ohne Bauschritt ausgeliefert wird. Bearbeitet wird nur das Original;
// danach `node site/lokal/geteilt.mjs`. Der Test lokal/tests/geteilt.test.mjs schlägt an, wenn eine Kopie abweicht.
import {copyFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const WURZEL = fileURLToPath(new URL('../../', import.meta.url));   // Worktree
export const pfad = rel => join(WURZEL, rel);

export const GETEILT = [
  ['web/src/contact-logic.js', 'site/assets/geteilt/contact-logic.js'],
  ['web/src/contact-client.js', 'site/assets/geteilt/contact-client.js'],
  ['web/src/chat-logic.js', 'site/assets/geteilt/chat-logic.js'],        // nur für sameOrigin() in contact-client.js
  ['web/src/chat-answers.js', 'site/assets/geteilt/chat-answers.js'],    // Abhängigkeit von chat-logic.js
  ['web/src/download-frage.js', 'site/assets/geteilt/download-frage.js'],  // Rückfrage vor jedem Download
  ['web/src/seitenwechsel.js', 'site/assets/geteilt/seitenwechsel.js'],    // Übergang zwischen Raum und schlichter Version
  ['server/contact/index.php', 'site/api/public/contact/index.php'],
  ['server/tips/index.php', 'site/api/public/tips/index.php'],          // Tipps-Vermittler (nur index.php + lib.php, keine Tests)
  ['server/tips/lib.php', 'site/api/public/tips/lib.php'],
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [quelle, ziel] of GETEILT) {
    mkdirSync(dirname(pfad(ziel)), {recursive: true});
    copyFileSync(pfad(quelle), pfad(ziel));
    console.log(`${quelle} → ${ziel}`);
  }
}
