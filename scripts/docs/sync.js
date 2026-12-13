import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function syncMod(mod, { fetchText, dir, today }) {
  const [owner, repo] = new URL(mod.repo).pathname.split('/').filter(Boolean);
  const files = mod.docs.map((doc) => doc.file);
  const texts = await Promise.all(
    files.map((file) => fetchText(`https://raw.githubusercontent.com/${owner}/${repo}/v${mod.version}/docs/${file}`)),
  );

  const target = join(dir, mod.slug);
  mkdirSync(target, { recursive: true });
  for (const name of readdirSync(target)) {
    if (name.endsWith('.md') && !files.includes(name)) rmSync(join(target, name));
  }
  files.forEach((file, i) => writeFileSync(join(target, file), texts[i]));
  const manifest = { version: mod.version, repo: mod.repo, files, synced: today };
  writeFileSync(join(target, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}
