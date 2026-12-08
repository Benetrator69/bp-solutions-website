// node --test tools/upload/tests  ·  Sperrprüfung, Weiterleitungen und Aufrufprüfung des Upload-Skripts.
// Der volle Lauf (vite build, ca. 1 Minute) ist nicht Teil dieser Tests: UPLOAD_E2E=1 schaltet ihn zu (siehe unten).
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, truncateSync, existsSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const HIER = dirname(fileURLToPath(import.meta.url));
const TOOLS = join(HIER, '..');
const REPO = join(TOOLS, '..', '..');
const SPERRE = join(TOOLS, 'sperrpruefung.sh');
const ZUSAMMEN = join(TOOLS, 'zusammenstellen.sh');
const HTACCESS = join(TOOLS, 'htaccess-aktivieren.mjs');

const frischerOrdner = () => mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'upload-test-'));
const datei = (root, rel, inhalt = 'x') => { mkdirSync(dirname(join(root, rel)), {recursive: true}); writeFileSync(join(root, rel), inhalt); };
const sperre = root => spawnSync('bash', [SPERRE, root], {encoding: 'utf8'});

// ---------- Sperrprüfung ----------
test('Sperrprüfung: sauberer Ordner besteht', () => {
  const root = frischerOrdner();
  datei(root, 'index.html', '<html></html>');
  datei(root, 'assets/app.js', 'console.log(1)');
  datei(root, 'api/public/tips/lib.php', "<?php $k = $app['tips_api_key'] ?? ''; // kein Wert");
  datei(root, '.env.example.x', 'tips_api_key => ');   // anderer Name, leerer Wert
  mkdirSync(join(root, 'storage'));                      // leer ist erlaubt
  const r = sperre(root);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  rmSync(root, {recursive: true, force: true});
});

const VERBOTEN = [
  ['.env.php', root => datei(root, '.env.php', '<?php return [];')],
  ['.env.php (tief)', root => datei(root, 'api/.env.php', '<?php return [];')],
  ['.env.example.php', root => datei(root, '.env.example.php', '<?php return [];')],
  ['.rtf', root => datei(root, 'notizen.rtf', '{\\rtf1}')],
  ['setup.php', root => datei(root, 'setup.php', '<?php')],
  ['.sql', root => datei(root, 'database/seed.sql', 'select 1')],
  ['.md', root => datei(root, 'LOKAL.md', '# x')],
  ['lokal/', root => datei(root, 'lokal/route.php', '<?php')],
  ['node_modules/', root => datei(root, 'node_modules/a/index.js', '1')],
  ['storage/ mit Inhalt', root => datei(root, 'storage/tips-cache/tips.json', '{}')],
  ['uploads/ mit Inhalt', root => datei(root, 'uploads/foto.jpg', 'x')],
  ['Datei über 15 MB', root => { datei(root, 'gross.glb', ''); truncateSync(join(root, 'gross.glb'), 16 * 1024 * 1024); }],
  ['tips_api_key mit Wert (PHP)', root => datei(root, 'cfg.php', "<?php return ['tips_api_key' => 'geheim-123'];")],
  ['tips_api_key mit Wert (doppelte Anführungszeichen)', root => datei(root, 'cfg.txt', 'tips_api_key => "geheim-123"')],
  ['sk-ant-', root => datei(root, 'assets/x.js', 'const k="sk-ant-api03-abcdef";')],
  ['PRIVATE KEY', root => datei(root, 'key.txt', '-----BEGIN PRIVATE KEY-----\nabc')],
  ['RSA PRIVATE KEY', root => datei(root, 'key2.txt', '-----BEGIN RSA PRIVATE KEY-----\nabc')],
  ['index.html und index.php im selben Ordner', root => { datei(root, 'start/index.html', '<html>'); datei(root, 'start/index.php', '<?php'); }],
];
for (const [name, anlegen] of VERBOTEN) {
  test(`Sperrprüfung schlägt an: ${name}`, () => {
    const root = frischerOrdner();
    datei(root, 'index.html', 'ok');
    anlegen(root);
    const r = sperre(root);
    assert.notEqual(r.status, 0, 'sollte abbrechen');
    assert.match(r.stderr, /GESPERRT/);
    rmSync(root, {recursive: true, force: true});
  });
}

test('Sperrprüfung: index.html im Hauptordner und index.php in Unterordnern ist erlaubt', () => {
  const root = frischerOrdner();
  datei(root, 'index.html', '<html>');
  datei(root, 'start/index.php', '<?php');
  datei(root, 'blog/index.php', '<?php');
  const r = sperre(root);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  rmSync(root, {recursive: true, force: true});
});

test('Sperrprüfung nennt keinen Geheimniswert', () => {
  const root = frischerOrdner();
  datei(root, 'cfg.php', "<?php return ['tips_api_key' => 'NIE-AUSGEBEN-4711'];");
  const r = sperre(root);
  assert.notEqual(r.status, 0);
  assert.ok(!(r.stdout + r.stderr).includes('NIE-AUSGEBEN-4711'));
  rmSync(root, {recursive: true, force: true});
});

// ---------- Weiterleitungen in der .htaccess ----------
const htaccessAktiv = () => {
  const root = frischerOrdner();
  const ziel = join(root, '.htaccess');
  writeFileSync(ziel, readFileSync(join(REPO, 'site', '.htaccess'), 'utf8'));
  const r = spawnSync('node', [HTACCESS, ziel], {encoding: 'utf8'});
  return {r, text: readFileSync(ziel, 'utf8'), root, ziel};
};
const aktiveZeilen = text => text.split('\n').filter(z => !/^\s*#/.test(z));
// mod_alias: RedirectMatch 301 <regex> <ziel>; Apache-Regex gegen den URL-Pfad
const redirectRegeln = text => aktiveZeilen(text).map(z => z.match(/^\s*RedirectMatch\s+301\s+(\S+)\s+(\S+)\s*$/)).filter(Boolean).map(m => ({re: new RegExp(m[1]), ziel: m[2]}));
const redirectFuer = (regeln, pfad) => regeln.find(x => x.re.test(pfad))?.ziel ?? null;

test('.htaccess: Weiterleitungen aus Abschnitt 2 sind aktiv und treffen die richtigen Ziele', () => {
  const {r, text, root} = htaccessAktiv();
  assert.equal(r.status, 0, r.stderr);
  const regeln = redirectRegeln(text);
  const erwartet = {
    '/apps.html': '/projekte/', '/apps': '/projekte/',
    '/leistungen.html': '/arbeitsweise/', '/lebenslauf.html': '/lebenslauf/', '/impressum.html': '/impressum/',
    '/datenschutz.html': '/datenschutz/', '/coming-soon.html': '/', '/coming-soon': '/', '/start.html': '/',
  };
  for (const [alt, neu] of Object.entries(erwartet)) assert.equal(redirectFuer(regeln, alt), neu, alt);
  // Neue Adressen und Dateien dürfen nicht umgeleitet werden (sonst Schleife oder kaputte Links)
  for (const ok of ['/', '/start/', '/projekte/', '/projekte/marie/', '/lebenslauf/', '/lebenslauf.pdf', '/impressum/', '/datenschutz/',
    '/arbeitsweise/', '/kontakt/', '/blog/', '/demos/marie/', '/assets/schlicht.css', '/api/public/tips/', '/admin/', '/index.php']) {
    assert.equal(redirectFuer(regeln, ok), null, `${ok} darf nicht umgeleitet werden`);
  }
  rmSync(root, {recursive: true, force: true});
});

test('.htaccess: /index.html → / nur bei echter Anfrage und vor der Regel „vorhandene Dateien“', () => {
  const {text, root} = htaccessAktiv();
  const zeilen = aktiveZeilen(text).map(z => z.trim());
  const cond = zeilen.find(z => z.startsWith('RewriteCond %{THE_REQUEST}'));
  assert.ok(cond, 'RewriteCond mit THE_REQUEST fehlt (sonst Schleife über DirectoryIndex)');
  const re = new RegExp(cond.replace('RewriteCond %{THE_REQUEST} ', ''));
  assert.ok(re.test('GET /index.html HTTP/1.1'));
  assert.ok(re.test('GET /index.html?x=1 HTTP/1.1'));
  assert.ok(!re.test('GET / HTTP/1.1'), 'intern aufgelöstes DirectoryIndex darf nicht umleiten');
  const regel = zeilen.find(z => /^RewriteRule \^index\\\.html\$ \/ \[R=301,L\]$/.test(z));
  assert.ok(regel, 'RewriteRule für index.html fehlt');
  const posRegel = zeilen.indexOf(regel);
  const posDateien = zeilen.indexOf('RewriteRule ^ - [L]');
  assert.ok(posDateien > posRegel, 'muss vor „RewriteRule ^ - [L]“ stehen, sonst wird sie nie erreicht');
  rmSync(root, {recursive: true, force: true});
});

test('.htaccess: CSP-Vorschlag bleibt ausgeschaltet, ErrorDocument und Sperren bleiben', () => {
  const {text, root} = htaccessAktiv();
  const aktiv = aktiveZeilen(text).join('\n');
  assert.ok(!aktiv.includes('Content-Security-Policy'));
  assert.ok(aktiv.includes('ErrorDocument 404 /404.php'), 'Fehlerseite ist die PHP-Vorlage (Texte aus dem CMS)');
  assert.ok(!aktiv.includes('/404.html'));
  assert.ok(aktiv.includes('RedirectMatch 404 ^/storage'));
  assert.ok(aktiv.includes('RedirectMatch 404 ^/app(/.*)?$'), '/app/ (PHP-Quelltext) muss von außen gesperrt sein');
  assert.ok(!text.includes('VORSCHLAG (nicht aktiv, erst nach der Schlussbesprechung'));
  rmSync(root, {recursive: true, force: true});
});

test('.htaccess: bricht ab, wenn der Vorschlagsblock fehlt oder schon aktiv ist', () => {
  const {ziel, root} = htaccessAktiv();
  const nochmal = spawnSync('node', [HTACCESS, ziel], {encoding: 'utf8'});
  assert.notEqual(nochmal.status, 0);
  rmSync(root, {recursive: true, force: true});
});

// ---------- Aufruf des Skripts ----------
const lauf = (args, env = {}) => spawnSync('bash', [ZUSAMMEN, ...args], {encoding: 'utf8', env: {...process.env, ...env}});

test('Skript: ohne Zielordner Abbruch mit Aufrufhinweis', () => {
  const r = lauf([]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Aufruf/);
});

test('Skript: Zielordner im Repo wird abgelehnt', () => {
  const r = lauf([join(REPO, 'upload-im-repo')]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /außerhalb/);
  assert.ok(!existsSync(join(REPO, 'upload-im-repo')));
});

test('Skript: nicht leerer Zielordner wird abgelehnt und bleibt unverändert', () => {
  const root = frischerOrdner();
  datei(root, 'vorhanden.txt', 'bleibt');
  const r = lauf([root]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /leer/);
  assert.deepEqual(readdirSync(root), ['vorhanden.txt']);
  rmSync(root, {recursive: true, force: true});
});

test('Skript: fehlende Demos brechen laut ab, bevor gebaut wird', () => {
  const root = frischerOrdner();
  const leer = frischerOrdner();
  const r = lauf([join(root, 'ziel')], {UPLOAD_WEB_PUBLIC: leer, UPLOAD_WEB_DIST: leer});
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Demo fehlt/);
  assert.match(r.stderr, /web\/public\/demos/);
  assert.ok(!r.stdout.includes('vite'), 'es darf noch nicht gebaut worden sein');
  rmSync(root, {recursive: true, force: true});
  rmSync(leer, {recursive: true, force: true});
});

// ---------- Voller Lauf (optional, ca. 1 Minute) ----------
test('Skript: voller Lauf liefert einen Ordner, der die Sperrprüfung besteht', {skip: process.env.UPLOAD_E2E !== '1'}, () => {
  const root = frischerOrdner();
  const ziel = join(root, 'upload');
  const r = lauf([ziel]);
  assert.equal(r.status, 0, r.stderr + r.stdout.slice(-2000));
  assert.ok(existsSync(join(ziel, 'index.html')) && existsSync(join(ziel, 'start', 'index.html')) && existsSync(join(ziel, '.htaccess')));
  assert.ok(existsSync(join(root, 'upload-liste.txt')));
  assert.ok(!existsSync(join(ziel, '.env.php')) && !existsSync(join(ziel, 'lokal')) && !existsSync(join(ziel, 'start.html')));
  assert.equal(sperre(ziel).status, 0);
  rmSync(root, {recursive: true, force: true});
});

// ---------- Sperrregel für geheime Dateien (FilesMatch in site/.htaccess) ----------
test('.htaccess: FilesMatch sperrt .env.php, php.ini, SQL und Fehlerprotokolle, aber keine normalen Seiten', () => {
  const text = readFileSync(join(REPO, 'site', '.htaccess'), 'utf8');
  const m = text.match(/^<FilesMatch "([^"]+)">\s*\n\s*Require all denied/m);
  assert.ok(m, 'FilesMatch-Block mit „Require all denied“ fehlt');
  const re = new RegExp(m[1].replace(/^\(\?i\)/, ''), 'i');   // Apache kennt (?i), JavaScript nur das Flag
  for (const name of ['.env.php', '.env.example.php', 'php.ini', 'seed.sql', 'dump.sql.gz', 'x.bak', 'errorlog.txt']) {
    assert.ok(re.test(name), `${name} muss gesperrt sein`);
  }
  for (const name of ['index.php', 'index.html', 'schlicht.css', 'lebenslauf.pdf', 'sitemap.xml', 'my-php.ini.html']) {
    assert.ok(!re.test(name), `${name} darf nicht gesperrt sein`);
  }
});
