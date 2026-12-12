import { readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { readManifests } from './manifest.js';
import { renderDoc } from './render.js';

const DOCS = resolve('src/docs');
const TITLES = 'virtual:doc-titles';
const MODULES = 'virtual:docs';

function renderFile(path) {
  const slug = basename(dirname(path));
  const { files, repo, version } = readManifests(DOCS)[slug];
  return renderDoc(readFileSync(path, 'utf8'), { slug, files, repo, version });
}

export function docsPlugin() {
  return {
    name: 'modroll-docs',
    resolveId(id) {
      if (id === TITLES || id === MODULES) return `\0${id}`;
    },
    load(id, options) {
      // The prerender needs every doc at once; the browser loads each doc as its own chunk.
      if (id === `\0${MODULES}`) {
        return `export default import.meta.glob('/src/docs/*/*.md', { import: 'default'${options?.ssr ? ', eager: true' : ''} });`;
      }
      if (id === `\0${TITLES}`) {
        const titles = {};
        for (const [slug, { files }] of Object.entries(readManifests(DOCS))) {
          for (const file of files) titles[`${slug}/${file}`] = renderFile(join(DOCS, slug, file)).title;
        }
        return `export default ${JSON.stringify(titles)};`;
      }
      const path = id.split('?')[0];
      if (!path.startsWith(`${DOCS}/`) || !path.endsWith('.md')) return;
      this.addWatchFile(join(dirname(path), 'manifest.json'));
      return `export default ${JSON.stringify(renderFile(path))};`;
    },
  };
}
