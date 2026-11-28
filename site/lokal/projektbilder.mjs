// Screenshots je App als WebP für die Projektseiten (Paket B).
// Quellen: lokale Demo-Builds aus web/public (eigener statischer Server, Standard http://127.0.0.1:8091) und
// die FitWake-Simulatorbilder aus docs/fitwake-screens/ (nicht im Repository enthalten). Braucht Chrome headless (cdp.mjs) und cwebp.
//   php -S 127.0.0.1:8091 -t web/public &   node site/lokal/projektbilder.mjs
import {writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {verbinde, lade, bildDaten} from './cdp.mjs';

const DEMOS = process.env.DEMOS || 'http://127.0.0.1:8091';
const WURZEL = fileURLToPath(new URL('../../', import.meta.url));
const ZIEL = join(WURZEL, 'site/assets/bilder/projekte');
mkdirSync(ZIEL, {recursive: true});

function webp(png, name, breite) {
  execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', String(breite), '0', '-metadata', 'none', png, '-o', join(ZIEL, name)]);
  console.log('geschrieben:', name);
}

const AUFNAHMEN = [
  ['marie', '/demos/marie/'], ['stundenaufzeichnung', '/demos/stundenaufzeichnung/'], ['lernapp', '/demos/lernapp/'],
];
for (const [slug, pfad] of AUFNAHMEN) {
  for (const [art, groesse, breite] of [['handy', {w: 390, h: 844, mobil: true, dpr: 2}, 600], ['breit', {w: 1280, h: 800, dpr: 1}, 1280]]) {
    const s = await verbinde();
    for (const d of ['Page', 'Runtime']) await s.senden(`${d}.enable`);
    await lade(s, DEMOS + pfad, groesse, 2500);
    const png = join(tmpdir(), `bild-${slug}-${art}.png`);
    writeFileSync(png, await bildDaten(s, {format: 'png', ganzeSeite: false}));
    webp(png, `${slug}-${art}.webp`, breite);
    await s.schliessen();
  }
}
for (const datei of ['01-dashboard', '02-bewegung', '04-wecker']) {
  webp(join(WURZEL, 'docs/fitwake-screens', `${datei}.png`), `fitwake-${datei.slice(3)}.webp`, 600);
}
