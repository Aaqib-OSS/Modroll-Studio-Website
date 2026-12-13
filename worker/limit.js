import { DAILY_QUESTIONS } from './config.js';

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// A player is counted under a hash of their IP and a salt that expires with the counts when the UTC day ends,
// so no address is kept and none can be worked out afterwards.
export async function underDailyLimit(kv, ip, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const expiration = Math.max(Date.parse(day) / 1000 + 86400, Math.floor(now / 1000) + 60);
  let salt = await kv.get(`ask-salt:${day}`);
  if (!salt) {
    salt = crypto.randomUUID();
    await kv.put(`ask-salt:${day}`, salt, { expiration });
  }
  const key = `asked:${day}:${await sha256(`${salt}:${ip}`)}`;
  const count = Number(await kv.get(key));
  if (count >= DAILY_QUESTIONS) return false;
  await kv.put(key, String(count + 1), { expiration });
  return true;
}
