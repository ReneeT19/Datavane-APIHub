import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { apiDetailHref } from '@/lib/links';
import type { ApiSummary } from '@/lib/types';
import styles from './api-table.module.scss';

/**
 * Server component: the optional list view. The name and trailing details action
 * link to the same API, and the `from` parameter keeps the current catalog state.
 */
export function ApiTable({ items, from }: { items: ApiSummary[]; from?: string }) {
  return (
    <div className={styles.wrapper}>
      <div className={styles.scroller}>
        <table className={styles.table}>
          <caption className="srOnly">
            Datavane APIs with their category, endpoint count and visibility
          </caption>
          <thead>
            <tr>
              <th scope="col" className={styles.headCell}>
                API
              </th>
              <th scope="col" className={styles.headCell}>
                Category
              </th>
              <th scope="col" className={styles.headCell}>
                Endpoints
              </th>
              <th scope="col" className={styles.headCell}>
                Visibility
              </th>
              <th scope="col" className={`${styles.headCell} ${styles.hideMedium}`}>
                Updated
              </th>
              <th scope="col" className={styles.headCell}>
                <span className="srOnly">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((api) => (
              <tr key={api.id} className={styles.bodyRow} data-testid="api-row">
                <td className={styles.cell}>
                  <Link href={apiDetailHref(api.id, from)} className={styles.nameLink}>
                    <span className={styles.name}>{api.name}</span>
                    <span className={styles.description}>{api.description}</span>
                  </Link>
                </td>
                <td className={styles.cell}>
                  <span className={styles.category}>{api.category}</span>
                </td>
                <td className={styles.cell}>
                  <span className={styles.endpointCount} data-testid="row-endpoints">
                    {api.endpointCount}
                  </span>{' '}
                  <span className={styles.updated}>
                    {api.endpointCount === 1 ? 'endpoint' : 'endpoints'}
                  </span>
                </td>
                <td className={styles.cell}>
                  <span
                    className={
                      api.internal ? `${styles.visibility} ${styles.internal}` : styles.visibility
                    }
                  >
                    <span className={styles.dot} aria-hidden="true" />
                    {api.internal ? 'Internal' : 'Public'}
                  </span>
                </td>
                <td className={`${styles.cell} ${styles.hideMedium}`}>
                  <span className={styles.updated}>{formatDate(api.updatedAt)}</span>
                </td>
                <td className={styles.cell}>
                  <Link
                    href={apiDetailHref(api.id, from)}
                    className={styles.detailsLink}
                    data-testid="api-row-details"
                  >
                    View Details{' '}
                    <span className={styles.chevron} aria-hidden="true">
                      →
                    </span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
