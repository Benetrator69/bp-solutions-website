import test from 'node:test';
import assert from 'node:assert/strict';
import {CV} from '../../../web/src/cv-data.js';
import {lebenslaufSeite, metadatenSetzen} from '../lebenslauf-pdf.mjs';

test('PDF-Seite enthält alle Angaben aus cv-data.js', () => {
  const html = lebenslaufSeite(CV).replace(/&amp;/g, '&');
  const texte = [CV.name, CV.profile, CV.contact.mail, CV.contact.place,
    ...[...CV.experience, ...CV.education].flatMap(e => [e.period, e.title, e.org, e.text]),
    ...CV.skills.flatMap(g => [g.group, ...g.items]), ...CV.languages.flatMap(l => [l.name, l.level])];
  for (const t of texte) assert.ok(html.includes(t), `fehlt: ${t}`);
});

test('PDF-Seite: keine Telefonnummer, Adresse oder Foto', () => {
  const html = lebenslaufSeite(CV);
  assert.doesNotMatch(html, /<img|tel:|\+43/);
});

test('Metadaten: Titel und Autor per inkrementellem Update', () => {
  const basis = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Producer (x) >>\nendobj\ntrailer\n<< /Size 2 /Root 1 0 R /Info 1 0 R >>\nstartxref\n9\n%%EOF\n', 'latin1');
  const aus = metadatenSetzen(basis).toString('latin1');
  assert.match(aus, /\/Title <FEFF[0-9A-F]+>/);
  assert.match(aus, /\/Author <FEFF[0-9A-F]+>/);
  assert.match(aus, /\/Prev 9/);
});
