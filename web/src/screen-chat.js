// Linker Monitor (W4): Retro-Chat, neongrün auf Schwarz, direkt der Chatbot ohne Fenster und Symbole.
// Raumtextur: ruhige Vorschau (Begrüßung, Eingabezeile, Cursor), einmal gezeichnet, nach dem Laden der Schrift noch einmal.
// Nahansicht: bedienbarer Chat als HTML. Der Inhalt ist ein austauschbarer Modus (Chat | Spiel), W7 hängt dort das Spiel ein.
import {CHAT_COLORS, CHAT_TEXTURE_LAYOUT, PHOSPHOR_GLOW, glowShadow, MAX_QUESTION, initialChat, ask, settle, createModes, chatMode} from './chat-logic.js';
import {createChatClient} from './chat-client.js';
import {CHAT_ANSWERS} from './chat-answers.js';
import {CHAT_ENDPOINT, CHAT_PRIVACY_URL} from './site-config.js';

// W12: IBM Plex Mono 500 (SIL OFL 1.1, public/fonts/OFL-IBMPlexMono.txt) statt VT323: nicht pixelig, dichter, mit Leuchten näher an einem Röhrenterminal.
export const CHAT_FONT = "'IBM Plex Mono', ui-monospace, Menlo, Consolas, 'Liberation Mono', monospace";
const GREETING = ['Hi, ich bin Benedikt.', 'Stelle mir eine Frage.'];   // Wortlaut aus static-cms/start.html
const PROMPT = 'C:\\BP-SOLUTIONS>';
const NOTICE = 'Hier antwortet ein KI-Assistent (Claude) in meinem Namen. Er kann sich irren. Gib bitte keine persönlichen Daten ein.';
const TYPE_STEP = 2, TYPE_DELAY = 12;                                   // wie start.html: zwei Zeichen alle 12 ms

export function drawChatTexture(g, w, h) {
  const {bg, text, dim} = CHAT_COLORS, s = w / 1280;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h / 2, h * .1, w / 2, h / 2, w * .7);
  glow.addColorStop(0, 'rgba(102,255,140,0.02)'); glow.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  // W12: Leuchtschrift in mehreren Durchgängen (weit und schwach bis nah und kräftig), zuletzt der Kern leicht weich.
  // Nur beim Neuzeichnen der Textur, keine Animation.
  const glowRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
  const glowing = (draw, color, strength = 1) => {
    const rgb = glowRgb(color);
    for (const l of PHOSPHOR_GLOW) { g.shadowColor = `rgba(${rgb},${Math.min(1, l.alpha * strength)})`; g.shadowBlur = l.blur * s; draw(); }
    g.shadowBlur = 0; g.filter = `blur(${0.35 * s}px)`; draw(); g.filter = 'none';
  };
  const line = (str, x, y, size, color, strength = 1) => {
    g.font = `500 ${size * s}px ${CHAT_FONT}`; g.fillStyle = color;
    glowing(() => g.fillText(str, x * s, y * s), color, strength);
    return g.measureText(str).width / s;
  };
  const {x, rows} = CHAT_TEXTURE_LAYOUT;
  for (const r of rows) {
    if (r.kind === 'prompt') {
      const pw = line(`${r.text} `, x, r.y, r.size, text);
      g.fillStyle = text; glowing(() => g.fillRect((x + pw) * s, (r.y - r.size * 0.74) * s, r.size * 0.56 * s, r.size * 0.85 * s), text);
    } else line(r.text, x, r.y, r.size, r.kind === 'notice' || r.kind === 'suggest' ? dim : text, r.kind === 'greet' ? 1.5 : 1.25);
  }
  g.fillStyle = 'rgba(0,0,0,0.12)';                                    // sehr ruhige Scanlines (fest gezeichnet)
  for (let y = 0; y < h; y += 6 * s) g.fillRect(0, y, w, 2 * s);
}

const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };

// Chat-Modus: baut den Verlauf einmal auf und behält ihn über mehrere Besuche.
function createChatView({reduced, client, root}) {
  let state = initialChat(), typing = null;
  const scroll = el('div', {className: 'term-scroll'});
  const greet = el('div', {className: 'term-greet'}, el('p', {className: 'term-h', textContent: GREETING[0]}), el('p', {textContent: GREETING[1]}));
  const privacy = el('a', {href: CHAT_PRIVACY_URL, textContent: 'Datenschutz'});
  const notice = el('p', {className: 'term-notice'}, `${NOTICE} `, privacy);
  const demo = el('p', {className: 'term-demo', hidden: client.mode !== 'demo', textContent: 'VORFÜHRMODUS · Antworten auf freie Fragen sind nur Beispiele.'});
  const log = el('ol', {className: 'term-log'});
  log.setAttribute('aria-live', 'polite'); log.setAttribute('aria-label', 'Verlauf');
  const input = el('input', {id: 'term-question', type: 'text', maxLength: MAX_QUESTION, autocomplete: 'off', spellcheck: false, enterKeyHint: 'send'});
  input.setAttribute('aria-label', 'Deine Frage');
  const cursor = el('span', {className: 'term-cursor', textContent: '█'}); cursor.setAttribute('aria-hidden', 'true');
  const label = el('label', {htmlFor: input.id, textContent: PROMPT}); label.setAttribute('aria-hidden', 'true');
  const form = el('form', {className: 'term-ask'}, label, el('span', {className: 'term-line'}, input, cursor));
  const suggest = el('ul', {className: 'term-suggest'});
  suggest.setAttribute('aria-label', 'Fragen zum Anklicken');
  for (const a of CHAT_ANSWERS.filter(x => x.suggest)) {
    const b = el('button', {type: 'button', textContent: a.q});
    b.addEventListener('click', () => send(a.q));
    suggest.append(el('li', {}, b));
  }
  scroll.append(greet, notice, demo, log, form, suggest);
  const wrap = el('div', {className: 'term-chat'}, scroll);

  // Block-Cursor an der Einfügestelle (Monospace: Spalte × Zeichenbreite); bei markiertem Text verschwindet er.
  const probe = document.createElement('canvas').getContext('2d');
  function placeCursor() {
    const cs = getComputedStyle(input); probe.font = `${cs.fontSize} ${cs.fontFamily}`;
    const cw = probe.measureText('M').width;
    const focused = document.activeElement === input;
    const pos = focused ? input.selectionStart ?? input.value.length : input.value.length;
    const collapsed = !focused || input.selectionStart === input.selectionEnd;
    const left = pos * cw - input.scrollLeft;
    cursor.hidden = !collapsed || left > input.clientWidth;
    cursor.style.transform = `translateX(${Math.max(0, left)}px)`;
  }
  for (const type of ['input', 'keyup', 'click', 'focus', 'blur', 'select', 'scroll']) input.addEventListener(type, placeCursor);
  document.addEventListener('selectionchange', () => { if (document.activeElement === input) placeCursor(); });

  function render() {
    const seen = new Set();
    for (const item of state.log) {
      seen.add(String(item.id));
      let li = log.querySelector(`[data-id="${item.id}"]`);
      if (!li) { li = el('li'); li.dataset.id = item.id; log.append(li); }
      li.className = `term-${item.role}${item.demo ? ' term-example' : ''}`;
      if (item.role === 'user') li.textContent = item.text;
      else if (item.role === 'pending') { li.textContent = ''; li.setAttribute('aria-label', 'Antwort wird geschrieben'); }
      else if (!(typing && typing.id === item.id)) { li.removeAttribute('aria-label'); li.textContent = item.text; }
    }
    for (const li of [...log.children]) if (!seen.has(li.dataset.id)) li.remove();
    demo.hidden = client.mode !== 'demo';
    scroll.scrollTop = scroll.scrollHeight;
  }

  function typeOut(item) {
    const li = log.querySelector(`[data-id="${item.id}"]`);
    if (!li) { typing = null; return Promise.resolve(); }
    log.setAttribute('aria-busy', 'true');
    return new Promise(resolve => {
      let shown = 0;
      (function next() {
        shown += TYPE_STEP; li.textContent = item.text.slice(0, shown); scroll.scrollTop = scroll.scrollHeight;
        if (shown < item.text.length) setTimeout(next, TYPE_DELAY);
        else { typing = null; log.removeAttribute('aria-busy'); resolve(); }
      })();
    });
  }

  async function send(text) {
    const step = ask(state, text, CHAT_ANSWERS);
    state = step.state;
    if (!step.effect) return;
    input.value = ''; placeCursor();
    if (step.effect.type === 'reject') { render(); return; }
    const pendingId = state.log.at(-1).id;
    render();
    const result = step.effect.type === 'reply' ? {reply: step.effect.text, source: 'fixed'} : await client.ask(step.effect.messages, step.effect.question);
    state = settle(state, result);
    const item = state.log.find(e => e.id === pendingId);
    if (item.role === 'bot' && !reduced()) { typing = item; render(); await typeOut(item); }
    render();
  }
  form.addEventListener('submit', e => { e.preventDefault(); send(input.value); });

  return {
    mount() { root.append(wrap); wrap.hidden = false; render(); requestAnimationFrame(placeCursor); return this; },
    unmount() { wrap.hidden = true; },
    focus() { input.focus({preventScroll: true}); placeCursor(); },
    handleEscape: () => false,
    input, send,
  };
}

export function createChatScreen({dev = false, search = '', base = 'http://localhost/', fetchFn} = {}) {
  const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720;
  const g = canvas.getContext('2d');
  const listeners = new Set();
  const redraw = () => { drawChatTexture(g, canvas.width, canvas.height); listeners.forEach(fn => fn()); };
  redraw();
  document.fonts?.load(`500 40px 'IBM Plex Mono'`).then(f => { if (f.length) redraw(); }).catch(() => {});

  const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => reduceQuery.matches;
  const mode = chatMode({param: new URLSearchParams(search).get('chat'), dev});
  const client = createChatClient({endpoint: CHAT_ENDPOINT, base, mode, ...(fetchFn ? {fetchFn} : {})});
  if (dev) console.info('chat: Modus', mode, client.url);

  const modes = createModes();
  let root = null, chat = null;
  modes.register('chat', () => { chat ??= createChatView({reduced, client, root}); return chat.mount(); });
  // Platzhalter für W7: das Spiel registriert sich mit register('game', ctx => ({unmount, focus?, handleEscape?})).

  function build() {
    root = el('section', {className: 'term'});
    root.style.setProperty('--glow', glowShadow(PHOSPHOR_GLOW, '102,255,140'));   // W12: dieselben Lagen wie die Raumtextur
    root.setAttribute('aria-label', 'Chat mit Benedikts KI-Assistent');
    modes.set('chat', context());
    return root;
  }
  const context = () => ({root, reduced, colors: CHAT_COLORS, font: CHAT_FONT, exit: () => setMode('chat')});
  function setMode(name) { const view = modes.set(name, context()); view?.focus?.(); return view; }

  return {
    id: 'chat', title: 'Chat', kicker: 'AM MONITOR', canvas, build,
    onTexture: fn => listeners.add(fn),
    focusFirst: () => modes.active?.focus?.(),
    handleEscape: () => Boolean(modes.active?.handleEscape?.()),
    onClose() { if (modes.current && modes.current !== 'chat') setMode('chat'); },   // Spiel beenden, wenn die Nahansicht schließt
    // Schnittstelle für W7 (Easter Egg „Controller“): Modus registrieren und umschalten.
    registerMode: (name, factory) => modes.register(name, factory),
    setMode,
    get mode() { return modes.current; },
    get activeMode() { return modes.active; },
    get client() { return client; },
    get chat() { return chat; },
  };
}
