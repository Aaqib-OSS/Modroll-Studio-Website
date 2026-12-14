const ASK_STATUSES = ['answer', 'not_found', 'busy', 'limit', 'invalid'];
const SEND_STATUSES = ['sent', 'limit', 'invalid', 'busy'];

function isAskResult(body) {
  if (!ASK_STATUSES.includes(body?.status)) return false;
  return body.status !== 'answer' || (typeof body.answer === 'string' && Array.isArray(body.sources));
}

async function postJson(url, body, isResult) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    return isResult(result) ? result : { status: 'busy' };
  } catch {
    return { status: 'busy' };
  }
}

export function askQuestion({ question, history, mod }) {
  return postJson('/api/ask', { question, history, mod }, isAskResult);
}

export async function sendQuestion({ question, mod }) {
  const { status } = await postJson('/api/send-question', { question, mod }, (body) => SEND_STATUSES.includes(body?.status));
  return { status };
}
