import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import App from './App.jsx';
import mods from './data/mods.js';
import { getLoadedDoc, hasDocs } from './data/docs.js';
import { docSlug, docUrl } from './data/doc-paths.js';
import { docHead } from './data/head.js';

export { mods };
export { modHead, notFoundTitle } from './data/head.js';

export function docPages() {
  return mods.filter(hasDocs).flatMap((mod) => {
    const page = (url, file, entry) => ({ url, file, head: docHead(mod, entry, getLoadedDoc(mod.slug, entry.file)) });
    return [
      page(`/mods/${mod.slug}/docs`, `mods/${mod.slug}/docs.html`, mod.docs[0]),
      ...mod.docs.map((entry) => page(docUrl(mod.slug, entry.file), `mods/${mod.slug}/docs/${docSlug(entry.file)}.html`, entry)),
    ];
  });
}

export function render(url) {
  return renderToString(
    <StaticRouter location={url}>
      <App />
    </StaticRouter>
  );
}
