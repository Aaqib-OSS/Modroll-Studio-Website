import { loadMods } from './docs/load-mods.js';
import { docsMods } from './docs/manifest.js';
import { syncMod } from './docs/sync.js';

const slugs = process.argv.slice(2);
if (slugs.length === 0) {
  console.error('Usage: npm run sync-docs -- <slug> [<slug> ...]');
  process.exit(1);
}

const mods = docsMods(await loadMods());
const unknown = slugs.filter((slug) => !mods.some((mod) => mod.slug === slug));
if (unknown.length) {
  console.error(`Not a released mod with docs: ${unknown.join(', ')}`);
  process.exit(1);
}

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

const today = new Date().toLocaleDateString('en-CA');
for (const slug of slugs) {
  const { version, files } = await syncMod(mods.find((mod) => mod.slug === slug), { fetchText, dir: 'src/docs', today });
  console.log(`${slug}: ${files.length} docs from v${version}`);
}
