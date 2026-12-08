// the whole card is one link, so one tab stop per API
import Link from 'next/link';
import type { ApiSummary } from '@/lib/types';
import styles from './api-card.module.scss';

interface ApiCardProps {
  api: ApiSummary;
  href: string;
}

export function ApiCard({ api, href }: ApiCardProps) {
  return (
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
