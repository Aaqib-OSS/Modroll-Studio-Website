import { DAILY_QUESTIONS, DAILY_SENDS } from './config.js';

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Collapses an IPv6 address to its /64 network, so one subscriber's whole range counts as one player instead
// of a free pool for sidestepping the limits. IPv4 addresses are used as they are.
function networkOf(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return groups.slice(0, 4).map((group) => group.padStart(4, '0')).join(':');
}

export function clientKey(ip) {
  return networkOf(ip ?? 'unknown');
}

// A player is counted under a hash of their IP and a salt that expires with the counts when the UTC day ends,
// so no address is kept and none can be worked out afterwards.
async function underLimit(kv, ip, prefix, max, now) {
  const day = now.toISOString().slice(0, 10);
  const expiration = Math.max(Date.parse(day) / 1000 + 86400, Math.floor(now / 1000) + 60);
  let salt = await kv.get(`ask-salt:${day}`);
  if (!salt) {
    salt = crypto.randomUUID();
    await kv.put(`ask-salt:${day}`, salt, { expiration });
  }
  const key = `${prefix}:${day}:${await sha256(`${salt}:${ip}`)}`;
  const count = Number(await kv.get(key));
  if (count >= max) return false;
  await kv.put(key, String(count + 1), { expiration });
  return true;
}

export function underDailyLimit(kv, ip, now = new Date()) {
  return underLimit(kv, ip, 'asked', DAILY_QUESTIONS, now);
}

export function underDailySends(kv, ip, now = new Date()) {
  return underLimit(kv, ip, 'sent', DAILY_SENDS, now);
}
