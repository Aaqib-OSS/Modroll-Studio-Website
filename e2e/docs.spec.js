import { test, expect, open, expectSameDocument } from './fixtures.js';

test("the Docs button opens the mod's first doc", async ({ page }) => {
  await open(page, '/mods/critfall');
  await page.getByRole('link', { name: 'Docs', exact: true }).click();
  await expect(page).toHaveURL('/mods/critfall/docs');
  const current = page.getByRole('navigation', { name: 'Critfall docs' }).locator('a[aria-current="page"]');
  await expect(current).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(await current.textContent());
  await expectSameDocument(page);
});

test('the sidebar moves between docs', async ({ page }) => {
  await open(page, '/mods/checks/docs/presets');
  const link = page.getByRole('navigation', { name: 'Checks docs' }).getByRole('link', { name: 'Species traits', exact: true });
  await link.click();
  await expect(page).toHaveURL('/mods/checks/docs/traits');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Species traits');
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveTitle('Species traits — Checks docs — Modroll Studio');
  await expect(page.locator('main article')).not.toContainText('Loading…');
  await expectSameDocument(page);
});

test("a link in a doc's text opens that doc", async ({ page }) => {
  await open(page, '/mods/initiative/docs/actions');
  await page.locator('article a[href="/mods/initiative/docs/config"]').first().click();
  await expect(page).toHaveURL('/mods/initiative/docs/config');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Configuration');
  await expectSameDocument(page);
});
