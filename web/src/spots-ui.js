// W8: Punktleiste mit Namen und Pfeilen für die Plätze im Handy-Layout. Echte Knöpfe, per Tastatur bedienbar.
import {PHONE_SPOTS} from './phone-views.js';

export function createSpots({navigate, doc = document}) {
  const root = doc.querySelector('#spots'), dots = root.querySelector('.spots-dots'), name = root.querySelector('.spot-name');
  const buttons = PHONE_SPOTS.map(spot => {
    const b = doc.createElement('button');
    b.type = 'button'; b.dataset.spot = spot.id; b.setAttribute('aria-label', `Platz: ${spot.label}`);
    b.append(Object.assign(doc.createElement('i'), {className: 'dot'}));
    b.addEventListener('click', () => navigate.selectSpot(spot.id));
    dots.append(b); return b;
  });
  root.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => navigate.stepSpot(Number(b.dataset.step))));
  doc.addEventListener('room:view', event => {
    const {index} = event.detail;
    buttons.forEach((b, i) => { b.classList.toggle('active', i === index); if (i === index) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    name.textContent = index >= 0 ? PHONE_SPOTS[index].label : '';
  });
  // Die Auswahl beim Start kam vor dem Zuhören: Zustand nachholen
  if (navigate.isPhone) doc.dispatchEvent(new CustomEvent('room:view', {detail: {index: Math.max(0, PHONE_SPOTS.findIndex(s => s.id === navigate.view))}}));
  return {buttons};
}
