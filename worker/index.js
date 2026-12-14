import { handleAsk } from './ask.js';
import { handleSendQuestion } from './send.js';
import { syncIndex } from './sync.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/ask') return handleAsk(request, env);
    if (pathname === '/api/send-question') return handleSendQuestion(request, env);
    if (pathname.startsWith('/api/')) return Response.json({ status: 'invalid' }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
  scheduled(controller, env, ctx) {
    ctx.waitUntil(syncIndex(env));
  },
};
