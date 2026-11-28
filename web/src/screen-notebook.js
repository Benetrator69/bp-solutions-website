// Notizbuch = Kontaktformular (W6). Nahansicht: Kamera über dem aufgeschlagenen Notizbuch, darüber ein Blatt im Papier-Stil
// mit echten Feldern (Name, E-Mail, Nachricht). Prüfung und Zustände: contact-logic.js, Zustellung: contact-client.js.
// Nichts wird im Browser gespeichert (kein localStorage, keine Cookies); die Eingaben bleiben nur im Formular.
import {el} from './dom-util.js';
import {LIMITS, MESSAGES, FALLBACK_MAIL, validate, remaining, initialContact, contactStep, contactMode, statusRegions} from './contact-logic.js';
import {createContactClient, DEMO_NOTE} from './contact-client.js';
import {CONTACT_ENDPOINT, DATENSCHUTZ_URL} from './site-config.js';

export function createNotebookScreen({dev = false, search = '', base = 'http://localhost/', fetchFn, close = () => {}} = {}) {
  const mode = contactMode({param: new URLSearchParams(search).get('kontakt'), dev});
  const client = createContactClient({endpoint: CONTACT_ENDPOINT, base, mode, ...(fetchFn ? {fetchFn} : {})});
  if (dev) console.info('kontakt: Modus', mode, client.url);
  let state = initialContact(), root = null, openedAt = 0;
  const f = {};

  function field(key, label, control, extra = []) {
    const err = el('p', {id: `nb-${key}-err`, className: 'nb-err', hidden: true});
    control.id = `nb-${key}`; control.name = key;
    control.setAttribute('aria-describedby', [err.id, ...extra].join(' '));
    f[key] = {control, err};
    return el('div', {className: `nb-field nb-${key}`}, el('label', {htmlFor: control.id, textContent: label}), control, err);
  }

  function build() {
    const name = el('input', {type: 'text', maxLength: LIMITS.name, autocomplete: 'name', enterKeyHint: 'next', required: true});
    const mail = el('input', {type: 'email', maxLength: LIMITS.email, autocomplete: 'email', inputMode: 'email', enterKeyHint: 'next', required: true, attrs: {autocapitalize: 'off', spellcheck: 'false'}});
    const text = el('textarea', {rows: 5, maxLength: LIMITS.message, required: true, enterKeyHint: 'enter'});
    const count = el('p', {id: 'nb-count', className: 'nb-count'});
    count.setAttribute('aria-live', 'off');
    const hp = el('div', {className: 'nb-hp', attrs: {'aria-hidden': 'true'}}, el('label', {textContent: 'Website (bitte leer lassen)'}), el('input', {type: 'text', name: 'website', tabIndex: -1, autocomplete: 'off'}));
    const status = el('p', {className: 'nb-status', attrs: {role: 'status'}});
    const alert = el('p', {className: 'nb-status nb-alert', attrs: {role: 'alert'}});
    const submit = el('button', {type: 'submit', className: 'nb-send', textContent: 'Abschicken'});
    const back = el('button', {type: 'button', className: 'nb-back', textContent: 'Zurück'});
    const privacy = el('p', {className: 'nb-privacy'}, 'Die Angaben werden nur zur Beantwortung der Nachricht verwendet. ', el('a', {href: DATENSCHUTZ_URL, target: '_blank', rel: 'noopener', textContent: 'Datenschutz'}));
    const form = el('form', {className: 'nb-form', noValidate: true, attrs: {'aria-labelledby': 'nb-title'}},
      el('h2', {id: 'nb-title', className: 'nb-title', textContent: 'Schreib mir'}),
      field('name', 'Name', name), field('email', 'E-Mail', mail), field('message', 'Nachricht', text, ['nb-count']), count, hp,
      el('div', {className: 'nb-actions'}, submit, back), privacy, status, alert);
    const done = el('div', {className: 'nb-done', hidden: true, attrs: {tabindex: '-1'}},
      el('h2', {className: 'nb-title', textContent: MESSAGES.sent}), el('p', {className: 'nb-demo', hidden: true, textContent: DEMO_NOTE}),
      el('button', {type: 'button', className: 'nb-back', textContent: 'Zurück'}));
    root = el('section', {className: 'nb-sheet', attrs: {'aria-label': 'Kontaktformular im Notizbuch'}}, form, done);
    Object.assign(f, {form, submit, back, status, alert, count, done, hp: hp.querySelector('input')});
    const sync = () => { f.count.textContent = `${Math.max(0, remaining(text.value))} Zeichen übrig`; };
    text.addEventListener('input', sync); sync();
    for (const key of ['name', 'email', 'message']) f[key].control.addEventListener('input', () => { if (!f[key].err.hidden) show({...state.errors, [key]: undefined}); });
    for (const c of [name, mail, text]) c.addEventListener('focus', () => setTimeout(() => c.scrollIntoView?.({block: 'center', behavior: 'auto'}), 250));
    back.addEventListener('click', close); done.querySelector('button').addEventListener('click', close);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const fields = {name: name.value, email: mail.value, message: text.value};
      state = contactStep(state, {type: 'submit', fields});
      show(state.errors);
      if (state.status === 'editing') { f[state.firstError]?.control.focus(); return; }
      if (state.status !== 'sending') return;
      f.submit.disabled = true; f.form.setAttribute('aria-busy', 'true'); setStatus('info', 'Wird gesendet …');
      const result = await client.send(validate(fields).values, {website: f.hp.value, elapsedMs: Math.round(performance.now() - openedAt)});
      state = contactStep(state, {type: 'result', result});
      f.submit.disabled = false; f.form.removeAttribute('aria-busy');
      if (state.status === 'sent') {
        for (const c of [name, mail, text]) c.value = '';
        sync(); setStatus('none');
        f.form.hidden = true; f.done.hidden = false; f.done.querySelector('.nb-demo').hidden = !state.demo;
        f.done.focus();
      } else {
        setStatus('error', state.message);
        state = contactStep(state, {type: 'edit'});
      }
    });
    return root;
  }

  function setStatus(kind, text) {
    const r = statusRegions(kind, text);
    f.status.textContent = r.status; f.alert.textContent = r.alert;
  }

  function show(errors) {
    for (const key of ['name', 'email', 'message']) {
      const msg = errors?.[key], {control, err} = f[key];
      err.hidden = !msg; err.textContent = msg ?? '';
      if (msg) control.setAttribute('aria-invalid', 'true'); else control.removeAttribute('aria-invalid');
    }
  }

  return {
    id: 'contact', title: 'Kontakt', kicker: 'AM NOTIZBUCH', device: true, canvas: null, build,
    onTexture: () => {},
    enter() {
      openedAt = performance.now(); setStatus('none');
      if (state.status === 'sent' || !f.done.hidden) { state = initialContact(); f.done.hidden = true; f.form.hidden = false; }
    },
    focusFirst: () => (f.form.hidden ? f.done : f.name.control).focus({preventScroll: true}),
    handleEscape: () => false,
    onClose() { setStatus('none'); },
    get client() { return client; },
  };
}
