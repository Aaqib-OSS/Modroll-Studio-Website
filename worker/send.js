import { SENDER_EMAIL, STUDIO_EMAIL } from './config.js';
import { errorLabel } from './errors.js';
import { clientKey, underDailySends } from './limit.js';
import { readSend } from './request.js';

function reply(status, body) {
  return Response.json(body, { status });
}

export function emailText({ question, mod }, now) {
  return `A player sent a question Ask couldn't answer from the docs.\n\nQuestion: ${question}\nMod: ${mod ?? 'none'}\nDate: ${now.toISOString().slice(0, 10)}\n`;
}

// Unlike asking, a send has no backstop if the daily count fails, so a KV error sends nothing.
export async function handleSendQuestion(request, env, now = new Date()) {
  if (request.method !== 'POST') return reply(405, { status: 'invalid' });
  try {
    const ip = clientKey(request.headers.get('CF-Connecting-IP'));
    const { success } = await env.ASK_LIMITER.limit({ key: ip });
    if (!success) return reply(429, { status: 'busy' });
    const send = await readSend(request);
    if (!send) return reply(400, { status: 'invalid' });
    if (!(await underDailySends(env.STATE, ip, now))) return reply(429, { status: 'limit' });
    await env.EMAIL.send({ from: SENDER_EMAIL, to: STUDIO_EMAIL, subject: "Ask couldn't answer a question", text: emailText(send, now) });
    return reply(200, { status: 'sent' });
  } catch (error) {
    console.error('send failed:', errorLabel(error));
    return reply(503, { status: 'busy' });
  }
}
