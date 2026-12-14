import { test, expect, open, expectSameDocument } from './fixtures.js';

// The test answers /api/ask in the browser, so nothing reaches the Worker or Workers AI.
async function answerAsk(page, reply) {
  const requests = [];
  await page.route('**/api/ask', async (route) => {
    requests.push(route.request().postDataJSON());
    const { status, body } = await reply(requests.length);
    await route.fulfill({ status, json: body });
  });
  return requests;
}

async function answerSend(page, reply) {
  const requests = [];
  await page.route('**/api/send-question', async (route) => {
    requests.push(route.request().postDataJSON());
    const { status, body } = await reply(requests.length);
    await route.fulfill({ status, json: body });
  });
  return requests;
}

const notFound = () => ({ status: 200, body: { status: 'not_found' } });

function answer(text, sources = []) {
  return { status: 200, body: { status: 'answer', answer: text, sources } };
}

async function openPanel(page) {
  await page.locator('button[aria-controls="ask-panel"]').click();
}

async function ask(page, question) {
  await page.getByLabel('Your question').fill(question);
  await page.getByRole('dialog').getByRole('button', { name: 'Ask', exact: true }).click();
}

test('the Ask button opens the panel and Escape closes it', async ({ page }) => {
  await open(page, '/');
  const toggle = page.locator('button[aria-controls="ask-panel"]');
  await toggle.click();
  await expect(page.getByRole('dialog', { name: 'Ask about our mods' })).toBeVisible();
  await expect(page.getByLabel('Your question')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('an answer shows its sources, and a source opens its doc', async ({ page }) => {
  const requests = await answerAsk(page, () =>
    answer('A long rest restores your Hit Dice.', [{ url: '/mods/checks/docs/rests', title: 'Hit Dice and rests' }]));
  await open(page, '/mods/checks');
  await openPanel(page);
  await ask(page, 'What does a long rest restore?');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('A long rest restores your Hit Dice.');
  await dialog.getByRole('link', { name: 'Hit Dice and rests' }).click();
  await expect(page).toHaveURL('/mods/checks/docs/rests');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hit Dice and rests');
  await expectSameDocument(page);
  expect(requests).toEqual([{ question: 'What does a long rest restore?', history: [], mod: 'checks' }]);
});

test('a source with a heading lands on that heading', async ({ page }) => {
  await answerAsk(page, () => answer('Each species has its own traits.', [{ url: '/mods/checks/docs/presets#species', title: 'Species' }]));
  await open(page, '/mods/checks');
  await openPanel(page);
  await ask(page, 'Which species are there?');
  await page.getByRole('dialog').getByRole('link', { name: 'Species' }).click();
  await expect(page).toHaveURL('/mods/checks/docs/presets#species');
  await expect(page.locator('#species')).toBeInViewport();
});

test('the request carries earlier turns, at most 6', async ({ page }) => {
  const requests = await answerAsk(page, (n) => answer(`Answer ${n}`));
  await open(page, '/');
  await openPanel(page);
  for (let n = 1; n <= 5; n++) {
    await ask(page, `Question ${n}`);
    await expect(page.getByRole('dialog')).toContainText(`Answer ${n}`);
  }
  expect(requests[4]).toEqual({
    question: 'Question 5',
    mod: null,
    history: [2, 3, 4].flatMap((n) => [
      { role: 'user', content: `Question ${n}` },
      { role: 'assistant', content: `Answer ${n}` },
    ]),
  });
});

test('the waiting message shows until the answer arrives', async ({ page }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const requests = await answerAsk(page, async () => {
    await held;
    return answer('Here it is.');
  });
  await open(page, '/');
  await openPanel(page);
  await ask(page, 'First');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Looking through the docs…')).toBeVisible();
  await page.getByLabel('Your question').fill('Second');
  await expect(dialog.getByRole('button', { name: 'Ask', exact: true })).toBeDisabled();
  await page.getByLabel('Your question').press('Enter');
  release();
  await expect(dialog).toContainText('Here it is.');
  await expect(dialog.getByText('Looking through the docs…')).toHaveCount(0);
  expect(requests).toHaveLength(1);
});

test('Enter sends and Shift+Enter starts a new line', async ({ page }) => {
  const requests = await answerAsk(page, () => answer('Got it.'));
  await open(page, '/');
  await openPanel(page);
  const box = page.getByLabel('Your question');
  await box.pressSequentially('line one');
  await box.press('Shift+Enter');
  await box.pressSequentially('line two');
  await expect(box).toHaveValue('line one\nline two');
  await box.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('Got it.');
  expect(requests.map((request) => request.question)).toEqual(['line one\nline two']);
});

test.describe('when the daily limit is reached', () => {
  // Chromium logs the 429 answer as a console error.
  test.use({ allowedErrors: [/status of 429/] });

  test('the limit message offers email and a GitHub issue', async ({ page }) => {
    await answerAsk(page, () => ({ status: 429, body: { status: 'limit' } }));
    await open(page, '/mods/checks');
    await openPanel(page);
    await ask(page, 'One more?');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText("You've asked a lot today. Try again tomorrow.");
    await expect(dialog.getByRole('link', { name: 'Email hello@modroll.studio' })).toHaveAttribute('href', 'mailto:hello@modroll.studio');
    await expect(dialog.getByRole('link', { name: 'Open an issue on GitHub' }))
      .toHaveAttribute('href', 'https://github.com/modrollstudio/Checks/issues/new');
  });

  test('a send over the daily cap says so', async ({ page }) => {
    await answerAsk(page, notFound);
    await answerSend(page, () => ({ status: 429, body: { status: 'limit' } }));
    await open(page, '/');
    await openPanel(page);
    await ask(page, 'Dragons?');
    await page.getByRole('dialog').getByRole('button', { name: 'Send to the studio' }).click();
    await expect(page.getByRole('dialog')).toContainText("You've sent a lot today. You can still email hello@modroll.studio.");
  });
});

test('a question the docs do not answer says so', async ({ page }) => {
  await answerAsk(page, () => ({ status: 200, body: { status: 'not_found' } }));
  await open(page, '/mods/checks');
  await openPanel(page);
  await ask(page, 'How do I fly?');
  await expect(page.getByRole('dialog')).toContainText("I couldn't find that in our docs.");
});

test("a question Ask can't answer can be sent to the studio", async ({ page }) => {
  await answerAsk(page, notFound);
  const sends = await answerSend(page, () => ({ status: 200, body: { status: 'sent' } }));
  await open(page, '/mods/checks');
  await openPanel(page);
  await expect(page.getByRole('dialog')).toContainText("We don't store your questions. One you send to us comes to us by email.");
  await ask(page, 'Can I play as a dragon?');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText("Should I send this question to the studio so we can add it to the docs? Only the question is sent, so we can't reply.");
  await dialog.getByRole('button', { name: 'Send to the studio' }).click();
  await expect(dialog).toContainText('Sent. Thanks!');
  await expect(dialog.getByRole('button', { name: 'Send to the studio' })).toHaveCount(0);
  expect(sends).toEqual([{ question: 'Can I play as a dragon?', mod: 'checks' }]);
});

test('after a send from the keyboard, focus goes back to the question box', async ({ page }) => {
  await answerAsk(page, notFound);
  await answerSend(page, () => ({ status: 200, body: { status: 'sent' } }));
  await open(page, '/');
  await openPanel(page);
  await ask(page, 'Dragons?');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Send to the studio' }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('Sent. Thanks!');
  await expect(page.getByLabel('Your question')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the send button shows only under the latest question Ask could not answer', async ({ page }) => {
  await answerAsk(page, (n) => (n === 2 ? notFound() : answer(`Answer ${n}`)));
  await open(page, '/');
  await openPanel(page);
  const button = page.getByRole('dialog').getByRole('button', { name: 'Send to the studio' });
  await ask(page, 'Question 1');
  await expect(page.getByRole('dialog')).toContainText('Answer 1');
  await expect(button).toHaveCount(0);
  await ask(page, 'Question 2');
  await expect(button).toBeVisible();
  await ask(page, 'Question 3');
  await expect(page.getByRole('dialog')).toContainText('Answer 3');
  await expect(button).toHaveCount(0);
});

test('a slow send can be clicked once', async ({ page }) => {
  await answerAsk(page, notFound);
  let release;
  const sends = await answerSend(page, () => new Promise((resolve) => { release = () => resolve({ status: 200, body: { status: 'sent' } }); }));
  await open(page, '/');
  await openPanel(page);
  await ask(page, 'Dragons?');
  const button = page.getByRole('dialog').getByRole('button', { name: 'Send to the studio' });
  await button.dblclick();
  await expect(button).toBeDisabled();
  await expect.poll(() => sends.length).toBe(1);
  release();
  await expect(page.getByRole('dialog')).toContainText('Sent. Thanks!');
  expect(sends).toHaveLength(1);
});

test.describe('when the request fails', () => {
  // Chromium logs the failed request as a console error.
  test.use({ allowedErrors: [/net::ERR_FAILED/] });

  test('a failed request says the assistant is busy', async ({ page }) => {
    await page.route('**/api/ask', (route) => route.abort());
    await open(page, '/mods/checks');
    await openPanel(page);
    await ask(page, 'Are you there?');
    await expect(page.getByRole('dialog')).toContainText("I'm busy right now. Try again in a minute.");
  });

  test('a failed send says so', async ({ page }) => {
    await answerAsk(page, notFound);
    await page.route('**/api/send-question', (route) => route.abort());
    await open(page, '/');
    await openPanel(page);
    await ask(page, 'Dragons?');
    await page.getByRole('dialog').getByRole('button', { name: 'Send to the studio' }).click();
    await expect(page.getByRole('dialog')).toContainText("Couldn't send it. You can email hello@modroll.studio.");
  });
});

test('on a phone the open panel fits the screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await open(page, '/mods/checks');
  await openPanel(page);
  const width = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
  expect(width.page).toBeLessThanOrEqual(width.screen);
  const panel = await page.getByRole('dialog').boundingBox();
  const screen = page.viewportSize();
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.y).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(screen.width);
  expect(panel.y + panel.height).toBeLessThanOrEqual(screen.height);
});
