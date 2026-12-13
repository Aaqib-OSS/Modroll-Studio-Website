import { useEffect, useReducer } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import DocsSidebar from '../components/DocsSidebar/DocsSidebar.jsx';
import { getMod } from '../data/mods.js';
import { docTitle, findDocEntry, getLoadedDoc, hasDocs, loadDoc } from '../data/docs.js';
import { docHead } from '../data/head.js';
import NotFound from './NotFound.jsx';
import styles from './DocPage.module.scss';

export default function DocPage() {
  const { slug, doc: docParam } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [, rerender] = useReducer((n) => n + 1, 0);
  const mod = getMod(slug);
  const entry = mod && hasDocs(mod) ? findDocEntry(mod, docParam) : undefined;
  const doc = entry && getLoadedDoc(mod.slug, entry.file);

  useEffect(() => {
    if (!entry || doc) return;
    let current = true;
    // a failed chunk usually means a newer deploy; a full load gets the current page
    loadDoc(mod.slug, entry.file).then(
      () => current && rerender(),
      () => current && window.location.reload()
    );
    return () => {
      current = false;
    };
  }, [mod, entry, doc]);

  useEffect(() => {
    if (doc) document.title = docHead(mod, entry, doc).title;
  }, [mod, entry, doc]);

  // ScrollToTop runs before a lazily loaded doc has its headings
  useEffect(() => {
    if (doc && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [doc, hash]);

  if (!entry) return <NotFound />;

  function followLink(event) {
    const href = event.target.closest('a')?.getAttribute('href');
    if (!href?.startsWith('/') || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  }

  const title = docTitle(mod.slug, entry.file);
  return (
    <div className={styles.layout}>
      <DocsSidebar mod={mod} current={entry} />
      <article className={styles.article}>
        <p className={styles.crumbs}>
          <Link to={`/mods/${mod.slug}`}>{mod.name}</Link> › Docs › {title}
        </p>
        <h1 className={styles.title}>{title}</h1>
        {doc ? (
          <div className={styles.content} onClick={followLink} dangerouslySetInnerHTML={{ __html: doc.html }} />
        ) : (
          <p className={styles.loading}>Loading…</p>
        )}
      </article>
    </div>
  );
}
