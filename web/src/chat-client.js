// Anbindung des Retro-Chats an den Endpunkt der bestehenden Seite (static-cms/api/public/chat/).
// Kein Schlüssel und kein direkter Aufruf einer KI-API im Browser: der Server ruft die KI, hier geht nur der Verlauf hin.
import {CHAT_TIMEOUT_MS, mapHttpResult, mapThrown, useDemo, demoReply, sameOrigin} from './chat-logic.js';

export function createChatClient({endpoint = 'api/public/chat/', base, mode = 'live', fetchFn = globalThis.fetch, timeoutMs = CHAT_TIMEOUT_MS} = {}) {
  if (!sameOrigin(endpoint, base)) throw new Error('Der Chat-Endpunkt muss auf der eigenen Seite liegen.');
  const url = new URL(endpoint, base).href;
  let current = mode;
  const demo = question => { current = 'demo'; return {reply: demoReply(question), source: 'demo'}; };

  async function ask(messages, question) {
    if (current === 'demo') return demo(question);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(url, {
        method: 'POST', credentials: 'same-origin', signal: controller.signal,
        headers: {'Content-Type': 'application/json'}, body: JSON.stringify({messages}),
      });
      if (useDemo({mode: current, status: response.status})) return demo(question);
      const data = response.status === 200 ? await response.json().catch(() => null) : null;
      const result = mapHttpResult(response.status, data);
      return result.reply ? {reply: result.reply, source: 'remote'} : result;
    } catch (error) {
      const failed = mapThrown(error);
      if (useDemo({mode: current, failed})) return demo(question);
      return {failed};
    } finally {
      clearTimeout(timer);
    }
  }
  return {ask, get mode() { return current; }, url};
}
