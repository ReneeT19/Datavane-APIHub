import Link from 'next/link';
import type { ApiSummary } from '@/lib/types';
import { CATEGORY_GLYPHS } from './category-sidebar';
import { DeleteApiButton } from './delete-api-button';
import { MethodBadge } from './method-badge';
import styles from './api-card.module.scss';

interface ApiCardProps {
  api: ApiSummary;
  /** Where to return after a delete, so the current filters/page are kept. */
  deletedHref: string;
}

/**
 * Default catalog entry (SAS-style card): category, full description, a real
 * endpoint preview, and quiet edit/delete actions that stay out of the way of
 * discovery. The whole card is not a link — the name and the arrow are, so the
 * action buttons remain independently focusable.
 */
export function ApiCard({ api, deletedHref }: ApiCardProps) {
  const remaining = api.endpointCount - api.previewEndpoints.length;
  const detailHref = `/apis/${api.id}`;

  return (
    <article className={styles.card} data-testid="api-card">
      <div className={styles.head}>
        <span className={styles.glyph} aria-hidden="true">
          {CATEGORY_GLYPHS[api.category] ?? '◇'}
        </span>
        <div className={styles.headText}>
          <span className={styles.category}>{api.category}</span>
          <h3 className={styles.name}>
            <Link href={detailHref} className={styles.nameLink} data-testid="card-name">
              {api.name}
            </Link>
          </h3>
        </div>
        <span className={styles.visibility} data-internal={api.internal}>
          {api.internal ? 'Internal' : 'Public'}
        </span>
      </div>

      <p className={styles.description}>{api.description}</p>

      <ul className={styles.endpoints} aria-label={`First endpoints of ${api.name}`}>
        {api.previewEndpoints.map((endpoint) => (
          <li key={`${endpoint.method} ${endpoint.path}`} className={styles.endpoint}>
            <MethodBadge method={endpoint.method} />
            <code className={styles.path}>{endpoint.path}</code>
          </li>
        ))}
        {remaining > 0 ? (
          <li className={styles.more}>
            + {remaining} more endpoint{remaining === 1 ? '' : 's'}
          </li>
        ) : null}
      </ul>

      <footer className={styles.footer}>
        <span className={styles.count} data-testid="card-endpoint-count">
          {api.endpointCount} endpoint{api.endpointCount === 1 ? '' : 's'}
        </span>

        <div className={styles.actions}>
          <Link
            href={`${detailHref}/edit`}
            className={styles.action}
            data-testid="card-edit"
            aria-label={`Edit ${api.name}`}
          >
            Edit
          </Link>
          <DeleteApiButton
            apiId={api.id}
            apiName={api.name}
            redirectTo={deletedHref}
            variant="quiet"
          />
          <Link
            href={detailHref}
            className={styles.open}
            aria-label={`Open ${api.name}`}
            data-testid="card-open"
          >
            →
          </Link>
        </div>
      </footer>
    </article>
  );
}
