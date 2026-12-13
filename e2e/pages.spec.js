import { readdirSync, readFileSync } from 'node:fs';
import { test, expect } from './fixtures.js';
import { docUrl } from '../src/data/doc-paths.js';

// Spec files load before the web server builds dist, so the page list comes from public/ and the docs' manifests.
const docs = new URL('../src/docs/', import.meta.url);
const manifests = readdirSync(docs).map((mod) => [mod, JSON.parse(readFileSync(new URL(`${mod}/manifest.json`, docs), 'utf8')).files]);
const urls = [
  ...[...readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]),
  ...manifests.flatMap(([mod, files]) => files.map((file) => `https://modroll.studio${docUrl(mod, file)}`)),
];
const pages = [
  ...urls.map((url) => ({ path: new URL(url).pathname, canonical: url })),
  // A mod's docs URL shows its first doc, under that doc's canonical.
  ...manifests.map(([mod, files]) => ({ path: `/mods/${mod}/docs`, canonical: `https://modroll.studio${docUrl(mod, files[0])}` })),
];

for (const { path, canonical } of pages) {
  test(`${path} renders`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main')).not.toContainText('Loading…');
    // On a phone innerWidth grows to fit wide content, so only clientWidth shows the overflow.
    const width = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
    expect(width.page).toBeLessThanOrEqual(width.screen);
  });
}

test('every page has its own title', async ({ request }) => {
  const titles = new Set();
  for (const url of urls) {
    const html = await (await request.get(new URL(url).pathname)).text();
    titles.add(html.match(/<title>([^<]*)<\/title>/)?.[1]);
  }
  expect(titles.size).toBe(urls.length);
});
