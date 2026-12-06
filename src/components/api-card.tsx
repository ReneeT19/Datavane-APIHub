import Link from 'next/link';
import type { ApiSummary } from '@/lib/types';
import styles from './api-card.module.scss';

interface ApiCardProps {
  api: ApiSummary;
  /** Detail URL, carrying the current catalog URL so the return trip keeps filters. */
  href: string;
}

/**
 * Discovery card.
 *
 * The whole card is one semantic link: a large hit target, a single stop in the
 * tab order, an obvious accessible name and no nested interactive elements. Edit
 * and Delete live on the detail page, so nothing on the card competes with
 * browsing. The "View API →" hint is decorative (`aria-hidden`) because the link
 * label already describes the destination.
 */
export function ApiCard({ api, href }: ApiCardProps) {
  return (
    // No aria-label: the card's visible text is its accessible name, which keeps
    // WCAG 2.5.3 (Label in Name) satisfied. The arrow is drawn in CSS instead of
    // being a text node so it never ends up in the name.
    <Link href={href} className={styles.card} data-testid="api-card">
      <div className={styles.head}>
        <span className={styles.category}>{api.category}</span>
        <span className={styles.visibility} data-internal={api.internal}>
          {api.internal ? 'Internal' : 'Public'}
        </span>
      </div>

      <h3 className={styles.name} data-testid="card-name">
        {api.name}
      </h3>

      <p className={styles.description}>{api.description}</p>

      <div className={styles.footer}>
        <span className={styles.count} data-testid="card-endpoint-count">
          {api.endpointCount} endpoint{api.endpointCount === 1 ? '' : 's'}
        </span>
        <span className={styles.view}>View API</span>
      </div>
    </Link>
  );
}
