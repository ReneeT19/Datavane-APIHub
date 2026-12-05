import type { CatalogStats } from '@/lib/types';
import styles from './catalog-hero.module.scss';

/** Server component — pure presentation of pre-aggregated numbers. */
export function CatalogHero({ stats }: { stats: CatalogStats }) {
  return (
    <section className={styles.hero}>
      <div>
        <p className={styles.eyebrow}>API catalog</p>
        <h1 className={styles.title}>Every Datavane API, in one place.</h1>
        <p className={styles.lede}>
          Search the catalog, inspect endpoints and keep the registry current. The same REST API
          that powers this page is open to any consumer.
        </p>
      </div>

      <dl className={styles.stats} aria-label="Catalog totals">
        <div className={styles.stat}>
          <dt className={styles.statLabel}>APIs</dt>
          <dd className={styles.statValue}>{stats.apiCount}</dd>
        </div>
        <div className={styles.stat}>
          <dt className={styles.statLabel}>Endpoints</dt>
          <dd className={styles.statValue}>{stats.endpointCount}</dd>
        </div>
        <div className={styles.stat}>
          <dt className={styles.statLabel}>Categories</dt>
          <dd className={styles.statValue}>{stats.categoryCount}</dd>
        </div>
      </dl>
    </section>
  );
}
