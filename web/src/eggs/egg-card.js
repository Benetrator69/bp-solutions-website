// Kleine, schließbare Rückmeldung der Eggs (Karte im Papier-Stil oder Etikett). Esc, Klick daneben und der Schließen-Knopf schließen sie.
import {placeLabel} from '../interactives.js';

export function createEggCard(doc = document) {
  const card = doc.querySelector('#egg-card'), body = card.querySelector('.egg-body'), shut = card.querySelector('.egg-x');
  let onClose = null, timer = null, returnFocus = null, lastAt = null;
  // Neu setzen, wenn der Inhalt wächst (z. B. Schal-Karte nach dem Laden oder aufgeklappte Liste), damit sie im Bild bleibt.
  function place() {
    if (card.hidden || !lastAt) return;
    const p = placeLabel({x: lastAt.x, y: lastAt.y, w: card.offsetWidth, h: card.offsetHeight, vw: innerWidth, vh: innerHeight, dx: 18, dy: 18});
    card.style.transform = `translate(${Math.round(p.left)}px,${Math.round(p.top)}px)`;
  }

  function hide({restore = true} = {}) {
    if (card.hidden) return;
    card.hidden = true; clearTimeout(timer); body.replaceChildren();
    const cb = onClose; onClose = null; cb?.();
    if (restore && returnFocus?.isConnected) returnFocus.focus({preventScroll: true});
    returnFocus = null;
  }
  // node: Inhalt, label: Name für Bildleser, at: Bildpunkt, variant: 'card' | 'tag', focus: Fokus auf den Schließen-Knopf (Tastatur), seconds: automatisch schließen
  function show({node, label, at, variant = 'card', focus = false, seconds = 0, onClose: cb = null}) {
    hide({restore: false});
    returnFocus = focus ? doc.activeElement : null;
    body.replaceChildren(node);
    card.dataset.variant = variant; card.setAttribute('aria-label', label); card.hidden = false; onClose = cb;
    lastAt = at; place();
    if (focus && variant === 'card') shut.focus({preventScroll: true});
    if (seconds) timer = setTimeout(() => hide({restore: false}), seconds * 1000);
  }
  shut.addEventListener('click', () => hide());
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) { e.stopPropagation(); hide(); } }, true);
  doc.addEventListener('pointerdown', e => { if (!card.hidden && !card.contains(e.target)) hide({restore: false}); }, true);
  return {show, hide, place, get open() { return !card.hidden; }, element: card};
}
