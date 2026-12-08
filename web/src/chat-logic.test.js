import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_QUESTION, MAX_HISTORY, CHAT_COLORS, contrastRatio, normalizeQuestion, fixedAnswer, validateQuestion, requestMessages,
  mapHttpResult, mapThrown, failureText, chatMode, useDemo, demoReply, sameOrigin, initialChat, ask, settle, createModes,
} from './chat-logic.js';

const ANSWERS = [{q: 'Wer bist du?', a: 'Ich bin Benedikt.', suggest: true}, {q: 'Wo liegen deine Schwächen?', a: 'Zwei nenne ich selbst.'}];

test('Grenzen wie im Backend (chat_clean_messages): 500 Zeichen je Frage, 10 Nachrichten', () => {
  assert.equal(MAX_QUESTION, 500);
  assert.equal(MAX_HISTORY, 10);
});

test('Farben des Terminals: Text und gedämpfter Text mindestens 7:1 auf dem Hintergrund', () => {
  assert.ok(contrastRatio(CHAT_COLORS.text, CHAT_COLORS.bg) >= 7);
  assert.ok(contrastRatio(CHAT_COLORS.dim, CHAT_COLORS.bg) >= 7);
  assert.ok(Math.abs(contrastRatio('#000000', '#ffffff') - 21) < 0.01);
});

test('Fragen vergleichen wie die bestehende Seite (Satzzeichen, Groß/klein, Leerraum egal)', () => {
  assert.equal(normalizeQuestion('  Wer   bist DU?! '), 'wer bist du');
  assert.equal(fixedAnswer('wer bist du', ANSWERS), 'Ich bin Benedikt.');
  assert.equal(fixedAnswer('Wer bist du eigentlich?', ANSWERS), null);
});

test('validateQuestion: trimmt, lehnt Leeres und Überlanges ab, zählt Zeichen wie mb_strlen', () => {
  assert.deepEqual(validateQuestion('  Hallo  '), {ok: true, text: 'Hallo'});
  assert.deepEqual(validateQuestion('   '), {ok: false, reason: 'empty'});
  assert.deepEqual(validateQuestion('x'.repeat(501)), {ok: false, reason: 'too_long'});
  assert.equal(validateQuestion('ä'.repeat(500)).ok, true);
  assert.equal(validateQuestion('😀'.repeat(500)).ok, true);    // Codepunkte, nicht UTF-16-Einheiten
});

test('requestMessages: höchstens die letzten 10, beginnt mit einer Nutzerfrage', () => {
  const history = [];
  for (let i = 0; i < 7; i++) history.push({role: 'user', content: `f${i}`}, {role: 'assistant', content: `a${i}`});
  history.push({role: 'user', content: 'neu'});
  const out = requestMessages(history);
  assert.ok(out.length <= 10);
  assert.equal(out[0].role, 'user');
  assert.equal(out.at(-1).content, 'neu');
  assert.deepEqual(requestMessages([{role: 'assistant', content: 'x'}, {role: 'user', content: 'y'}]), [{role: 'user', content: 'y'}]);
});

test('mapHttpResult: Antwort, Ablehnung, Ratenbegrenzung, leere Antwort, Serverfehler', () => {
  assert.deepEqual(mapHttpResult(200, {ok: true, reply: ' Hallo. '}), {reply: 'Hallo.'});
  assert.deepEqual(mapHttpResult(200, {ok: true, refused: true, reply: 'Darauf nicht.'}), {reply: 'Darauf nicht.'});
  assert.deepEqual(mapHttpResult(429, {ok: false, error: 'rate_limited', limit: 'day'}), {failed: 'limit'});
  assert.deepEqual(mapHttpResult(200, {ok: true, reply: '   '}), {failed: 'empty'});
  assert.deepEqual(mapHttpResult(200, null), {failed: 'empty'});
  assert.deepEqual(mapHttpResult(400, {ok: false, error: 'invalid_request'}), {failed: 'invalid'});
  for (const status of [403, 404, 405, 500, 502, 503]) assert.deepEqual(mapHttpResult(status, null), {failed: 'unavailable'});
});

test('mapThrown: Abbruch durch Zeitgrenze gegen Netzwerkfehler', () => {
  assert.equal(mapThrown(Object.assign(new Error('x'), {name: 'AbortError'})), 'timeout');
  assert.equal(mapThrown(Object.assign(new Error('x'), {name: 'TimeoutError'})), 'timeout');
  assert.equal(mapThrown(new TypeError('Failed to fetch')), 'network');
});

test('failureText: ehrliche Meldungen mit der Adresse aus chat_persona.php, nie leer', () => {
  for (const kind of ['limit', 'unavailable', 'network', 'timeout', 'empty', 'invalid', 'too_long', 'irgendwas']) {
    const text = failureText(kind);
    assert.ok(text.length > 10, kind);
  }
  assert.equal(failureText('unavailable'), 'Der Chat ist gerade nicht erreichbar. Schreib mir an office@bp-solutions.at.');
  assert.equal(failureText('network'), failureText('unavailable'));
  assert.match(failureText('limit'), /viele Fragen/);
  assert.match(failureText('too_long'), /500/);
});

test('chatMode: Vorführmodus nur in der Entwicklung; ?chat=live erzwingt das Produktionsverhalten', () => {
  assert.equal(chatMode({param: 'demo', dev: true}), 'demo');
  assert.equal(chatMode({param: 'live', dev: true}), 'live');
  assert.equal(chatMode({param: null, dev: true}), 'auto');
  assert.equal(chatMode({param: 'demo', dev: false}), 'live');
  assert.equal(chatMode({param: null, dev: false}), 'live');
});

test('useDemo: automatisch nur bei Netzwerkfehler oder 404 im Modus auto', () => {
  assert.equal(useDemo({mode: 'demo'}), true);
  assert.equal(useDemo({mode: 'auto', failed: 'network'}), true);
  assert.equal(useDemo({mode: 'auto', status: 404}), true);
  assert.equal(useDemo({mode: 'auto', status: 503}), false);
  assert.equal(useDemo({mode: 'auto', failed: 'timeout'}), false);
  assert.equal(useDemo({mode: 'live', failed: 'network'}), false);
  assert.equal(useDemo({mode: 'live', status: 404}), false);
});

test('demoReply: fest, als Beispiel gekennzeichnet, gleiche Frage gleiche Antwort', () => {
  const a = demoReply('Was machst du am Wochenende?');
  assert.match(a, /^\[Beispiel\]/);
  assert.equal(a, demoReply('Was machst du am Wochenende?'));
});

test('sameOrigin: nur Endpunkte der eigenen Seite', () => {
  assert.equal(sameOrigin('api/public/chat/', 'https://bp-solutions.at/'), true);
  assert.equal(sameOrigin('/api/public/chat/', 'http://localhost:5189/?view=desk'), true);
  assert.equal(sameOrigin('https://api.example.com/chat', 'https://bp-solutions.at/'), false);
  assert.equal(sameOrigin('//evil.example/x', 'https://bp-solutions.at/'), false);
});

test('ask: feste Antwort ohne Netz, freie Frage geht mit dem gekürzten Verlauf an den Endpunkt', () => {
  let {state, effect} = ask(initialChat(), 'Wer bist du?', ANSWERS);
  assert.deepEqual(effect, {type: 'reply', text: 'Ich bin Benedikt.', source: 'fixed'});
  assert.equal(state.status, 'waiting');
  assert.deepEqual(state.log.map(e => e.role), ['user', 'pending']);
  state = settle(state, {reply: effect.text, source: 'fixed'});
  assert.equal(state.status, 'idle');
  assert.deepEqual(state.log.map(e => e.role), ['user', 'bot']);
  assert.deepEqual(state.history, [{role: 'user', content: 'Wer bist du?'}, {role: 'assistant', content: 'Ich bin Benedikt.'}]);

  ({state, effect} = ask(state, 'Was ist dein Lieblingsessen?', ANSWERS));
  assert.equal(effect.type, 'fetch');
  assert.equal(effect.question, 'Was ist dein Lieblingsessen?');
  assert.equal(effect.messages.at(-1).content, 'Was ist dein Lieblingsessen?');
});

test('ask: während des Wartens keine zweite Frage; leere Frage tut nichts; zu lange Frage gibt Hinweis ohne Verlauf', () => {
  let {state} = ask(initialChat(), 'Hallo?', ANSWERS);
  const again = ask(state, 'Noch was', ANSWERS);
  assert.equal(again.effect, null);
  assert.equal(again.state, state);
  const empty = ask(initialChat(), '  ', ANSWERS);
  assert.equal(empty.effect, null);
  assert.equal(empty.state.log.length, 0);
  const long = ask(initialChat(), 'x'.repeat(600), ANSWERS);
  assert.equal(long.effect.type, 'reject');
  assert.equal(long.state.history.length, 0);
  assert.equal(long.state.log.at(-1).role, 'error');
  assert.equal(long.state.status, 'idle');
});

test('settle: Fehler entfernt die Frage aus dem Verlauf (wie die bestehende Seite), zeigt die Meldung; Beispielantwort ist markiert', () => {
  let {state} = ask(initialChat(), 'Frage eins', ANSWERS);
  state = settle(state, {failed: 'unavailable'});
  assert.equal(state.history.length, 0);
  assert.deepEqual(state.log.map(e => e.role), ['user', 'error']);
  assert.equal(state.log[1].text, failureText('unavailable'));
  ({state} = ask(state, 'Frage zwei', ANSWERS));
  state = settle(state, {reply: demoReply('Frage zwei'), source: 'demo'});
  assert.equal(state.log.at(-1).demo, true);
  assert.equal(state.history.length, 2);
});

test('createModes: genau ein Modus aktiv, Wechsel baut den alten ab, unbekannter Modus wird abgelehnt', () => {
  const calls = [];
  const modes = createModes();
  modes.register('chat', () => ({unmount: () => calls.push('chat-weg')}));
  modes.register('game', ctx => { calls.push(`game-an:${typeof ctx.exit}`); return {unmount: () => calls.push('game-weg')}; });
  modes.set('chat', {exit: () => {}});
  assert.equal(modes.current, 'chat');
  modes.set('game', {exit: () => {}});
  assert.equal(modes.current, 'game');
  assert.deepEqual(calls, ['chat-weg', 'game-an:function']);
  assert.throws(() => modes.set('flipper', {}), /unbekannt/i);
  assert.equal(modes.current, 'game');
  assert.deepEqual(modes.names(), ['chat', 'game']);
});

// W9: Die Raumtextur des linken Monitors nutzt die ganze Fläche (keine Lücke mehr für die entfernten Haftnotizen).
import {CHAT_TEXTURE_LAYOUT, PHOSPHOR_GLOW, glowShadow} from './chat-logic.js';
test('Raumtextur (W12): kleiner und dicht gesetzt wie ein Terminal, ohne Überlappung, im Bild', () => {
  const rows = CHAT_TEXTURE_LAYOUT.rows;
  assert.deepEqual(rows.map(r => r.kind), ['greet', 'greet2', 'notice', 'prompt', 'suggest', 'suggest', 'suggest', 'suggest', 'suggest']);   // Reihenfolge wie im HTML (Befund H): Eingabezeile vor den Vorschlägen
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].y - rows[i].size * 0.8 >= rows[i - 1].y + 4, `${rows[i].kind} überlappt`);
  for (const r of rows) assert.ok(r.size <= 64, `${r.kind} zu groß (${r.size})`);
  // Befund H: gleiche Reihenfolge der Größen wie im HTML (greet 56, greet2 36, Hinweis 20, Vorschlag 21,6, Eingabe 24) und gleicher linker Rand (60)
  const size = k => rows.find(r => r.kind === k).size;
  assert.equal(CHAT_TEXTURE_LAYOUT.x, 60);
  assert.ok(size('greet') > size('greet2') && size('greet2') > size('prompt') && size('prompt') > size('suggest') && size('suggest') >= size('notice'), 'Größenfolge wie im HTML');
  assert.ok(size('greet') / size('greet2') > 1.4 && size('greet') / size('greet2') < 1.8, 'Verhältnis Gruß zu Untergruß wie im HTML (1,56)');
  const top = rows[0].y - rows[0].size * 0.8, bottom = rows.at(-1).y + rows.at(-1).size * 0.2;
  assert.ok(top >= 24 && bottom <= 720 - 24, `${top} … ${bottom}`);
  assert.ok((bottom - top) / 720 >= 0.8, 'nutzt mindestens 80 % der Höhe');
  // Breite: IBM Plex Mono läuft 0,6 em je Zeichen; jede Zeile passt in 1280 px abzüglich Rand
  for (const r of rows.filter(r => r.text)) assert.ok(CHAT_TEXTURE_LAYOUT.x + r.text.length * r.size * 0.6 <= 1280 - 40, r.text);
});

test('Leuchten (W12): mehrlagig von weit und schwach zu nah und kräftig, keine Animation', () => {
  assert.ok(PHOSPHOR_GLOW.length >= 3);
  for (let i = 1; i < PHOSPHOR_GLOW.length; i++) assert.ok(PHOSPHOR_GLOW[i].blur < PHOSPHOR_GLOW[i - 1].blur && PHOSPHOR_GLOW[i].alpha >= PHOSPHOR_GLOW[i - 1].alpha);
  assert.equal(glowShadow(PHOSPHOR_GLOW, '102,255,140'), PHOSPHOR_GLOW.map(l => `0 0 ${l.blur}px rgba(102,255,140,${l.alpha})`).join(','));
});

test('Farben (W12): Phosphorgrün auf fast Schwarz mit leichtem Grünstich', () => {
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = rgb(CHAT_COLORS.bg);
  assert.ok(g > r && g > b && g <= 16, CHAT_COLORS.bg);
  const [tr, tg, tb] = rgb(CHAT_COLORS.text);
  assert.ok(tg > 200 && tr < tg && tb < tg, CHAT_COLORS.text);
});

import {readFileSync} from 'node:fs';
import {CHAT_NOTICE} from './chat-logic.js';
test('Paket K: Begrüßung und kurzer KI-Hinweis, ohne Claude und ohne „irren“', () => {
  assert.deepEqual(CHAT_NOTICE, {text: 'KI-Antworten', link: 'Datenschutz'});
  const rows = CHAT_TEXTURE_LAYOUT.rows;
  assert.equal(rows.find(r => r.kind === 'greet').text, 'Hi, ich bin Benedikt.');
  assert.equal(rows.find(r => r.kind === 'greet2').text, 'Stelle mir eine Frage.');
  assert.equal(rows.find(r => r.kind === 'notice').text, 'KI-Antworten · Datenschutz');
  assert.doesNotMatch(rows.map(r => r.text).join(' '), /Claude|irren/);
  const chat = readFileSync(new URL('./screen-chat.js', import.meta.url), 'utf8');
  assert.doesNotMatch(chat, /Claude|irren/);
  assert.match(chat, /el\('a', \{href: CHAT_PRIVACY_URL, textContent: CHAT_NOTICE\.link\}\)/, 'Datenschutz ist im HTML-Chat ein Link');
});
test('Paket K: Hinweiszeile hat mindestens 4,5:1 Kontrast (Farben aus CSS = CHAT_COLORS)', () => {
  const css = readFileSync(new URL('./screens.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`--dim:${CHAT_COLORS.dim}`, 'i'));
  assert.match(css, new RegExp(`--bg:${CHAT_COLORS.bg}`, 'i'));
  const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(CHAT_COLORS.dim), lum(CHAT_COLORS.bg)].sort((a, b) => b - a);
  assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5);
});

import {CHAT_ANSWERS as FESTE_ANTWORTEN} from './chat-answers.js';
test('Paket K: feste Antworten ohne Schlussangebot, Projekte persönlich zu zeigen', () => {
  for (const a of FESTE_ANTWORTEN) assert.doesNotMatch(a.a, /gern persönlich|zeige ich (dir )?gern/i, a.q);
});
