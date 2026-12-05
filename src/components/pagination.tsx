import Link from 'next/link';
import { buildQueryString, type ListParams } from '@/lib/list-params';
import type { ListMeta } from '@/lib/types';
import styles from './pagination.module.scss';

interface PaginationProps {
  params: ListParams;
  meta: ListMeta;
}

/** Server component — links only, no client state. */
export function Pagination({ params, meta }: PaginationProps) {
  if (meta.total === 0) return null;

  const first = (meta.page - 1) * meta.pageSize + 1;
  const last = Math.min(meta.page * meta.pageSize, meta.total);

  return (
    <nav className={styles.pagination} aria-label="Pagination">
      <p className={styles.summary} data-testid="pagination-summary">
        Showing <strong>{first}</strong>–<strong>{last}</strong> of <strong>{meta.total}</strong>
      </p>

      <div className={styles.controls}>
        {meta.page > 1 ? (
          <Link
            href={`/${buildQueryString(params, { page: meta.page - 1 })}`}
            className={styles.pageButton}
            rel="prev"
          >
            ← Previous
          </Link>
        ) : (
          <span className={`${styles.pageButton} ${styles.disabled}`} aria-disabled="true">
            ← Previous
          </span>
        )}

        <span className={styles.pageIndicator}>
          Page {meta.page} of {Math.max(meta.totalPages, 1)}
        </span>

        {meta.page < meta.totalPages ? (
          <Link
            href={`/${buildQueryString(params, { page: meta.page + 1 })}`}
            className={styles.pageButton}
            rel="next"
            data-testid="next-page"
          >
            Next →
          </Link>
        ) : (
          <span className={`${styles.pageButton} ${styles.disabled}`} aria-disabled="true">
            Next →
          </span>
        )}
      </div>
    </nav>
  );
}
