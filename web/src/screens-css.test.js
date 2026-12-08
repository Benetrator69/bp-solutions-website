import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// W9 Fehler 1/2: Die Nahansichten liegen als Geschwister in .screen-frame und werden mit dem Attribut hidden umgeschaltet.
// Eine Klasse mit eigenem display (z. B. .phone{display:flex}) schlägt das hidden des Browsers; dann lag das Handy über
// Notizbuch und Leseliste, sobald es einmal geöffnet war. Diese Regel muss es deshalb ausdrücklich geben.
const css = ['screens.css', 'paper.css'].map(f => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({selectors: m[1].split(',').map(s => s.replace(/\s+/g, '')), body: m[2].replace(/\s+/g, '')}));

test('verborgene Inhalte der Nahansicht bleiben verborgen, auch mit eigenem display', () => {
  const rule = rules.find(r => r.selectors.includes('.screen-frame>[hidden]'));
  assert.ok(rule, 'Regel .screen-frame>[hidden] fehlt');
  assert.match(rule.body, /display:none!important/);
});


// ---------- Befund 2026-11-24 (A, B, G) ----------
import {availableBox} from './screen-layout.js';
const styleCss = readFileSync(new URL('./style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const all = (src, sel) => [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].split(',').map(s => s.replace(/\s+/g, ' ').trim()).includes(sel)).map(m => m[2].replace(/\s+/g, ''));
const prop = (bodies, name) => { let v = null; for (const b of bodies) for (const d of b.split(';')) { const [k, ...r] = d.split(':'); if (k === name) v = r.join(':'); } return v; };

test('A: in der Nahansicht liegen Impressum/Datenschutz oben links über dem Dialog, nicht unter „Zurück zum Raum“', () => {
  const b = all(styleCss, 'body.monitor-focused nav.legal');
  assert.ok(b.length, 'Regel body.monitor-focused nav.legal fehlt');
  assert.equal(prop(b, 'bottom'), 'auto');
  assert.equal(prop(b, 'right'), 'auto');
  assert.match(prop(b, 'left') ?? '', /var\(--edge\)|max\(/);
  assert.ok(+prop(b, 'z-index') > 4, 'über #screen-dialog (z-index 4), damit klickbar');
  const phone = all(styleCss, 'body.phone-layout.monitor-focused nav.legal');
  assert.ok(phone.length && prop(phone, 'bottom') === 'auto', 'Handy-Layout ebenso oben');
});

test('B: „Schlichte Version“ sitzt in der Nahansicht oberhalb des freien oberen Rands der Bildfläche', () => {
  const top = parseFloat(prop(all(styleCss, 'body.monitor-focused .top-access'), 'top'));
  assert.ok(Number.isFinite(top), 'Regel body.monitor-focused .top-access fehlt');
  const pill = 44;   // höchste Pille (Touch-Mindestgröße)
  for (const [vw, vh] of [[1280, 800], [1920, 1080], [1024, 640]]) {
    const freeTop = (1 - availableBox({vw, vh}).fy) * vh / 2;
    assert.ok(top + pill + 8 <= freeTop, `${vw}×${vh}: Pille endet bei ${top + pill}, Bildfläche beginnt bei ${freeTop}`);
  }
});

test('G: Fokusrahmen der Chat-Eingabe berührt den Text darüber nicht (Abstand > Rahmenabstand), Deckkraft 0,8 bleibt', () => {
  const ask = all(css, '.term-ask:focus-within');
  assert.match(prop(ask, 'outline') ?? '', /rgba\(57,255,20,\.8\)/);
  const offset = parseFloat(prop(ask, 'outline-offset'));
  const mt = prop(all(css, '.term-ask'), 'margin-top');
  assert.ok(mt && /em$/.test(mt), 'margin-top der Eingabezeile in em');
  // Schrift der Eingabe mindestens 13 px: Abstand in px = em × 13; Rahmen (Abstand + 1 px Linie) plus 6 px Luft
  assert.ok(parseFloat(mt) * 13 >= offset + 1 + 6, `margin-top ${mt} zu klein für outline-offset ${offset}px`);
});

test('Paket K: Kontaktfeld im Fokus ohne Kasten, mit blauer Linie unter der Zeile (Maus und Tastatur)', () => {
  const body = sel => rules.filter(r => r.selectors.includes(sel)).map(r => r.body).join(';');
  for (const sel of ['.nb-fieldinput:focus', '.nb-fieldtextarea:focus']) {
    assert.match(body(sel), /box-shadow:02px0var\(--ink-blue\)/, sel);
    assert.doesNotMatch(body(sel), /background/, sel);
  }
  assert.ok(!rules.some(r => r.selectors.some(s => /^\.nb-field(input|textarea):focus-visible$/.test(s))), 'alter Ring (focus-visible mit Hintergrund) ist weg');
  assert.match(body('.nb-field[aria-invalid=true]:focus'), /#8A1F2B/, 'Fehlerlinie bleibt rot, auch im Fokus');
});

test('Handy-Fenster: Impressum/Datenschutz sind 44 px hoch und haben unter der unteren Leiste eine eigene Zeile', () => {
  const sel = 'body.phone-layout.monitor-focused:has(#screen-dialog[data-screen=phone]:not([hidden])) nav.legal';
  assert.equal(prop(all(styleCss, `${sel} a`), 'height'), '44px');
  assert.equal(prop(all(styleCss, sel), 'bottom'), 'env(safe-area-inset-bottom)');
  assert.match(css, /\.phone\.full \.ph-below\{[^}]*calc\(44px \+ env\(safe-area-inset-bottom\)\)/);
});
