import type { CatalogStats } from '@/lib/types';
import styles from './catalog-header.module.scss';

export function CatalogHeader({ stats }: { stats: CatalogStats }) {
  return (
    <header className={styles.header}>
      <div className={styles.titles}>
        <p className={styles.eyebrow}>Datavane API catalog</p>
        <h1 className={styles.title}>API catalog</h1>
        <p className={styles.lede}>
          A centralized catalog for discovering and managing Datavane APIs and their endpoints.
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
