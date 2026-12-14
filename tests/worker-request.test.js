import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAskBody } from '../worker/request.js';

test('parseAskBody rejects malformed bodies', () => {
  for (const body of [null, 'How?', {}, { question: 42 }, { question: '   ' }, { question: 'a'.repeat(501) },
    { question: 'Hi', history: 'nope' }, { question: 'Hi', history: [{ role: 'system', content: 'x' }] },
    { question: 'Hi', history: [{ role: 'user', content: 7 }] }, { question: 'Hi', history: [null] }]) {
    assert.equal(parseAskBody(body), null, JSON.stringify(body));
  }
});

test('parseAskBody keeps what it needs', () => {
  assert.deepEqual(parseAskBody({ question: ' How do I rest? ', mod: 'checks' }), { question: 'How do I rest?', history: [], mod: 'checks' });
  assert.equal(parseAskBody({ question: 'a'.repeat(500) }).question.length, 500);
  assert.equal(parseAskBody({ question: 'Hi', mod: '../x' }).mod, null);
  assert.equal(parseAskBody({ question: 'Hi', mod: 7 }).mod, null);
  const history = Array.from({ length: 8 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `${i}${'x'.repeat(1200)}` }));
  const parsed = parseAskBody({ question: 'Hi', history });
  assert.equal(parsed.history.length, 6);
  assert.equal(parsed.history[0].content[0], '2');
  assert.equal(parsed.history[0].content.length, 1000);
  assert.deepEqual(Object.keys(parsed.history[0]), ['role', 'content']);
});
