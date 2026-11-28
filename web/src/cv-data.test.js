import test from 'node:test';
import assert from 'node:assert/strict';
import {CV, periodParts, cvPages} from './cv-data.js';

const text = JSON.stringify(CV);

test('Aufbau: Profil, Erfahrung, Ausbildung, Kenntnisse, Sprachen, Kontakt', () => {
  assert.equal(CV.name, 'Benedikt Raphael Pirker, BSc');
  assert.ok(CV.profile.length > 40 && CV.profile.length < 400);
  for (const key of ['experience', 'education', 'skills', 'languages']) assert.ok(CV[key].length >= 2, key);
  assert.equal(CV.contact.mail, 'office@bp-solutions.at');
});

test('jede Station hat Zeitraum, Titel, Ort und Quelle', () => {
  for (const e of [...CV.experience, ...CV.education]) {
    assert.ok(e.period && e.title && e.org, JSON.stringify(e));
    assert.ok(['lebenslauf.html', 'chat_persona.php'].some(s => e.source.includes(s)), e.title);
  }
  assert.equal(CV.experience[0].org, 'Mercedes-Benz Österreich GmbH');
  assert.equal(CV.experience.length, 4);
  assert.equal(CV.education.length, 3);
});

test('nur sachliche Lebenslauf-Angaben; keine Anrede mit „du“', () => {
  assert.doesNotMatch(text, /verfügbar|gehalt|wechsel|kündigung|gesucht|bewirb/i);
  assert.doesNotMatch(text, /\b(du|dein\w*|dir|dich)\b/i);
});

test('Zeiträume: Datum für <time> aus Monat/Jahr, „heute“ ohne Datum', () => {
  assert.deepEqual(periodParts('10/2019 – 06/2023'), [{text: '10/2019', datetime: '2019-10'}, {text: '06/2023', datetime: '2023-06'}]);
  assert.deepEqual(periodParts('03/2026 – heute'), [{text: '03/2026', datetime: '2026-03'}, {text: 'heute'}]);
  assert.deepEqual(periodParts('2014 – 2022'), [{text: '2014', datetime: '2014'}, {text: '2022', datetime: '2022'}]);
});

test('Doppelseite: links Profil und Berufserfahrung, rechts Ausbildung, Kenntnisse, Sprachen, Kontakt', () => {
  const [left, right] = cvPages();
  assert.deepEqual(left, ['profile', 'experience']);
  assert.deepEqual(right, ['education', 'skills', 'languages', 'contact']);
});

test('PDF gilt nur bei Status 200 und Inhaltstyp PDF (ein Rückfall auf die Startseite zählt nicht)', async () => {
  const {pdfReachable, PDF_PENDING_TEXT} = await import('./cv-data.js');
  assert.equal(pdfReachable({status: 200, contentType: 'application/pdf'}), true);
  assert.equal(pdfReachable({status: 200, contentType: 'application/pdf; charset=binary'}), true);
  assert.equal(pdfReachable({status: 200, contentType: 'text/html'}), false);
  assert.equal(pdfReachable({status: 404, contentType: 'application/pdf'}), false);
  assert.equal(pdfReachable({}), false);
  assert.match(PDF_PENDING_TEXT, /PDF folgt/);
});
