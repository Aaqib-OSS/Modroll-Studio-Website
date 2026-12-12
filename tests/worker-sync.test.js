import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMBEDDING_MODEL } from '../worker/config.js';
import { embedText, planSync, syncIndex } from '../worker/sync.js';

function chunk(i) {
  return { id: `checks/rests/${i}`, mod: 'checks', modName: 'Checks', doc: 'rests', title: 'Hit Dice and rests', section: 'Short rest', url: '/mods/checks/docs/rests#short-rest', text: `Text ${i}`, hash: `h${i}` };
}

function fakeEnv(count, { aiWorks = Infinity, state = {} } = {}) {
  const calls = { fetched: [], ai: [], upserted: [], deleted: [], put: [] };
  const store = new Map(Object.entries(state));
  const env = {
    calls,
    aiWorks,
    VECTORIZE_INDEX: 'test-index',
    ASSETS: {
      async fetch(url) {
        calls.fetched.push(url);
        return Response.json(Array.from({ length: count }, (_, i) => chunk(i)));
      },
    },
    AI: {
      async run(model, input) {
        calls.ai.push([model, input]);
        if (calls.ai.length > env.aiWorks) throw new Error('AI down');
        return { data: input.text.map(() => [0.1, 0.2]) };
      },
    },
    VECTORIZE: {
      async upsert(vectors) { calls.upserted.push(...vectors); },
      async deleteByIds(ids) { calls.deleted.push(ids); },
    },
    STATE: {
      async get(key) { return store.get(key) ?? null; },
      async put(key, value) { calls.put.push([key, value]); store.set(key, value); },
    },
  };
  return env;
}

test('embedText', () => {
  assert.equal(embedText(chunk(1)), 'Checks › Hit Dice and rests › Short rest\nText 1');
});

test('planSync', () => {
  const a = { id: 'a', hash: '1' }, b = { id: 'b', hash: '2' }, c = { id: 'c', hash: '3' };
  const plan = planSync([a, b, c], { a: '1', b: 'old', gone: '9' });
  assert.deepEqual(plan.upsert.map((x) => x.id), ['b', 'c']);
  assert.deepEqual(plan.remove, ['gone']);
});

test('syncIndex embeds in batches and remembers what it indexed', async () => {
  const env = fakeEnv(120);
  assert.deepEqual(await syncIndex(env), { upserted: 120, removed: 0 });
  assert.deepEqual(env.calls.fetched, ['https://modroll.studio/docs-chunks.json']);
  assert.equal(env.calls.ai.length, 3);
  assert.ok(env.calls.ai.every(([model, input]) => model === EMBEDDING_MODEL && input.text.length <= 50));
  assert.equal(env.calls.ai[0][1].text[1], embedText(chunk(1)));
  assert.equal(env.calls.upserted.length, 120);
  assert.deepEqual(env.calls.upserted[1], { id: 'checks/rests/1', values: [0.1, 0.2], metadata: chunk(1) });
  assert.deepEqual(env.calls.put.map(([key]) => key), ['indexed:test-index']);
  assert.deepEqual(await syncIndex(env), { upserted: 0, removed: 0 });
  assert.equal(env.calls.ai.length, 3);
  assert.equal(env.calls.put.length, 1);
});

test('syncIndex removes chunks that are gone in batches of 100', async () => {
  const state = { 'indexed:test-index': JSON.stringify(Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`old/${i}`, 'x']))) };
  const env = fakeEnv(0, { state });
  assert.deepEqual(await syncIndex(env), { upserted: 0, removed: 150 });
  assert.deepEqual(env.calls.deleted.map((ids) => ids.length), [100, 50]);
  assert.deepEqual(env.calls.put, [['indexed:test-index', '{}']]);
});

test('syncIndex saves nothing when embedding fails', async () => {
  const env = fakeEnv(10, { aiWorks: 0 });
  await assert.rejects(syncIndex(env));
  assert.equal(env.calls.put.length, 0);
});

test('syncIndex keeps what it indexed before a batch failed', async () => {
  const env = fakeEnv(120, { aiWorks: 1 });
  await assert.rejects(syncIndex(env));
  assert.equal(Object.keys(JSON.parse(env.calls.put.at(-1)[1])).length, 50);
  env.aiWorks = Infinity;
  assert.deepEqual(await syncIndex(env), { upserted: 70, removed: 0 });
  assert.equal(env.calls.ai.length, 4);
  assert.equal(env.calls.ai[2][1].text[0], embedText(chunk(50)));
  assert.equal(Object.keys(JSON.parse(env.calls.put.at(-1)[1])).length, 120);
});
