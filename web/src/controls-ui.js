import {controlsFor, hintFor, HINT_AGAIN_MS} from './controls-help.js';
import {keyAction} from './move-logic.js';

// N1: Erklärung der Steuerung. (a) Hinweis beim ersten Besuch unten links (zwei Zeilen, passend zum Gerät; verschwindet nach
// der ersten Bewegung, siehe style.css body:not(.intro-big)). (b) Knopf „Steuerung“ (Taste ? oder H) mit Karte der Belegung.
export function createControlsUI({doc = document, coarse = matchMedia('(pointer: coarse)')} = {}) {
  const device = () => (coarse.matches ? 'touch' : 'desktop');
  const hint = doc.querySelector('#instructions');
  const renderHint = () => { if (hint) hint.replaceChildren(...hintFor(device()).flatMap((l, i) => (i ? [doc.createElement('br'), l] : [l]))); };
  renderHint();

  const button = Object.assign(doc.createElement('button'), {type: 'button', id: 'controls-btn', className: 'controls-btn'});
  button.innerHTML = 'Steuerung <kbd aria-hidden="true">?</kbd>';
  button.setAttribute('aria-haspopup', 'dialog'); button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', 'controls-card');
  doc.querySelector('footer')?.append(button);

  const card = Object.assign(doc.createElement('div'), {id: 'controls-card', className: 'controls-card', hidden: true});
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'false'); card.setAttribute('aria-labelledby', 'controls-title');
  doc.body.append(card);
  function build() {
    const rows = controlsFor(device()), touch = device() === 'touch';
    const el = (t, p = {}, ...c) => { const n = Object.assign(doc.createElement(t), p); n.append(...c); return n; };
    const head = el('tr', {}, ...['Aktion', touch ? 'Geste' : 'Maus / Trackpad', ...(touch ? [] : ['Tastatur'])].map(t => { const th = el('th', {textContent: t}); th.scope = 'col'; return th; }));
    const body = el('tbody', {}, ...rows.map(r => el('tr', {}, (() => { const th = el('th', {textContent: r.action}); th.scope = 'row'; return th; })(), el('td', {textContent: r.pointer || '–'}), ...(touch ? [] : [el('td', {textContent: r.keys}, )]))));
    const close = el('button', {type: 'button', className: 'controls-x', textContent: '×'}); close.setAttribute('aria-label', 'Steuerung schließen');
    close.addEventListener('click', () => hide(true));
    card.replaceChildren(el('h2', {id: 'controls-title', textContent: 'Steuerung'}), close, el('table', {}, el('thead', {}, head), body),
      el('p', {className: 'controls-note', textContent: touch ? 'Tippen auf ein Ding öffnet es.' : 'Klick auf ein Ding öffnet es. Esc schließt Fenster.'}));
  }
  function show() { build(); card.hidden = false; button.setAttribute('aria-expanded', 'true'); card.querySelector('.controls-x').focus({preventScroll: true}); }
  function hide(refocus = false) { if (card.hidden) return; card.hidden = true; button.setAttribute('aria-expanded', 'false'); setTimeout(() => doc.dispatchEvent(new CustomEvent('room:tour'))); /* D6: erst nach diesem Ereignis, sonst bricht dieselbe Taste oder derselbe Klick das Aufleuchten sofort ab */ if (refocus) button.focus({preventScroll: true}); }
  const toggle = () => (card.hidden ? show() : hide(true));
  button.addEventListener('click', toggle);
  doc.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !card.hidden) { e.preventDefault(); e.stopPropagation(); hide(true); return; }
    const inField = Boolean(doc.activeElement?.closest?.('input,textarea,select,iframe,[contenteditable=true],#screen-dialog,#egg-card,#intro-card'));
    if (keyAction({key: e.key, inField, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey})?.help) { e.preventDefault(); toggle(); }
  }, true);
  doc.addEventListener('pointerdown', e => { if (!card.hidden && !card.contains(e.target) && e.target !== button && !button.contains(e.target)) hide(false); }, true);
  coarse.addEventListener?.('change', () => { renderHint(); if (!card.hidden) build(); });
  idleHint({doc, blocked: () => !card.hidden || Boolean(doc.querySelector('#intro-card'))});
  return {show, hide, get open() { return !card.hidden; }};
}

// D: Hinweis kommt nach 20 s ohne Eingabe wieder (body.hint-again, style.css), in jeder Ansicht, und startet das Aufleuchten
// (room:tour). Nur bei offener Steuerungskarte nicht. Mausbewegung allein zählt nicht als Eingabe.
export function idleHint({doc, blocked, ms = HINT_AGAIN_MS}) {
  let idle = null;
  const quiet = () => { clearTimeout(idle); doc.body.classList.remove('hint-again'); idle = setTimeout(() => {
    if (blocked()) return quiet();
    doc.body.classList.add('hint-again');
    doc.dispatchEvent(new CustomEvent('room:hint')); doc.dispatchEvent(new CustomEvent('room:tour'));
  }, ms); };
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart']) doc.addEventListener(type, quiet, {capture: true, passive: true});
  quiet();
}
