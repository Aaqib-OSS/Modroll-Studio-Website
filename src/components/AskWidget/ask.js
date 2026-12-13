const STATUSES = ['answer', 'not_found', 'busy', 'limit', 'invalid'];

function isResult(body) {
  if (!STATUSES.includes(body?.status)) return false;
  return body.status !== 'answer' || (typeof body.answer === 'string' && Array.isArray(body.sources));
}

export async function askQuestion({ question, history, mod }) {
  try {
    const response = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history, mod }),
    });
    const body = await response.json();
    return isResult(body) ? body : { status: 'busy' };
  } catch {
    return { status: 'busy' };
  }
}
