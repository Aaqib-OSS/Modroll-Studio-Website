import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  allowedErrors: [[], { option: true }],
  page: async ({ page, allowedErrors }, use) => {
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors.filter((text) => !allowedErrors.some((pattern) => pattern.test(text)))).toEqual([]);
  },
});

export { expect };

// A full page load would drop this flag, so it proves the move happened inside the app.
export async function open(page, path) {
  await page.goto(path, { waitUntil: 'networkidle' });
  await page.evaluate(() => { window.sameDocument = true; });
}

export async function expectSameDocument(page) {
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);
}
