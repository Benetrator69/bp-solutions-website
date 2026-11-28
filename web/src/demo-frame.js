// Gemeinsamer Anschluss der App-Demos (W5 Handy, W10 Browser): Vorabprüfung und iframe nach dem Einbettungs-Vertrag
// kein sandbox, title, referrerpolicy no-referrer, erst beim Öffnen laden.
import {demoReachable} from './phone-logic.js';

export const CHECK_MS = 8000, LOAD_MS = 12000;

// Liegt unter der Adresse wirklich eine eigene HTML-Seite? (ohne Cookies, ohne Cache; Rückfall auf die Startseite zählt nicht)
export async function checkDemo(url, {signal, timeoutMs = CHECK_MS, fetchFn = globalThis.fetch} = {}) {
  const abort = new AbortController();
  const stop = () => abort.abort();
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, timeoutMs);
  try {
    const res = await fetchFn(url, {credentials: 'omit', cache: 'no-store', signal: abort.signal});
    const body = res.status === 200 ? await res.text() : '';
    return demoReachable({status: res.status, contentType: res.headers.get('content-type') ?? '', body});
  } catch { return false; } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
}

export function demoFrame({url, title, width, height, className}) {
  const frame = document.createElement('iframe');
  for (const [k, v] of Object.entries({title, loading: 'lazy', referrerpolicy: 'no-referrer', ...(width ? {width} : {}), ...(height ? {height} : {})})) frame.setAttribute(k, v);
  if (className) frame.className = className;
  frame.src = url;
  return frame;
}

// Esc in der Demo (nur bei gleicher Herkunft erreichbar), wenn die Demo Esc nicht selbst verbraucht.
export function onFrameEscape(frame, fn) {
  try {
    frame.contentWindow.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); fn(); } });
  } catch { /* andere Herkunft: Knöpfe außerhalb des iframes bleiben erreichbar */ }
}

export function unloadFrame(frame) {
  if (!frame) return;
  frame.src = 'about:blank'; frame.remove();
}
