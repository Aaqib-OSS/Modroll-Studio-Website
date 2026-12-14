import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askQuestion, sendQuestion } from '../src/components/AskWidget/ask.js';
import { SEND_OFFER, fallbackMessage, modFromPath, sendResultText } from '../src/components/AskWidget/messages.js';

const checks = { slug: 'checks', name: 'Checks', repo: 'https://github.com/modrollstudio/Checks' };

test('fallback messages', () => {
  assert.deepEqual(fallbackMessage('not_found', checks), {
    text: "I couldn't find that in our docs.",
    links: [{ label: 'Email hello@modroll.studio', href: 'mailto:hello@modroll.studio' }, { label: 'Open an issue on GitHub', href: 'https://github.com/modrollstudio/Checks/issues/new' }],
  });
  assert.deepEqual(fallbackMessage('busy', null), { text: "I'm busy right now. Try again in a minute.", links: [{ label: 'Email hello@modroll.studio', href: 'mailto:hello@modroll.studio' }] });
  assert.deepEqual(fallbackMessage('busy', { slug: 'treasury', name: 'Treasury' }).links.length, 1);
  assert.deepEqual(fallbackMessage('invalid', checks), { text: 'Keep your question under 500 characters.', links: [] });
  assert.deepEqual(fallbackMessage('limit', checks), {
    text: "You've asked a lot today. Try again tomorrow.",
    links: [{ label: 'Email hello@modroll.studio', href: 'mailto:hello@modroll.studio' }, { label: 'Open an issue on GitHub', href: 'https://github.com/modrollstudio/Checks/issues/new' }],
  });
});

test('modFromPath', () => {
  assert.equal(modFromPath('/mods/checks/docs/rests', [checks]), checks);
  assert.equal(modFromPath('/mods/checks', [checks]), checks);
  assert.equal(modFromPath('/', [checks]), null);
  assert.equal(modFromPath('/mods/nope', [checks]), null);
  assert.equal(modFromPath('/mods/checksum', [checks]), null);
});

test('askQuestion', async (t) => {
  const sent = [];
  const reply = (body, status = 200) => async (url, init) => (sent.push([url, init]), new Response(body, { status }));
  t.mock.method(globalThis, 'fetch', reply(JSON.stringify({ status: 'answer', answer: 'Sit.', sources: [] })));
  assert.deepEqual(await askQuestion({ question: 'Rest?', history: [], mod: 'checks' }), { status: 'answer', answer: 'Sit.', sources: [] });
  assert.equal(sent[0][0], '/api/ask');
  assert.equal(sent[0][1].method, 'POST');
  assert.equal(sent[0][1].headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(sent[0][1].body), { question: 'Rest?', history: [], mod: 'checks' });
  globalThis.fetch.mock.mockImplementation(reply(JSON.stringify({ status: 'busy' }), 503));
  assert.deepEqual(await askQuestion({ question: 'Rest?', history: [], mod: null }), { status: 'busy' });
  globalThis.fetch.mock.mockImplementation(reply(JSON.stringify({ status: 'limit' }), 429));
  assert.deepEqual(await askQuestion({ question: 'Rest?', history: [], mod: null }), { status: 'limit' });
  globalThis.fetch.mock.mockImplementation(reply(JSON.stringify({ status: 'not_found' })));
  assert.deepEqual(await askQuestion({ question: 'Rest?', history: [], mod: null }), { status: 'not_found' });
  globalThis.fetch.mock.mockImplementation(reply('<html>'));
  assert.deepEqual(await askQuestion({ question: 'Rest?', history: [], mod: null }), { status: 'busy' });
  globalThis.fetch.mock.mockImplementation(reply(JSON.stringify({ status: 'answer' })));
  assert.deepEqual(await askQuestion({ question: 'Rest?', history: [], mod: null }), { status: 'busy' });
  globalThis.fetch.mock.mockImplementation(async () => { throw new TypeError('offline'); });
  assert.deepEqual(await askQuestion({ question: 'Rest?', history: [], mod: null }), { status: 'busy' });
});

test('sendQuestion', async (t) => {
  const sent = [];
  const reply = (body, status = 200) => async (url, init) => (sent.push([url, init]), new Response(body, { status }));
  t.mock.method(globalThis, 'fetch', reply(JSON.stringify({ status: 'sent' })));
  assert.deepEqual(await sendQuestion({ question: 'Dragons?', mod: 'checks' }), { status: 'sent' });
  assert.equal(sent[0][0], '/api/send-question');
  assert.equal(sent[0][1].method, 'POST');
  assert.equal(sent[0][1].headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(sent[0][1].body), { question: 'Dragons?', mod: 'checks' });
  for (const status of ['limit', 'invalid', 'busy']) {
    globalThis.fetch.mock.mockImplementation(reply(JSON.stringify({ status }), 429));
    assert.deepEqual(await sendQuestion({ question: 'Dragons?', mod: null }), { status });
  }
  globalThis.fetch.mock.mockImplementation(reply(JSON.stringify({ status: 'answer' })));
  assert.deepEqual(await sendQuestion({ question: 'Dragons?', mod: null }), { status: 'busy' });
  globalThis.fetch.mock.mockImplementation(reply('<html>'));
  assert.deepEqual(await sendQuestion({ question: 'Dragons?', mod: null }), { status: 'busy' });
  globalThis.fetch.mock.mockImplementation(async () => { throw new TypeError('offline'); });
  assert.deepEqual(await sendQuestion({ question: 'Dragons?', mod: null }), { status: 'busy' });
});

test('send texts', () => {
  assert.equal(SEND_OFFER, "Should I send this question to the studio so we can add it to the docs? Only the question is sent, so we can't reply.");
  assert.equal(sendResultText('sent'), 'Sent. Thanks!');
  assert.equal(sendResultText('limit'), "You've sent a lot today. You can still email hello@modroll.studio.");
  assert.equal(sendResultText('busy'), "Couldn't send it. You can email hello@modroll.studio.");
  assert.equal(sendResultText('invalid'), "Couldn't send it. You can email hello@modroll.studio.");
});
