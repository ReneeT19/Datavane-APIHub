import type { HttpMethod } from '@/lib/schemas/api';
import styles from './method-badge.module.scss';

/** Colour-coded HTTP method pill. Colour comes from `data-method` + a token. */
export function MethodBadge({ method }: { method: HttpMethod }) {
  return (
    <span className={styles.badge} data-method={method}>
      {method}
    </span>
  );
}
