import Link from 'next/link';
import { buildQueryString, type ListParams } from '@/lib/list-params';
import type { CategoryCount } from '@/lib/types';
import styles from './category-chips.module.scss';

interface CategoryChipsProps {
  params: ListParams;
  categories: CategoryCount[];
  allCount: number;
}

/**
 * Server component: each chip is a plain link that changes one query parameter,
 * so filtering works without JavaScript and the result is a shareable URL.
 */
export function CategoryChips({ params, categories, allCount }: CategoryChipsProps) {
  return (
    <nav className={styles.chips} aria-label="Filter by category">
      <ChipLink
        href={`/${buildQueryString(params, { category: '', page: 1 })}`}
        active={params.category === ''}
        label="All"
        count={allCount}
      />
      {categories.map(({ category, count }) => (
        <ChipLink
          key={category}
          href={`/${buildQueryString(params, { category, page: 1 })}`}
          active={params.category.toLowerCase() === category.toLowerCase()}
          label={category}
          count={count}
        />
      ))}
    </nav>
  );
}

function ChipLink({
  href,
  active,
  label,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  count: number;
}) {
  const className = active ? `${styles.chip} ${styles.chipActive}` : styles.chip;

  return (
    <Link
      href={href}
      className={className}
      aria-current={active ? 'true' : undefined}
      scroll={false}
      data-testid={`category-chip-${label.toLowerCase()}`}
    >
      {label}
      <span className={styles.chipCount}>{count}</span>
    </Link>
  );
}
