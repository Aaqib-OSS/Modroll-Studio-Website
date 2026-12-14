import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleSendQuestion } from '../worker/send.js';
import { DAILY_SENDS, MAX_BODY, MAX_QUESTION } from '../worker/config.js';
import worker from '../worker/index.js';

const ctx = { waitUntil(promise) { promise.catch(() => {}); } };
const noon = new Date('2026-12-13T12:00:00Z');

function fakeEnv({ limited = false, kvFails = false, emailThrows }) {
  const store = new Map();
  return {
    ASK_LIMITER: {
      async limit() { return { success: !limited }; },
    },
    STATE: {
      async get(key) { if (kvFails) throw new Error('KV down'); return store.get(key) ?? null; },
      async put(key, value) { if (kvFails) throw new Error('KV down'); store.set(key, value); },
    },
    EMAIL: {
      sent: [],
      async send(message) {
        if (emailThrows) throw emailThrows;
        this.sent.push(message);
        return { messageId: 'm' };
      },
    },
  };
}

function post(body, headers = {}) {
  return new Request('https://modroll.studio/api/send-question', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': '203.0.113.7', 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('emails only the question, the mod and the date', async () => {
  const env = fakeEnv({});
  const res = await handleSendQuestion(post({ question: ' Can I ride the Horseman? ', mod: 'headless-horseman', history: [{ role: 'user', content: 'earlier' }] }), env, noon);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'sent' });
  assert.deepEqual(env.EMAIL.sent, [{
    from: 'ask@modroll.studio',
    to: 'hello@modroll.studio',
    subject: "Ask couldn't answer a question",
    text: 'A player sent a question Ask couldn\'t answer from the docs.\n\nQuestion: Can I ride the Horseman?\nMod: headless-horseman\nDate: 2026-12-13\n',
  }]);
});

test('a question asked outside a mod page says so', async () => {
  const env = fakeEnv({});
  await handleSendQuestion(post({ question: 'Is there a Discord?', mod: 'Not A Slug!' }), env, noon);
  assert.match(env.EMAIL.sent[0].text, /\nMod: none\n/);
});

test('a player sends at most DAILY_SENDS a day', async () => {
  const env = fakeEnv({});
  for (let i = 0; i < DAILY_SENDS; i++) assert.equal((await handleSendQuestion(post({ question: `Q${i}` }), env, noon)).status, 200);
  const res = await handleSendQuestion(post({ question: 'One more' }), env, noon);
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { status: 'limit' });
  assert.equal(env.EMAIL.sent.length, DAILY_SENDS);
  assert.equal((await handleSendQuestion(post({ question: 'Hi' }, { 'CF-Connecting-IP': '198.51.100.2' }), env, noon)).status, 200);
});

test('refuses a bad request before sending', async () => {
  const env = fakeEnv({});
  assert.equal((await handleSendQuestion(new Request('https://modroll.studio/api/send-question'), env)).status, 405);
  assert.equal((await handleSendQuestion(post('not json'), env)).status, 400);
  assert.equal((await handleSendQuestion(post({ question: '' }), env)).status, 400);
  assert.equal((await handleSendQuestion(post({ question: 'x'.repeat(MAX_QUESTION + 1) }), env)).status, 400);
  assert.equal((await handleSendQuestion(post({ question: 'Hi' }, { 'Content-Type': 'text/plain' }), env)).status, 400);
  assert.equal((await handleSendQuestion(post({ question: 'Hi' }, { 'Content-Length': String(MAX_BODY + 1) }), env)).status, 400);
  const limited = fakeEnv({ limited: true });
  const res = await handleSendQuestion(post({ question: 'Hi' }), limited);
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { status: 'busy' });
  assert.equal(env.EMAIL.sent.length + limited.EMAIL.sent.length, 0);
});

test('a KV failure sends nothing', async () => {
  const env = fakeEnv({ kvFails: true });
  const res = await handleSendQuestion(post({ question: 'Hi' }), env);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { status: 'busy' });
  assert.equal(env.EMAIL.sent.length, 0);
});

test('an email failure is busy and logs no question', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const env = fakeEnv({ emailThrows: Object.assign(new Error('could not deliver "Can I ride the Horseman?" 12345'), { code: 'E_DELIVERY_FAILED' }) });
  const res = await handleSendQuestion(post({ question: 'Can I ride the Horseman?' }), env);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { status: 'busy' });
  const text = logged.mock.calls.flatMap((call) => call.arguments).join(' ');
  assert.match(text, /E_DELIVERY_FAILED/);
  assert.doesNotMatch(text, /Horseman/);
  assert.doesNotMatch(text, /12345/);
});

test('the Worker routes /api/send-question', async () => {
  const env = fakeEnv({});
  const res = await worker.fetch(post({ question: 'Hi' }), env, ctx);
  assert.deepEqual(await res.json(), { status: 'sent' });
});
