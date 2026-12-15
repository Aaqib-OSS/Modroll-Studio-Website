import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_QUESTIONS, DAILY_SENDS } from '../worker/config.js';
import { clientKey, underDailyLimit, underDailySends } from '../worker/limit.js';

function fakeKv() {
  const store = new Map();
  const puts = [];
  return {
    store,
    puts,
    async get(key) { return store.get(key) ?? null; },
    async put(key, value, options) { puts.push([key, value, options]); store.set(key, value); },
  };
}

test('clientKey collapses IPv6 to its /64 and leaves IPv4 alone', () => {
  assert.equal(clientKey('203.0.113.7'), '203.0.113.7');
  assert.equal(clientKey('2001:db8:1:2:3:4:5:6'), '2001:0db8:0001:0002');
  assert.equal(clientKey('2001:db8::1'), '2001:0db8:0000:0000');
  assert.equal(clientKey('2001:db8:1:2:ffff::1'), '2001:0db8:0001:0002');
  assert.equal(clientKey(null), 'unknown');
});

test('addresses in one IPv6 /64 share a daily count', async () => {
  const kv = fakeKv();
  const noon = new Date('2026-12-11T12:00:00Z');
  for (let i = 0; i < DAILY_QUESTIONS; i++) assert.equal(await underDailyLimit(kv, clientKey(`2001:db8:1:2::${i}`), noon), true);
  assert.equal(await underDailyLimit(kv, clientKey('2001:db8:1:2:ffff::9'), noon), false);
});

test('a player gets DAILY_QUESTIONS questions a UTC day', async () => {
  const kv = fakeKv();
  const noon = new Date('2026-12-11T12:00:00Z');
  for (let i = 0; i < DAILY_QUESTIONS; i++) assert.equal(await underDailyLimit(kv, '203.0.113.7', noon), true);
  assert.equal(await underDailyLimit(kv, '203.0.113.7', noon), false);
  assert.equal(await underDailyLimit(kv, '198.51.100.2', noon), true);
  assert.equal(await underDailyLimit(kv, '203.0.113.7', new Date('2026-12-12T00:01:00Z')), true);
});

test('keeps no IP address, and everything expires when the day ends', async () => {
  const kv = fakeKv();
  await underDailyLimit(kv, '203.0.113.7', new Date('2026-12-11T12:00:00Z'));
  await underDailyLimit(kv, '203.0.113.7', new Date('2026-12-11T23:59:30Z'));
  assert.ok([...kv.store].every(([key, value]) => !key.includes('203.0.113') && !value.includes('203.0.113')));
  assert.deepEqual(kv.puts.map(([, , options]) => options.expiration), [
    Date.UTC(2026, 11, 12) / 1000,
    Date.UTC(2026, 11, 12) / 1000,
    Date.UTC(2026, 11, 11, 23, 59, 30) / 1000 + 60,
  ]);
});

test('a player can send DAILY_SENDS a UTC day, counted apart from asking', async () => {
  const kv = fakeKv();
  const noon = new Date('2026-12-11T12:00:00Z');
  for (let i = 0; i < DAILY_QUESTIONS; i++) await underDailyLimit(kv, '203.0.113.7', noon);
  for (let i = 0; i < DAILY_SENDS; i++) assert.equal(await underDailySends(kv, '203.0.113.7', noon), true);
  assert.equal(await underDailySends(kv, '203.0.113.7', noon), false);
  assert.equal(await underDailySends(kv, '203.0.113.7', new Date('2026-12-12T00:01:00Z')), true);
  assert.ok([...kv.store].every(([key, value]) => !key.includes('203.0.113') && !value.includes('203.0.113')));
  assert.equal(new Set([...kv.store.keys()].filter((key) => key.startsWith('ask-salt:2026-12-11'))).size, 1);
});
