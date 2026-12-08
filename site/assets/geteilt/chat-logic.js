import {CHAT_ANSWERS} from './chat-answers.js';
// Retro-Chat am linken Monitor (W4): reine Logik ohne DOM und Netz.
// Vorbild ist der Terminal-Chat der bestehenden Seite (static-cms/start.html) mit dem Endpunkt api/public/chat/:
// POST {messages:[{role,content}]} -> {ok:true, reply} | {ok:true, refused:true, reply} | {ok:false, error} mit Status 4xx/5xx.

export const MAX_QUESTION = 500;        // chat_clean_messages: letzte Frage höchstens 500 Zeichen (mb_strlen)
export const MAX_HISTORY = 10;          // chat_clean_messages und start.html: die letzten 10 Nachrichten
export const CHAT_TIMEOUT_MS = 40000;   // Backend wartet bis 25 s auf die KI, dazu ein Wiederholversuch
export const CONTACT = 'office@bp-solutions.at';   // wie in chat_persona.php

// Neongrün auf Schwarz. Beide Textfarben halten mindestens 7:1 (Test).
// W12: Phosphorgrün wie auf einem Röhrenschirm, Hintergrund fast schwarz mit minimalem Grünstich.
export const CHAT_COLORS = {bg: '#030A05', text: '#66FF8C', dim: '#3FCB6A'};
// Leuchten um jeden Buchstaben: von weit und schwach zu nah und kräftig (CSS text-shadow und Canvas-Durchgänge).
export const PHOSPHOR_GLOW = [{blur: 22, alpha: 0.16}, {blur: 9, alpha: 0.32}, {blur: 3, alpha: 0.55}, {blur: 1, alpha: 0.85}];
export const glowShadow = (layers, rgb) => layers.map(l => `0 0 ${l.blur}px rgba(${rgb},${l.alpha})`).join(',');

const channel = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const luminance = hex => { const n = parseInt(hex.slice(1), 16); return 0.2126 * channel(n >> 16 & 255) + 0.7152 * channel(n >> 8 & 255) + 0.0722 * channel(n & 255); };
export function contrastRatio(a, b) { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }

const MESSAGES = {
  unavailable: `Der Chat ist gerade nicht erreichbar. Schreib mir an ${CONTACT}.`,
  limit: `Das waren gerade viele Fragen. Versuch es später noch einmal oder schreib mir an ${CONTACT}.`,
  timeout: `Die Antwort dauert gerade zu lange. Versuch es noch einmal oder schreib mir an ${CONTACT}.`,
  failed: `Gerade kann ich nicht antworten. Schreib mir direkt an ${CONTACT}.`,
  too_long: `Bitte fass dich kürzer, höchstens ${MAX_QUESTION} Zeichen.`,
};
export function failureText(kind) {
  if (kind === 'network' || kind === 'unavailable') return MESSAGES.unavailable;
  return MESSAGES[kind] ?? MESSAGES.failed;
}

// Wie normalize() in start.html: feste Antworten (chat-answers.js) gelten bei gleichem Wortlaut.
export const normalizeQuestion = text => String(text).toLowerCase().replace(/[?!.,]/g, '').replace(/\s+/g, ' ').trim();
export function fixedAnswer(text, answers = []) {
  const wanted = normalizeQuestion(text);
  return answers.find(a => normalizeQuestion(a.q) === wanted)?.a ?? null;
}

export function validateQuestion(raw, max = MAX_QUESTION) {
  const text = String(raw ?? '').trim();
  if (!text) return {ok: false, reason: 'empty'};
  if ([...text].length > max) return {ok: false, reason: 'too_long'};
  return {ok: true, text};
}

export function requestMessages(history, max = MAX_HISTORY) {
  const out = history.slice(-max);
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

export function mapHttpResult(status, data) {
  if (status === 429) return {failed: 'limit'};
  if (status === 400) return {failed: 'invalid'};
  if (status !== 200) return {failed: 'unavailable'};
  const reply = typeof data?.reply === 'string' ? data.reply.trim() : '';
  return data?.ok && reply ? {reply} : {failed: 'empty'};
}
export const mapThrown = error => (error?.name === 'AbortError' || error?.name === 'TimeoutError' ? 'timeout' : 'network');

// 'demo': nur Beispielantworten, kein Netz. 'live': echtes Verhalten. 'auto' (nur Entwicklung): live, bei fehlendem Backend demo.
export function chatMode({param, dev}) {
  if (!dev) return 'live';
  if (param === 'demo') return 'demo';
  if (param === 'live') return 'live';
  return 'auto';
}
export const useDemo = ({mode, failed, status}) => mode === 'demo' || (mode === 'auto' && (failed === 'network' || status === 404));

const DEMO = [
  'Hier würde der KI-Assistent in meinem Namen antworten. Lokal läuft kein Backend, deshalb steht hier nur dieser Platzhalter.',
  'So sieht eine Antwort im Chat aus: zwei bis vier kurze Sätze, reiner Text. Die echte Antwort kommt auf der Website vom Server.',
  'Im Vorführmodus gibt es keine echten Antworten. Auf der Website beantwortet der Assistent Fragen zu meiner Arbeit und meinen Projekten.',
];
export function demoReply(question) {
  let h = 0;
  for (const ch of normalizeQuestion(question)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `[Beispiel] ${DEMO[h % DEMO.length]}`;
}

export function sameOrigin(endpoint, base) {
  try { return new URL(endpoint, base).origin === new URL(base).origin; } catch { return false; }
}

// Zustand des Verlaufs. log: was angezeigt wird; history: was an den Endpunkt geht (nur erfolgreiche Paare).
export const initialChat = () => ({status: 'idle', log: [], history: [], seq: 0});
const entry = (state, role, text, extra = {}) => ({id: state.seq + 1, role, text, ...extra});

export function ask(state, raw, answers = []) {
  if (state.status === 'waiting') return {state, effect: null};
  const check = validateQuestion(raw);
  if (!check.ok) {
    if (check.reason === 'empty') return {state, effect: null};
    const text = failureText(check.reason);
    return {state: {...state, seq: state.seq + 1, log: [...state.log, entry(state, 'error', text)]}, effect: {type: 'reject', text}};
  }
  const question = check.text;
  const history = [...state.history, {role: 'user', content: question}];
  const user = entry(state, 'user', question), pending = {id: state.seq + 2, role: 'pending', text: ''};
  const next = {status: 'waiting', seq: state.seq + 2, history, log: [...state.log, user, pending]};
  const fixed = fixedAnswer(question, answers);
  const effect = fixed ? {type: 'reply', text: fixed, source: 'fixed'} : {type: 'fetch', question, messages: requestMessages(history)};
  return {state: next, effect};
}

export function settle(state, result) {
  if (state.status !== 'waiting') return state;
  const log = state.log.slice(0, -1), last = state.log.at(-1);
  if (result.reply) {
    return {...state, status: 'idle', history: [...state.history, {role: 'assistant', content: result.reply}],
      log: [...log, {id: last.id, role: 'bot', text: result.reply, ...(result.source === 'demo' ? {demo: true} : {})}]};
  }
  return {...state, status: 'idle', history: state.history.slice(0, -1), log: [...log, {id: last.id, role: 'error', text: failureText(result.failed)}]};
}

// Austauschbarer Inhalt des Chat-Bildschirms (Chat | Spiel). W7 hängt das Spiel mit register('game', factory) ein.
// factory(ctx) liefert {unmount(), focus?(), handleEscape?()}; ctx kommt vom Aufrufer (Wurzelelement, exit() usw.).
export function createModes() {
  const factories = new Map();
  let current = null, active = null;
  return {
    register(name, factory) { factories.set(name, factory); },
    set(name, ctx) {
      if (!factories.has(name)) throw new Error(`Unbekannter Modus: ${name}`);
      if (name === current) return active;
      active?.unmount?.();
      active = factories.get(name)(ctx) ?? {};
      current = name;
      return active;
    },
    get current() { return current; },
    get active() { return active; },
    names: () => [...factories.keys()],
  };
}

// W9: Raumtextur des linken Monitors (1280 × 720): Begrüßung, Hinweis, vier Fragen und die Eingabezeile über die ganze
// Fläche verteilt. Vorher blieb rechts unten Platz für Haftnotizen frei, die es im Raum nicht mehr gibt.
// Paket K: KI-Hinweis nach KI-VO Art. 50, kurz. Im HTML-Chat ist „Datenschutz“ ein Link, auf der Raumtextur reiner Text.
export const CHAT_NOTICE = {text: 'KI-Antworten', link: 'Datenschutz'};
const SUGGEST = CHAT_ANSWERS.filter(a => a.suggest).slice(0, 5).map(a => `> ${a.q}`);
// W12: kleiner und dichter, wie ein Terminal (Schrift IBM Plex Mono, 0,6 em je Zeichen).
export const CHAT_TEXTURE_LAYOUT = {x: 60, rows: [   // Reihenfolge und Größenfolge wie das HTML der Nahansicht (Befund H): Gruß, Hinweis, Eingabezeile, Vorschläge
  {kind: 'greet', y: 100, size: 60, text: 'Hi, ich bin Benedikt.'},
  {kind: 'greet2', y: 160, size: 38, text: 'Stelle mir eine Frage.'},
  {kind: 'notice', y: 215, size: 24, text: `${CHAT_NOTICE.text} · ${CHAT_NOTICE.link}`},
  {kind: 'prompt', y: 336, size: 34, text: 'C:\\BP-SOLUTIONS>'},
  ...SUGGEST.map((text, i) => ({kind: 'suggest', y: 410 + i * 60, size: 28, text})),
]};
