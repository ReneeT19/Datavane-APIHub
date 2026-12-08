import type { HttpMethod } from '@/lib/schemas/api';
import styles from './method-badge.module.scss';

export function MethodBadge({ method }: { method: HttpMethod }) {
  return (
    <span className={styles.badge} data-method={method}>
      {method}
    </span>
  );
}
