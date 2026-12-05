import Link from 'next/link';
import styles from './empty-state.module.scss';

interface EmptyStateProps {
  /** True when a search/filter produced no rows (vs. a page past the end of the list). */
  filtered: boolean;
  resetHref: string;
}

export function EmptyState({ filtered, resetHref }: EmptyStateProps) {
  return (
    <div className={styles.empty} data-testid="empty-state">
      <p className={styles.icon} aria-hidden="true">
        ⌕
      </p>
      <h2 className={styles.title}>
        {filtered ? 'No APIs match those filters' : 'Nothing on this page'}
      </h2>
      <p className={styles.body}>
        {filtered
          ? 'Try a different search term, category or visibility filter.'
          : 'This page is past the end of the catalog — the list may have shrunk after an edit.'}
      </p>
      <Link href={resetHref} className={styles.action} data-testid="empty-reset">
        {filtered ? 'Clear filters' : 'Back to the first page'}
      </Link>
    </div>
  );
}
