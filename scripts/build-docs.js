// Writes the chunks the Worker indexes and adds the doc pages to the sitemap.
import { readFileSync, writeFileSync } from 'node:fs';
import { docUrl } from '../src/data/doc-paths.js';
import { chunkDoc } from './docs/chunks.js';
import { docsMods, docsProblems, readManifests } from './docs/manifest.js';
import { addSitemapUrls } from './docs/sitemap.js';

const { mods } = await import('../dist-ssr/entry-server.js');
const manifests = readManifests();
const problems = docsProblems(mods, manifests);
if (problems.length) throw new Error(problems.join('\n'));

const chunks = [];
const urls = [];
for (const mod of docsMods(mods)) {
  for (const { file } of mod.docs) {
    const markdown = readFileSync(`src/docs/${mod.slug}/${file}`, 'utf8');
    chunks.push(...chunkDoc(markdown, { slug: mod.slug, modName: mod.name, file }));
    urls.push({ loc: `https://modroll.studio${docUrl(mod.slug, file)}`, lastmod: manifests[mod.slug].synced });
  }
}

writeFileSync('dist/docs-chunks.json', JSON.stringify(chunks));
writeFileSync('dist/sitemap.xml', addSitemapUrls(readFileSync('dist/sitemap.xml', 'utf8'), urls));
