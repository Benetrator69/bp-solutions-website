// node --test site/lokal/tests  ·  Besucherstatistik Variante A (nur am Server): kein Statistik-Skript im Browser, kein öffentlicher Meldeendpunkt,
// „/“ und das Lebenslauf-PDF laufen über PHP (RewriteRules vor der Regel „vorhandene Dateien“).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';

const wurzel = new URL('../../../', import.meta.url);
const js = ordner => readdirSync(new URL(ordner, wurzel), {recursive: true})
  .filter(f => f.endsWith('.js') && !f.endsWith('.test.js'))
  .map(f => [ordner + f, readFileSync(new URL(ordner + f, wurzel), 'utf8')]);

test('kein Statistik-Skript und kein Meldeendpunkt mehr', () => {
  for (const f of ['web/src/statistik.js', 'site/assets/geteilt/statistik.js', 'site/api/public/statistik']) {
    assert.equal(existsSync(new URL(f, wurzel)), false, f);
  }
});

test('Raum und schlichte Version senden nichts an eine Statistik (kein sendBeacon, kein Verweis)', () => {
  for (const [f, text] of [...js('web/src/'), ...js('site/assets/')]) {
    assert.ok(!/statistik|sendBeacon/i.test(text), f);
  }
});

test('.htaccess: „/“ → raum.php und /lebenslauf.pdf → lebenslauf-pdf.php, vor „vorhandene Dateien“', () => {
  const zeilen = readFileSync(new URL('site/.htaccess', wurzel), 'utf8').split('\n').map(z => z.trim());
  const raum = zeilen.indexOf('RewriteRule ^$ raum.php [L]');
  const pdf = zeilen.indexOf('RewriteRule ^lebenslauf\\.pdf$ lebenslauf-pdf.php [L]');
  const dateien = zeilen.indexOf('RewriteRule ^ - [L]');
  assert.ok(raum > 0 && pdf > 0, 'RewriteRules fehlen');
  assert.ok(raum < dateien && pdf < dateien, 'müssen vor „RewriteRule ^ - [L]“ stehen, sonst liefert Apache die Dateien direkt');
  assert.ok(zeilen.indexOf('RewriteEngine On') < raum);
});
