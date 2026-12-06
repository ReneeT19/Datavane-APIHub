import Link from 'next/link';
import { buildQueryString, VIEWS, type CatalogView, type ListParams } from '@/lib/list-params';
import styles from './view-toggle.module.scss';

const VIEW_META: Record<CatalogView, { label: string; glyph: string }> = {
  cards: { label: 'Cards', glyph: '▦' },
  list: { label: 'List', glyph: '≡' },
};

/**
 * Server component: the layout choice lives in the URL (`?view=list`), so it
 * survives refreshes and can be shared without any client state.
 */
export function ViewToggle({ params }: { params: ListParams }) {
  return (
    <div className={styles.toggle} role="group" aria-label="Result layout">
      {VIEWS.map((view) => {
        const active = params.view === view;
        return (
          <Link
            key={view}
            href={`/${buildQueryString(params, { view })}`}
            className={styles.option}
            data-active={active}
            aria-current={active ? 'true' : undefined}
            scroll={false}
            data-testid={`view-${view}`}
          >
            <span className={styles.glyph} aria-hidden="true">
              {VIEW_META[view].glyph}
            </span>
            {VIEW_META[view].label}
          </Link>
        );
      })}
    </div>
  );
}
