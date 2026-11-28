// Kontaktformular im Notizbuch (W6): Prüfung, Zustände, Meldungen. Reine Logik, getestet in contact-logic.test.js.
// Der Raum bleibt neutral (kein „du“), nur der Chat duzt.
export const FALLBACK_MAIL = 'office@bp-solutions.at';
export const LIMITS = {name: 100, email: 254, message: 2000};

export const MESSAGES = {
  nameRequired: 'Bitte einen Namen angeben.',
  nameLong: `Der Name ist zu lang (höchstens ${LIMITS.name} Zeichen).`,
  nameInvalid: 'Der Name darf keine Zeilenumbrüche oder Steuerzeichen enthalten.',
  emailRequired: 'Bitte eine E-Mail-Adresse angeben.',
  emailLong: `Die E-Mail-Adresse ist zu lang (höchstens ${LIMITS.email} Zeichen).`,
  emailInvalid: 'Bitte eine gültige E-Mail-Adresse angeben, zum Beispiel name@beispiel.at.',
  messageRequired: 'Bitte eine Nachricht schreiben.',
  messageLong: `Die Nachricht ist zu lang (höchstens ${LIMITS.message} Zeichen).`,
  sent: 'Danke. Die Nachricht ist unterwegs.',
};

const CONTROL = /[\u0000-\u001F\u007F]/;
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

export function validate(fields = {}) {
  const values = {name: String(fields.name ?? '').trim(), email: String(fields.email ?? '').trim(), message: String(fields.message ?? '').trim()};
  const errors = {};
  if (!values.name) errors.name = MESSAGES.nameRequired;
  else if (values.name.length > LIMITS.name) errors.name = MESSAGES.nameLong;
  else if (CONTROL.test(values.name)) errors.name = MESSAGES.nameInvalid;
  if (!values.email) errors.email = MESSAGES.emailRequired;
  else if (values.email.length > LIMITS.email) errors.email = MESSAGES.emailLong;
  else if (!EMAIL.test(values.email)) errors.email = MESSAGES.emailInvalid;
  if (!values.message) errors.message = MESSAGES.messageRequired;
  else if (values.message.length > LIMITS.message) errors.message = MESSAGES.messageLong;
  return {ok: Object.keys(errors).length === 0, values, errors};
}

export const remaining = message => LIMITS.message - String(message ?? '').length;

// Zustand: editing → sending → sent | failed (failed → editing über „edit“).
export const initialContact = () => ({status: 'editing', errors: {}, firstError: null, demo: false, message: ''});
const ORDER = ['name', 'email', 'message'];
export function contactStep(state, action) {
  switch (action.type) {
    case 'submit': {
      if (state.status === 'sending') return state;
      const result = validate(action.fields);
      if (!result.ok) return {...state, status: 'editing', errors: result.errors, firstError: ORDER.find(k => result.errors[k]), message: ''};
      return {...state, status: 'sending', errors: {}, firstError: null, message: ''};
    }
    case 'result':
      if (state.status !== 'sending') return state;
      return action.result?.ok ? {...state, status: 'sent', demo: Boolean(action.result.demo), message: MESSAGES.sent}
        : {...state, status: 'failed', message: action.result?.message ?? `Die Nachricht konnte nicht gesendet werden. Bitte an ${FALLBACK_MAIL} schreiben.`};
    case 'edit': return {...state, status: 'editing', message: ''};
    case 'reset': return initialContact();
    default: return state;
  }
}

// Vorführmodus nur im Entwicklungsbau: ?kontakt=demo erzwingt ihn, sonst fällt er bei fehlendem Backend automatisch ein (auto).
export function contactMode({param, dev}) {
  if (!dev) return 'live';
  return param === 'demo' ? 'demo' : 'auto';
}

// Zwei feste Regionen statt Rollenwechsel: Info/Erfolg gehören in role="status", Fehler in role="alert".
// Die jeweils andere wird geleert. kind: 'info' | 'error' | 'none'.
export function statusRegions(kind, text = '') {
  if (kind === 'info') return {status: text, alert: ''};
  if (kind === 'error') return {status: '', alert: text};
  return {status: '', alert: ''};
}
