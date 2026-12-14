import titles from 'virtual:doc-titles';
import modules from 'virtual:docs';
import { getMod, isReleased } from './mods.js';
import { docSlug } from './doc-paths.js';

export const DOC_GROUPS = ['Player guide', 'Playing', 'Pack makers', 'Developers'];

const loaded = new Map();

function key(slug, file) {
  return `/src/docs/${slug}/${file}`;
}

export function hasDocs(mod) {
  return isReleased(mod) && mod.docs?.length > 0;
}

export function findDocEntry(mod, doc) {
  return doc ? mod.docs.find((entry) => docSlug(entry.file) === doc) : mod.docs[0];
}

export function docTitle(slug, file) {
  return titles[`${slug}/${file}`];
}

export function getLoadedDoc(slug, file) {
  return import.meta.env.SSR ? modules[key(slug, file)] : loaded.get(key(slug, file));
}

export async function loadDoc(slug, file) {
  const load = modules[key(slug, file)];
  const doc = getLoadedDoc(slug, file) ?? (load && (await load()));
  loaded.set(key(slug, file), doc);
  return doc;
}

export async function preloadDocForPath(pathname) {
  const match = pathname.match(/^\/mods\/([^/]+)\/docs(?:\/([^/]+))?\/?$/);
  const mod = match && getMod(match[1]);
  if (!mod || !hasDocs(mod)) return;
  const entry = findDocEntry(mod, match[2]);
  if (entry) await loadDoc(mod.slug, entry.file);
}
