import { test, expect, open, expectSameDocument } from './fixtures.js';

test('the Mods menu finds a mod and opens its page', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('button', { name: 'Mods', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search mods' }).fill('check');
  const results = page.locator('nav a[href^="/mods/"]');
  await expect(results).toHaveCount(1);
  await expect(results).toContainText('Checks');
  await results.click();
  await expect(page).toHaveURL('/mods/checks');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Checks');
  await expect(page).toHaveTitle(/Checks/);
  await expect(page.getByRole('searchbox', { name: 'Search mods' })).toHaveCount(0);
  await expectSameDocument(page);
});

test('Escape closes the Mods menu and focus returns to its button', async ({ page }) => {
  await open(page, '/');
  const toggle = page.getByRole('button', { name: 'Mods', exact: true });
  await toggle.click();
  await expect(page.getByRole('searchbox', { name: 'Search mods' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('searchbox', { name: 'Search mods' })).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('a search with no match says so', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('button', { name: 'Mods', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search mods' }).fill('zzz');
  await expect(page.getByText('No mod matches “zzz”.')).toBeVisible();
});

test('the wordmark goes home', async ({ page }) => {
  await open(page, '/mods/checks');
  await page.getByRole('link', { name: 'Modroll Studio — home' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('We craft');
  await expectSameDocument(page);
});

test('a home page card opens its mod page', async ({ page }) => {
  await open(page, '/');
  const card = page.locator('main a[href^="/mods/"]').first();
  const href = await card.getAttribute('href');
  const text = await card.textContent();
  await card.click();
  await expect(page).toHaveURL(href);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveCount(1);
  expect(text).toContain(await heading.textContent());
  await expectSameDocument(page);
});
