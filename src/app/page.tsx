import type { Metadata } from 'next';
import { ApiTable } from '@/components/api-table';
import { CatalogHero } from '@/components/catalog-hero';
import { CatalogToolbar } from '@/components/catalog-toolbar';
import { CategoryChips } from '@/components/category-chips';
import { EmptyState } from '@/components/empty-state';
import { NoticeBanner } from '@/components/notice-banner';
import { Pagination } from '@/components/pagination';
import { buildQueryString, parseListParams } from '@/lib/list-params';
import { getCatalogStats, listApis, listCategories } from '@/server/catalog';
import styles from './page.module.scss';

// The catalog is live data: no caching, so a create/edit/delete is visible immediately.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'API catalog',
  description: 'Browse, search and maintain every API in the Datavane platform.',
};

interface CatalogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const rawSearchParams = await searchParams;

  // One parser for the URL contract; invalid values fall back to defaults.
  const params = parseListParams(rawSearchParams);

  // Three queries in parallel: the page, the chips and the totals.
  const [result, categories, stats] = await Promise.all([
    listApis(params),
    listCategories(),
    getCatalogStats(),
  ]);

  const notice = typeof rawSearchParams.notice === 'string' ? rawSearchParams.notice : undefined;
  const isFiltered = params.q !== '' || params.category !== '' || params.internal !== 'all';

  return (
    <div>
      <CatalogHero stats={stats} />

      <CatalogToolbar params={params} />

      <CategoryChips params={params} categories={categories} allCount={stats.apiCount} />

      {notice ? <NoticeBanner notice={notice} /> : null}

      <section className={styles.results} aria-labelledby="catalog-results-heading">
        <div className={styles.resultsHeader}>
          <h2 id="catalog-results-heading" className="srOnly">
            Catalog results
          </h2>
          <p
            className={styles.resultCount}
            role="status"
            aria-live="polite"
            data-testid="result-count"
          >
            {result.meta.total === 1 ? '1 API' : `${result.meta.total} APIs`}
            {params.q ? (
              <>
                {' '}
                matching <strong>“{params.q}”</strong>
              </>
            ) : null}
          </p>
          {isFiltered ? <p className={styles.hint}>Filtered view</p> : null}
        </div>

        {result.items.length > 0 ? (
          <ApiTable items={result.items} />
        ) : (
          <EmptyState
            filtered={isFiltered}
            resetHref={isFiltered ? '/' : `/${buildQueryString(params, { page: 1 })}`}
          />
        )}

        <Pagination params={params} meta={result.meta} />
      </section>
    </div>
  );
}
