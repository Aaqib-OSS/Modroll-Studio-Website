import { Link } from 'react-router';
import { DOC_GROUPS, docTitle } from '../../data/docs.js';
import { docUrl } from '../../data/doc-paths.js';
import styles from './DocsSidebar.module.scss';

export default function DocsSidebar({ mod, current }) {
  return (
    <nav className={styles.sidebar} aria-label={`${mod.name} docs`}>
      <p className={styles.heading}>{mod.name} docs</p>
      {DOC_GROUPS.map((group) => {
        const entries = mod.docs.filter((entry) => entry.group === group);
        if (entries.length === 0) return null;
        return (
          <div key={group}>
            <p className={styles.group}>{group}</p>
            <ul className={styles.list}>
              {entries.map((entry) => (
                <li key={entry.file}>
                  <Link
                    className={styles.link}
                    to={docUrl(mod.slug, entry.file)}
                    aria-current={entry === current ? 'page' : undefined}
                  >
                    {docTitle(mod.slug, entry.file)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
