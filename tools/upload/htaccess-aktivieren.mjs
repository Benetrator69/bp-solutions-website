// Aktiviert beim Zusammenstellen die Weiterleitungen alter Adressen in der
// kopierten .htaccess. site/.htaccess im Repo bleibt unverändert (dort nur der auskommentierte Vorschlag).
// Aufruf: node htaccess-aktivieren.mjs <.htaccess>   (bricht ab, wenn der Vorschlagsblock fehlt oder schon aktiv ist)
import {readFileSync, writeFileSync} from 'node:fs';

const START = /^# VORSCHLAG \(nicht aktiv, erst nach der Schlussbesprechung zur Startadresse einschalten\)/;
const ENDE = /^# <\/IfModule>\s*$/;

// mod_alias läuft vor mod_rewrite; Zeilen ohne Schleifenrisiko.
const ALIAS = `# ── Weiterleitungen alter Adressen (301), beim Zusammenstellen aktiviert ──
<IfModule mod_alias.c>
  RedirectMatch 301 ^/apps(\\.html)?$         /projekte/
  RedirectMatch 301 ^/leistungen(\\.html)?$   /arbeitsweise/
  RedirectMatch 301 ^/lebenslauf(\\.html)?$   /lebenslauf/
  RedirectMatch 301 ^/impressum(\\.html)?$    /impressum/
  RedirectMatch 301 ^/datenschutz(\\.html)?$  /datenschutz/
  RedirectMatch 301 ^/coming-soon(\\.html)?$  /
  RedirectMatch 301 ^/start\\.html$           /
</IfModule>`;

// /index.html → /: nur bei echter Anfrage (THE_REQUEST). Mit RedirectMatch gäbe es eine Schleife oder 403, weil DirectoryIndex
// intern wieder auf /index.html geht. Muss VOR „RewriteRule ^ - [L]“ (vorhandene Dateien) stehen, sonst wird sie nie erreicht.
const REWRITE = [
  '',
  '  # /index.html → / (nur echte Anfragen, nicht das intern aufgelöste DirectoryIndex); beim Zusammenstellen aktiviert',
  '  RewriteCond %{THE_REQUEST} ^[A-Z]+\\s/index\\.html[\\s?]',
  '  RewriteRule ^index\\.html$ / [R=301,L]',
];

const pfad = process.argv[2];
if (!pfad) { console.error('Aufruf: node htaccess-aktivieren.mjs <.htaccess>'); process.exit(2); }
const zeilen = readFileSync(pfad, 'utf8').split('\n');

const von = zeilen.findIndex(z => START.test(z));
if (von < 0) { console.error('FEHLER: Vorschlagsblock für die Weiterleitungen nicht gefunden (schon aktiv oder .htaccess geändert).'); process.exit(1); }
const bis = zeilen.findIndex((z, i) => i > von && ENDE.test(z));
if (bis < 0) { console.error('FEHLER: Ende des Vorschlagsblocks nicht gefunden.'); process.exit(1); }
zeilen.splice(von, bis - von + 1, ...ALIAS.split('\n'));

const engine = zeilen.findIndex(z => /^\s*RewriteEngine On\s*$/.test(z));
const dateien = zeilen.findIndex(z => z.trim() === 'RewriteRule ^ - [L]');
if (engine < 0 || dateien < 0 || engine > dateien) { console.error('FEHLER: Rewrite-Block der .htaccess nicht wie erwartet.'); process.exit(1); }
zeilen.splice(engine + 1, 0, ...REWRITE);

writeFileSync(pfad, zeilen.join('\n'));
console.log('Weiterleitungen aktiviert: 7 RedirectMatch + /index.html (THE_REQUEST)');
