import Link from 'next/link';
import { buildQueryString, type ListParams } from '@/lib/list-params';
import type { CategoryCount } from '@/lib/types';
import styles from './category-sidebar.module.scss';

/** Category glyphs keep the sidebar scannable without adding icon dependencies. */
export const CATEGORY_GLYPHS: Record<string, string> = {
  Analytics: '◈',
  Compute: '⌘',
  Data: '▤',
  Identity: '◎',
  Messaging: '↗',
  Platform: '⊞',
};

interface CategorySidebarProps {
  params: ListParams;
  categories: CategoryCount[];
  allCount: number;
}

/**
 * Server component: every entry is a plain link that sets one query parameter, so
 * the current category is shareable, bookmarkable and works without JavaScript.
 *
 * The sidebar stays purely navigational. The "this catalog is also an API" story is
 * told where it is actually true — the REST call shown next to Save/Delete and the
 * JSON link on a detail page — instead of as a note nobody scrolls to.
 */
export function CategorySidebar({ params, categories, allCount }: CategorySidebarProps) {
  const hrefFor = (category: string) => `/${buildQueryString(params, { category, page: 1 })}`;

  return (
    <aside className={styles.sidebar} aria-label="Browse by category">
      <p className={styles.label}>Browse by category</p>

      <nav className={styles.nav} aria-label="Categories">
        <SidebarItem
          href={hrefFor('')}
          active={params.category === ''}
          label="All APIs"
          glyph="▦"
          count={allCount}
        />
        {categories.map(({ category, count }) => (
          <SidebarItem
            key={category}
            href={hrefFor(category)}
            active={params.category.toLowerCase() === category.toLowerCase()}
            label={category}
            glyph={CATEGORY_GLYPHS[category] ?? '◇'}
            count={count}
          />
        ))}
      </nav>
    </aside>
  );
}

function SidebarItem({
  href,
  active,
  label,
  glyph,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  glyph: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      className={active ? `${styles.item} ${styles.active}` : styles.item}
      aria-current={active ? 'true' : undefined}
      scroll={false}
      data-testid={`category-link-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <span className={styles.itemLabel}>
        <span className={styles.glyph} aria-hidden="true">
          {glyph}
        </span>
        {label}
      </span>
      <span className={styles.itemCount}>{count}</span>
    </Link>
  );
}
