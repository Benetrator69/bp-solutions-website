// node --test site/lokal/tests  ·  .htaccess-Härtung (Übergabe 01.12.2026): nur HTTPS mit HSTS, weitere Datei- und Ordnersperren.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const zeilen = readFileSync(new URL('../../.htaccess', import.meta.url), 'utf8').split('\n').map(z => z.trim());

test('HTTP → HTTPS per 301, direkt nach RewriteEngine On und vor allen anderen Regeln', () => {
  const engine = zeilen.indexOf('RewriteEngine On');
  const regel = zeilen.indexOf('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]');
  const raum = zeilen.indexOf('RewriteRule ^$ raum.php [L]');
  assert.ok(engine > 0 && regel > engine && regel < raum, `${engine} ${regel} ${raum}`);
  assert.deepEqual(zeilen.slice(regel - 2, regel), ['RewriteCond %{HTTPS} off', 'RewriteCond %{HTTP:X-Forwarded-Proto} !https']);
});

test('HSTS nur über HTTPS', () => {
  assert.ok(zeilen.includes(`Header always set Strict-Transport-Security "max-age=31536000" "expr=%{HTTPS} == 'on'"`));
});

test('Sperren: .md, .rtf, .DS_Store sowie /database, /docs, /.claude', () => {
  const files = zeilen.find(z => z.startsWith('<FilesMatch "(?i)^\\.env'));
  assert.ok(files, 'FilesMatch ohne Groß-/Kleinschreibung ((?i), sonst kommt Up.MD durch)');
  for (const teil of ['|\\.md$', '|\\.rtf$', '|^\\.DS_Store$']) assert.ok(files.includes(teil), teil);
  assert.ok(zeilen.includes('RedirectMatch 404 ^/(database|docs|\\.claude)(/.*)?$'));
});
