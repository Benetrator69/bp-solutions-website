import test from 'node:test';
import assert from 'node:assert/strict';
import {LIMITS, validate, remaining, initialContact, contactStep, contactMode, statusRegions, FALLBACK_MAIL, MESSAGES} from './contact-logic.js';

const ok = {name: 'Ada Beispiel', email: 'ada@beispiel.at', message: 'Hallo, eine Frage.'};

test('gültige Angaben bestehen, Leerraum am Rand wird entfernt', () => {
  const r = validate({name: '  Ada  ', email: ' ada@beispiel.at ', message: ' Hallo '});
  assert.equal(r.ok, true);
  assert.deepEqual(r.values, {name: 'Ada', email: 'ada@beispiel.at', message: 'Hallo'});
  assert.deepEqual(r.errors, {});
});

test('Pflichtfelder: leer oder nur Leerzeichen', () => {
  const r = validate({name: '  ', email: '', message: '\n\n'});
  assert.equal(r.ok, false);
  assert.equal(r.errors.name, MESSAGES.nameRequired);
  assert.equal(r.errors.email, MESSAGES.emailRequired);
  assert.equal(r.errors.message, MESSAGES.messageRequired);
});

test('E-Mail-Form', () => {
  for (const bad of ['ada', 'ada@', '@beispiel.at', 'ada@beispiel', 'a da@beispiel.at', 'ada@@beispiel.at', 'ada@beispiel..at']) {
    assert.equal(validate({...ok, email: bad}).errors.email, MESSAGES.emailInvalid, bad);
  }
  for (const good of ['a@b.at', 'vor.nach+tag@sub.beispiel.co.at']) assert.equal(validate({...ok, email: good}).ok, true, good);
});

test('Längenbegrenzung: Nachricht höchstens 2000, Name 100, E-Mail 254', () => {
  assert.equal(LIMITS.message, 2000);
  assert.equal(validate({...ok, message: 'x'.repeat(2000)}).ok, true);
  assert.equal(validate({...ok, message: 'x'.repeat(2001)}).errors.message, MESSAGES.messageLong);
  assert.equal(validate({...ok, name: 'n'.repeat(101)}).errors.name, MESSAGES.nameLong);
  assert.equal(validate({...ok, email: 'a'.repeat(250) + '@b.at'}).errors.email, MESSAGES.emailLong);
});

test('Name ohne Zeilenumbruch oder Steuerzeichen (Kopfzeilen-Injektion schon im Browser abweisen)', () => {
  assert.equal(validate({...ok, name: 'Ada\nBcc: x@y.at'}).errors.name, MESSAGES.nameInvalid);
  assert.equal(validate({...ok, name: 'Ada\u0000'}).errors.name, MESSAGES.nameInvalid);
});

test('Meldungen: klare Sprache, ohne „du“', () => {
  for (const text of Object.values(MESSAGES)) assert.doesNotMatch(text, /\b(du|dein\w*|dir|dich)\b/i, text);
  assert.match(MESSAGES.sent, /^Danke\. Die Nachricht ist unterwegs\.$/);
  assert.equal(FALLBACK_MAIL, 'office@bp-solutions.at');
});

test('verbleibende Zeichen zählen nach Länge, nie negativ angezeigt', () => {
  assert.equal(remaining('abc'), 1997);
  assert.equal(remaining('x'.repeat(2100)), -100);
});

test('Ablauf: bearbeiten → Abschicken → Senden → Erfolg; Fehler bringt zurück zum Bearbeiten', () => {
  let s = initialContact();
  assert.equal(s.status, 'editing');
  s = contactStep(s, {type: 'submit', fields: {name: '', email: 'x', message: ''}});
  assert.equal(s.status, 'editing'); assert.equal(Object.keys(s.errors).length, 3); assert.equal(s.firstError, 'name');
  s = contactStep(s, {type: 'submit', fields: ok});
  assert.equal(s.status, 'sending'); assert.deepEqual(s.errors, {});
  const sent = contactStep(s, {type: 'result', result: {ok: true}});
  assert.equal(sent.status, 'sent'); assert.equal(sent.demo, false);
  const demo = contactStep(s, {type: 'result', result: {ok: true, demo: true}});
  assert.equal(demo.demo, true);
  const failed = contactStep(s, {type: 'result', result: {ok: false, message: 'Kaputt.'}});
  assert.equal(failed.status, 'failed'); assert.equal(failed.message, 'Kaputt.');
  assert.equal(contactStep(failed, {type: 'edit'}).status, 'editing');
});

test('doppeltes Abschicken während des Sendens wird ignoriert', () => {
  const sending = contactStep(initialContact(), {type: 'submit', fields: ok});
  assert.equal(contactStep(sending, {type: 'submit', fields: ok}), sending);
});

test('Modus: Vorführmodus nur im Entwicklungsbau', () => {
  assert.equal(contactMode({param: 'demo', dev: true}), 'demo');
  assert.equal(contactMode({param: null, dev: true}), 'auto');
  assert.equal(contactMode({param: 'demo', dev: false}), 'live');
  assert.equal(contactMode({param: null, dev: false}), 'live');
});

test('statusRegions: Info und Erfolg nur in der Statusregion, Fehler nur in der Alarmregion, die andere ist leer', () => {
  assert.deepEqual(statusRegions('info', 'Wird gesendet …'), {status: 'Wird gesendet …', alert: ''});
  assert.deepEqual(statusRegions('error', 'Nicht gesendet.'), {status: '', alert: 'Nicht gesendet.'});
  assert.deepEqual(statusRegions('none'), {status: '', alert: ''});
  assert.deepEqual(statusRegions('error'), {status: '', alert: ''});
});
