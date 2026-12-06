import type { CatalogStats } from '@/lib/types';
import styles from './catalog-header.module.scss';

/**
 * Compact catalog heading (deliberately not a marketing hero): one line of context,
 * the live totals from the database, and the primary action.
 */
export function CatalogHeader({ stats }: { stats: CatalogStats }) {
  return (
    <header className={styles.header}>
      <div className={styles.titles}>
        <p className={styles.eyebrow}>Datavane API catalog</p>
        <h1 className={styles.title}>API catalog</h1>
        <p className={styles.lede}>
          Browse <strong>{stats.apiCount}</strong> APIs and <strong>{stats.endpointCount}</strong>{' '}
          endpoints. Search by name, category, endpoint path or HTTP method, then open an API for
          its full reference.
        </p>
      </div>

      <div className={styles.aside}>
        <dl className={styles.stats} aria-label="Catalog totals">
          <div className={styles.stat}>
            <dt>APIs</dt>
            <dd>{stats.apiCount}</dd>
          </div>
          <div className={styles.stat}>
            <dt>Endpoints</dt>
            <dd>{stats.endpointCount}</dd>
          </div>
          <div className={styles.stat}>
            <dt>Categories</dt>
            <dd>{stats.categoryCount}</dd>
          </div>
        </dl>
      </div>
    </header>
  );
}
