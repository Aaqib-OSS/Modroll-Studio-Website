import { EMBEDDING_MODEL, TEXT_MODEL, TOP_K } from './config.js';
import { readAsk } from './request.js';
import { buildMessages, embedQuery, parseAnswer, pickPassages } from './answer.js';
import { underDailyLimit } from './limit.js';

function reply(status, body) {
  return Response.json(body, { status });
}

// Workers AI errors can quote their input, so only an error's name and code are logged.
function errorLabel(error) {
  return [error?.name, error?.message?.match(/\d{4,}/)?.[0]].filter(Boolean).join(' ');
}

// Never log the question or the history: players' questions are not stored anywhere.
export async function handleAsk(request, env) {
  if (request.method !== 'POST') return reply(405, { status: 'invalid' });
  try {
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.ASK_LIMITER.limit({ key: ip });
    if (!success) return reply(429, { status: 'busy' });
    const ask = await readAsk(request);
    if (!ask) return reply(400, { status: 'invalid' });
    const allowed = await underDailyLimit(env.STATE, ip).catch((error) => {
      console.error('daily limit failed:', errorLabel(error));
      return true;
    });
    if (!allowed) return reply(429, { status: 'limit' });

    const { data } = await env.AI.run(EMBEDDING_MODEL, { text: [embedQuery(ask.question, ask.history)] });
    const { matches } = await env.VECTORIZE.query(data[0], { topK: TOP_K, returnMetadata: 'all' });
    const passages = pickPassages(matches, ask.mod);
    if (passages.length === 0) return reply(200, { status: 'not_found' });
    const { response } = await env.AI.run(TEXT_MODEL, { messages: buildMessages(passages, ask.history, ask.question), max_tokens: 400 });
    return reply(200, parseAnswer(response ?? '', passages));
  } catch (error) {
    console.error('ask failed:', errorLabel(error));
    return reply(503, { status: 'busy' });
  }
}
