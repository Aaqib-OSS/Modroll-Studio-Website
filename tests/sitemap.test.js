import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addSitemapUrls } from '../scripts/docs/sitemap.js';

test('addSitemapUrls', () => {
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://modroll.studio/</loc>\n    <lastmod>2026-10-04</lastmod>\n  </url>\n</urlset>\n';
  const out = addSitemapUrls(xml, [{ loc: 'https://modroll.studio/mods/checks/docs/rests', lastmod: '2026-12-10' }]);
  assert.ok(out.includes('  </url>\n  <url>\n    <loc>https://modroll.studio/mods/checks/docs/rests</loc>\n    <lastmod>2026-12-10</lastmod>\n  </url>\n</urlset>'));
  assert.throws(() => addSitemapUrls('<urlset>', []), /urlset/);
});
