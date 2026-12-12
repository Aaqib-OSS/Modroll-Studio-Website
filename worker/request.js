import { MAX_BODY, MAX_HISTORY, MAX_HISTORY_TEXT, MAX_QUESTION } from './config.js';

function isMessage(message) {
  return (message?.role === 'user' || message?.role === 'assistant') && typeof message.content === 'string';
}

export function parseAskBody(body) {
  if (typeof body?.question !== 'string') return null;
  const question = body.question.trim();
  if (!question || question.length > MAX_QUESTION) return null;
  const history = body.history ?? [];
  if (!Array.isArray(history) || !history.every(isMessage)) return null;
  return {
    question,
    history: history.slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content: content.slice(0, MAX_HISTORY_TEXT) })),
    mod: typeof body.mod === 'string' && /^[a-z0-9-]{1,40}$/.test(body.mod) ? body.mod : null,
  };
}

// Requiring JSON makes a browser on another site ask first, and with no CORS headers it never sends the question.
export async function readAsk(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return null;
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return null;
  return parseAskBody(await request.json().catch(() => null));
}
