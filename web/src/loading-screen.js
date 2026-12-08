import {overallProgress, monotonic, failureMessage, isInteraction, INTERACTION_EVENTS, LOADED_ANNOUNCEMENT} from './ui-logic.js';
import {offerText} from './device-check.js';

// Anschluss der reinen Logik (ui-logic.js) an die Seite: Ladebild mit Balken, Titel klein nach der ersten Interaktion.
export function createLoadingScreen(doc = document) {
  const status = doc.querySelector('#status'), bar = status.querySelector('.bar'), fill = bar.querySelector('i');
  const parts = {model: {loaded: 0, total: 0}, light: {done: 0, expected: 0}, compile: false};
  let shown = 0, finished = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function render(value) {
    shown = monotonic(shown, value);
    fill.style.transform = `scaleX(${shown.toFixed(3)})`;
    bar.setAttribute('aria-valuenow', String(Math.round(shown * 100)));
  }
  const update = patch => { Object.assign(parts, patch); if (!finished) render(overallProgress(parts)); };

  return {
    // W8: Karte VOR dem Laden der großen Dateien: „Schlichte Version“ oder „Raum trotzdem laden“ (kein automatisches Umleiten).
    offer(reasons) {
      const card = status.querySelector('#slow-notice');
      status.querySelector('.bar').hidden = true; status.querySelector('.load-text').hidden = true;
      status.querySelector('#slow-text').textContent = offerText(reasons);
      card.hidden = false;
      return new Promise(resolve => {
        status.querySelector('#slow-room').addEventListener('click', () => {
          card.hidden = true; status.querySelector('.bar').hidden = false; status.querySelector('.load-text').hidden = false; resolve('room');
        }, {once: true});
        status.querySelector('#slow-simple').addEventListener('click', () => resolve('simple'), {once: true});
        status.querySelector('#slow-simple').focus({preventScroll: true});
      });
    },
    model: (loaded, total) => update({model: {loaded, total}}),
    lightExpected: expected => update({light: {...parts.light, expected}}),
    // Teil A: weitere erwartete Dateien (Foto-Ausblick), zählen wie Lightmaps in den Balken
    extraExpected: n => update({light: {...parts.light, expected: parts.light.expected + n}}),
    lightLoaded: () => update({light: {...parts.light, done: parts.light.done + 1}}),
    compiling: () => update({compile: true}),
    // Fertig: Balken voll, Vorschaubild blendet in den 3D-Raum über
    done() {
      finished = true; render(1);
      doc.body.classList.remove('loading');
      status.querySelector('.load-text').hidden = true;   // sofort weg, nicht erst mit dem Ausblenden des Ladeschirms
      status.classList.add('done');
      const live = doc.querySelector('#load-live'); if (live) live.textContent = LOADED_ANNOUNCEMENT;
      setTimeout(() => { status.hidden = true; }, reduced.matches ? 0 : 950);
    },
    fail(error, kind) {
      const info = failureMessage(error, kind);
      finished = true;
      status.hidden = false; status.classList.remove('done');
      status.querySelector('.bar').hidden = true; status.querySelector('.load-text').hidden = true;
      status.querySelector('#slow-notice').hidden = true;
      status.querySelector('#error-title').textContent = info.title;
      status.querySelector('#error-text').textContent = info.text;
      status.querySelector('#load-error').hidden = false;
      return info;
    },
  };
}

// Titel „Arbeitszimmer“ wandert nach der ersten Interaktion klein nach oben links (CSS-Übergang, bei reduzierter Bewegung ohne).
export function watchFirstInteraction(target = window, onFirst = () => document.body.classList.remove('intro-big')) {
  const handler = event => {
    if (!isInteraction(event)) return;
    for (const type of INTERACTION_EVENTS) target.removeEventListener(type, handler, true);
    onFirst();
  };
  for (const type of INTERACTION_EVENTS) target.addEventListener(type, handler, {capture: true, passive: true});
}
