import { docUrl } from './doc-paths.js';

// The home page's head is the one in index.html.
export function modHead(mod) {
  return {
    title: `${mod.fullName ?? mod.name} — Modroll Studio`,
    description: mod.description[0],
    canonical: `https://modroll.studio/mods/${mod.slug}`,
  };
}

export function docHead(mod, entry, doc) {
  return {
    title: `${doc.title} — ${mod.name} docs — Modroll Studio`,
    description: doc.description,
    canonical: `https://modroll.studio${docUrl(mod.slug, entry.file)}`,
  };
}

export const notFoundTitle = 'Page not found — Modroll Studio';
