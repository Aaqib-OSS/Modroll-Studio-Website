import { MAX_BODY, MAX_HISTORY, MAX_HISTORY_TEXT, MAX_QUESTION } from './config.js';

function isMessage(message) {
  return (message?.role === 'user' || message?.role === 'assistant') && typeof message.content === 'string';
}

function questionOf(body) {
  if (typeof body?.question !== 'string') return null;
  const question = body.question.trim();
  return question && question.length <= MAX_QUESTION ? question : null;
}

function modOf(body) {
  return typeof body.mod === 'string' && /^[a-z0-9-]{1,40}$/.test(body.mod) ? body.mod : null;
}

export function parseAskBody(body) {
  const question = questionOf(body);
  if (!question) return null;
  const history = body.history ?? [];
  if (!Array.isArray(history) || !history.every(isMessage)) return null;
  return {
    question,
    history: history.slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content: content.slice(0, MAX_HISTORY_TEXT) })),
    mod: modOf(body),
  };
}

export function parseSendBody(body) {
  const question = questionOf(body);
  return question ? { question, mod: modOf(body) } : null;
}

// Reads at most max bytes, so a missing or lying Content-Length can't make us buffer a huge body.
async function readCapped(stream, max) {
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    size += next.value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(next.value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

// Requiring JSON makes a browser on another site ask first, and with no CORS headers it never sends the question.
export async function readJson(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return null;
  if (Number(request.headers.get('Content-Length')) > MAX_BODY || !request.body) return null;
  const text = await readCapped(request.body, MAX_BODY);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function readAsk(request) {
  return parseAskBody(await readJson(request));
}

export async function readSend(request) {
  return parseSendBody(await readJson(request));
}
