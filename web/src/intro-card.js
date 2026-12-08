import {introFor, INTRO_ICONS} from './controls-help.js';

// D: Erklärungskarte nach dem Laden. Mittig über dem leicht abgedunkelten Raum; „Los geht's“, Esc oder ein Klick daneben
// schließt sie, dann ruft sie onClose (startet das Aufleuchten). Nichts wird gespeichert: Sie kommt bei jedem Laden.
// ?intro=aus überspringt sie (Prüfbilder, Ladebild).
export function createIntroCard({doc = document, coarse = matchMedia('(pointer: coarse)'), search = location.search, onClose = () => {}} = {}) {
  if (new URLSearchParams(search).get('intro') === 'aus') { onClose(); return {close() {}}; }
  const {title, lines, icons, button} = introFor(coarse.matches ? 'touch' : 'desktop');
  const el = (t, p = {}, ...c) => { const n = Object.assign(doc.createElement(t), p); n.append(...c); return n; };
  const go = el('button', {type: 'button', className: 'intro-go', textContent: button});
  const card = el('div', {className: 'intro-card'}, el('h2', {id: 'intro-title', textContent: title}),
    el('ul', {}, ...lines.map((l, i) => { const li = el('li'); li.innerHTML = INTRO_ICONS[icons[i]]; li.append(el('span', {textContent: l})); return li; })), go);
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'intro-title');
  const wrap = el('div', {id: 'intro-card', className: 'intro-wrap'}, card);
  doc.body.append(wrap);
  const previous = doc.activeElement;
  let open = true;
  function close() {
    if (!open) return; open = false;
    doc.removeEventListener('keydown', onKey, true); wrap.remove();
    previous?.focus?.({preventScroll: true});
    setTimeout(onClose);   // nach dem schließenden Ereignis, sonst bricht es das Aufleuchten gleich wieder ab
  }
  // Esc schließt; Tab bleibt auf dem einzigen Knopf; andere Tasten gehen nicht in den Raum
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'Tab') { e.preventDefault(); go.focus(); } }
  doc.addEventListener('keydown', onKey, true);
  go.addEventListener('click', close);
  wrap.addEventListener('pointerdown', e => { if (e.target === wrap) close(); });
  go.focus({preventScroll: true});
  return {close};
}
