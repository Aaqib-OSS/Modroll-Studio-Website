import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleAsk } from '../worker/ask.js';
import { DAILY_QUESTIONS, EMBEDDING_MODEL, MAX_BODY, TEXT_MODEL } from '../worker/config.js';
import worker from '../worker/index.js';

const rests = { id: 'checks/rests/1', mod: 'checks', modName: 'Checks', doc: 'rests', title: 'Hit Dice and rests', section: 'Short rest', url: '/mods/checks/docs/rests#short-rest', text: '## Short rest\n\nUse a lit campfire.', hash: 'a' };
const ctx = { waitUntil(promise) { promise.catch(() => {}); } };

function fakeEnv({ matches = [], answer = '', limited = false, limiterThrows, aiThrows, vectorizeThrows, kvFails = false }) {
  const calls = { ai: [], query: [], limit: [], assets: [] };
  const store = new Map();
  return {
    calls,
    ASK_LIMITER: {
      async limit(options) {
        calls.limit.push(options);
        if (limiterThrows) throw limiterThrows;
        return { success: !limited };
      },
    },
    STATE: {
      async get(key) { if (kvFails) throw new Error('KV down'); return store.get(key) ?? null; },
      async put(key, value) { if (kvFails) throw new Error('KV down'); store.set(key, value); },
    },
    AI: {
      async run(model, input) {
        calls.ai.push([model, input]);
        if (aiThrows) throw aiThrows;
        return model === EMBEDDING_MODEL ? { data: [[0.1, 0.2]] } : { response: answer };
      },
    },
    VECTORIZE: {
      async query(vector, options) {
        calls.query.push([vector, options]);
        if (vectorizeThrows) throw vectorizeThrows;
        return { matches };
      },
    },
    ASSETS: {
      async fetch(request) { calls.assets.push(request); return new Response('page'); },
    },
  };
}

function post(body, headers = {}) {
  return new Request('https://modroll.studio/api/ask', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': '203.0.113.7', 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('answers with sources', async () => {
  const env = fakeEnv({ matches: [{ id: 'r', score: 0.8, metadata: rests }], answer: 'Sit by a lit campfire [1].' });
  const res = await handleAsk(post({ question: 'How do I take a short rest?', mod: 'checks' }), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'answer', answer: 'Sit by a lit campfire.', sources: [{ title: 'Checks › Hit Dice and rests › Short rest', url: rests.url }] });
  assert.deepEqual(env.calls.limit, [{ key: '203.0.113.7' }]);
  assert.deepEqual(env.calls.ai[0], [EMBEDDING_MODEL, { text: ['How do I take a short rest?'] }]);
  assert.deepEqual(env.calls.query[0], [[0.1, 0.2], { topK: 10, returnMetadata: 'all' }]);
  assert.equal(env.calls.ai[1][0], TEXT_MODEL);
  assert.equal(env.calls.ai[1][1].max_tokens, 400);
});

test('refuses before any AI call', async () => {
  const limited = fakeEnv({ limited: true });
  assert.equal((await handleAsk(post({ question: 'Hi' }), limited)).status, 429);
  const env = fakeEnv({});
  assert.equal((await handleAsk(new Request('https://modroll.studio/api/ask'), env)).status, 405);
  assert.equal((await handleAsk(post('not json'), env)).status, 400);
  assert.equal((await handleAsk(post({ question: '' }), env)).status, 400);
  assert.equal((await handleAsk(post({ question: 'Hi' }, { 'Content-Type': 'text/plain' }), env)).status, 400);
  assert.equal((await handleAsk(post({ question: 'Hi' }, { 'Content-Length': String(MAX_BODY + 1) }), env)).status, 400);
  assert.equal(limited.calls.ai.length + env.calls.ai.length, 0);
});

test('a body over the cap with no Content-Length is rejected before any AI call', async () => {
  const env = fakeEnv({ matches: [{ id: 'r', score: 0.8, metadata: rests }], answer: 'Sit [1].' });
  const bytes = new TextEncoder().encode(`${JSON.stringify({ question: 'Hi' })}${' '.repeat(MAX_BODY)}`);
  const body = new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } });
  const request = new Request('https://modroll.studio/api/ask', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': '203.0.113.7', 'Content-Type': 'application/json' },
    body,
    duplex: 'half',
  });
  assert.equal((await handleAsk(request, env)).status, 400);
  assert.equal(env.calls.ai.length, 0);
});

test('nothing close enough skips the text model', async () => {
  const env = fakeEnv({ matches: [{ id: 'r', score: 0.4, metadata: rests }] });
  assert.deepEqual(await (await handleAsk(post({ question: 'How do I tame a dragon?' }), env)).json(), { status: 'not_found' });
  assert.equal(env.calls.ai.length, 1);
});

test('AI and Vectorize failures are busy and never log the question', async (t) => {
  const logged = [];
  for (const method of ['log', 'error', 'warn', 'info']) t.mock.method(console, method, (...args) => logged.push(args.join(' ')));
  for (const env of [fakeEnv({ aiThrows: new Error('4006: "How do I take a short rest?" used up your daily free allocation') }), fakeEnv({ vectorizeThrows: new Error('down') })]) {
    const res = await handleAsk(post({ question: 'How do I take a short rest?' }), env);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { status: 'busy' });
  }
  assert.equal(logged.length, 2);
  assert.ok(logged.every((line) => !line.includes('short rest') && !line.includes('allocation')));
  assert.ok(logged[0].includes('4006'));
});

test('a failing rate limiter is busy', async () => {
  const res = await handleAsk(post({ question: 'Hi' }), fakeEnv({ limiterThrows: new Error('limiter down') }));
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { status: 'busy' });
});

test('past the daily questions a player gets limit, before any AI call', async () => {
  const env = fakeEnv({ matches: [{ id: 'r', score: 0.8, metadata: rests }], answer: 'Sit [1].' });
  for (let i = 0; i < DAILY_QUESTIONS; i++) assert.equal((await handleAsk(post({ question: 'Rest?' }), env)).status, 200);
  const calls = env.calls.ai.length;
  const res = await handleAsk(post({ question: 'Rest?' }), env);
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { status: 'limit' });
  assert.equal(env.calls.ai.length, calls);
  assert.equal((await handleAsk(post({ question: 'Rest?' }, { 'CF-Connecting-IP': '198.51.100.2' }), env)).status, 200);
});

test('a failing daily count still answers', async (t) => {
  const logged = [];
  t.mock.method(console, 'error', (...args) => logged.push(args.join(' ')));
  const env = fakeEnv({ matches: [{ id: 'r', score: 0.8, metadata: rests }], answer: 'Sit [1].', kvFails: true });
  assert.equal((await handleAsk(post({ question: 'How do I take a short rest?' }), env)).status, 200);
  assert.equal(logged.length, 1);
  assert.ok(!logged[0].includes('short rest'));
});

test('routing', async () => {
  const env = fakeEnv({});
  const other = await worker.fetch(new Request('https://modroll.studio/api/other'), env, ctx);
  assert.equal(other.status, 404);
  assert.deepEqual(await other.json(), { status: 'invalid' });
  await worker.fetch(new Request('https://modroll.studio/'), env, ctx);
  assert.equal(env.calls.assets.length, 1);
});

test('scheduled syncs the index in the background', () => {
  const waited = [];
  worker.scheduled({}, fakeEnv({}), { waitUntil(promise) { waited.push(promise); promise.catch(() => {}); } });
  assert.equal(waited.length, 1);
});
