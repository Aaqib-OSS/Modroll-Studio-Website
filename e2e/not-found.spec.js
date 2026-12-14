import { readFileSync } from 'node:fs';
import { test, expect, open, expectSameDocument } from './fixtures.js';

test.describe('the 404 page', () => {
  // Chromium logs the 404 status of the page itself as a console error.
  test.use({ allowedErrors: [/status of 404/] });

  for (const path of ['/nope', '/mods/nope', '/mods/critfall/docs/nope']) {
    test(`${path} gets the 404 page with a 404 status`, async ({ page }) => {
      const response = await page.goto(path, { waitUntil: 'networkidle' });
      expect(response.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Natural 1.');
      await expect(page).toHaveTitle('Page not found — Modroll Studio');
    });
  }

  test('Back to home works from the 404 page', async ({ page }) => {
    await open(page, '/nope');
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page).toHaveURL('/');
    await expect(page).toHaveTitle('Modroll Studio — Tabletop dice mods for Minecraft');
    await expectSameDocument(page);
  });
});

const redirects = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8')
  .split('\n')
  .map((line) => line.trim().split(/\s+/))
  .filter(([from]) => from && !from.startsWith('#'));

for (const [from, to, code = '302'] of redirects) {
  test(`${from} redirects to ${to}`, async ({ page, request, baseURL }) => {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(Number(code));
    expect(new URL(response.headers().location, baseURL).href).toBe(new URL(to, baseURL).href);
    expect((await page.goto(from)).status()).toBe(200);
    await expect(page).toHaveURL(to);
  });
}

test('a .html URL goes to its clean URL', async ({ page }) => {
  await page.goto('/mods/checks.html');
  await expect(page).toHaveURL('/mods/checks');
});
