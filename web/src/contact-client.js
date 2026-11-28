// Zustellung des Kontaktformulars an den Endpunkt der eigenen Seite (Vorbild: chat-client.js).
// Kein Schlüssel, kein fremder Host: der Endpunkt muss auf derselben Herkunft liegen. Es gibt genau einen POST je Absenden.
import {sameOrigin} from './chat-logic.js';
import {FALLBACK_MAIL} from './contact-logic.js';

export const CONTACT_TIMEOUT_MS = 15000;
export const DEMO_NOTE = 'Vorführmodus: Es wurde nichts gesendet.';

const fail = (kind, message) => ({ok: false, kind, message});
const ADDRESS = ` Bitte stattdessen an ${FALLBACK_MAIL} schreiben.`;
const FAILURES = {
  invalid: () => fail('invalid', 'Der Server hat die Angaben nicht angenommen. Bitte die Eingaben prüfen.'),
  limit: () => fail('limit', `Zu viele Nachrichten in kurzer Zeit. Bitte später noch einmal versuchen oder an ${FALLBACK_MAIL} schreiben.`),
  unavailable: () => fail('unavailable', `Das Formular ist gerade nicht erreichbar.${ADDRESS}`),
  server: () => fail('server', `Die Nachricht konnte nicht zugestellt werden.${ADDRESS}`),
  network: () => fail('network', `Es besteht keine Verbindung zum Server.${ADDRESS}`),
  timeout: () => fail('timeout', `Der Server antwortet nicht rechtzeitig.${ADDRESS}`),
};

function mapStatus(status) {
  if (status === 400 || status === 422) return 'invalid';
  if (status === 429) return 'limit';
  if (status === 404 || status === 405) return 'unavailable';
  return 'server';
}

export function createContactClient({endpoint = 'api/public/contact/', base, mode = 'live', fetchFn = globalThis.fetch, timeoutMs = CONTACT_TIMEOUT_MS} = {}) {
  if (!sameOrigin(endpoint, base)) throw new Error('Der Kontakt-Endpunkt muss auf der eigenen Seite liegen.');
  const url = new URL(endpoint, base).href;
  let current = mode;
  const demo = () => { current = 'demo'; return {ok: true, demo: true}; };

  // fields: {name, email, message}; extra: {website (Honigtopf, bleibt leer), elapsedMs (Zeit seit dem Öffnen)}
  async function send(fields, {website = '', elapsedMs = 0} = {}) {
    if (current === 'demo') return demo();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const auto = current === 'auto';
    try {
      const response = await fetchFn(url, {
        method: 'POST', credentials: 'same-origin', signal: controller.signal,
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name: fields.name, email: fields.email, message: fields.message, website, elapsed: elapsedMs}),
      });
      if (response.status !== 200) {
        const kind = mapStatus(response.status);
        return auto && kind === 'unavailable' ? demo() : FAILURES[kind]();
      }
      const data = await response.json().catch(() => null);
      if (data?.ok === true) return {ok: true};
      return auto && data === null ? demo() : FAILURES.server();   // Entwicklungsserver liefert für unbekannte Pfade oft eine HTML-Seite
    } catch (error) {
      if (error?.name === 'AbortError') return FAILURES.timeout();
      return auto ? demo() : FAILURES.network();
    } finally {
      clearTimeout(timer);
    }
  }
  return {send, get mode() { return current; }, url};
}
