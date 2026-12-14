import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function docsMods(mods) {
  return mods.filter((mod) => mod.status === 'Released' && mod.docs?.length);
}

export function readManifests(dir = 'src/docs') {
  if (!existsSync(dir)) return {};
  const manifests = {};
  for (const slug of readdirSync(dir)) {
    const file = join(dir, slug, 'manifest.json');
    if (existsSync(file)) manifests[slug] = JSON.parse(readFileSync(file, 'utf8'));
  }
  return manifests;
}

export function docsProblems(mods, manifests) {
  return docsMods(mods).flatMap(({ slug, version, docs }) => {
    const manifest = manifests[slug];
    const fix = `Run npm run sync-docs -- ${slug}`;
    if (!manifest) return [`${slug}: docs not synced. ${fix}`];
    if (manifest.version !== version) return [`${slug}: docs are from ${manifest.version} but mods.js says ${version}. ${fix}`];
    if (docs.map((doc) => doc.file).join('\n') !== manifest.files.join('\n')) return [`${slug}: the docs list changed since the last sync. ${fix}`];
    return [];
  });
}
