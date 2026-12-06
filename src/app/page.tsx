import type { Metadata } from 'next';
import { ApiCard } from '@/components/api-card';
import { ApiTable } from '@/components/api-table';
import { CatalogHeader } from '@/components/catalog-header';
import { CatalogToolbar } from '@/components/catalog-toolbar';
import { CategorySidebar } from '@/components/category-sidebar';
import { EmptyState } from '@/components/empty-state';
import { NoticeBanner } from '@/components/notice-banner';
import { Pagination } from '@/components/pagination';
import { ViewToggle } from '@/components/view-toggle';
import { buildQueryString, hasActiveFilters, parseListParams, withNotice } from '@/lib/list-params';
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

  // Three queries in parallel: the page, the sidebar counts and the totals.
  const [result, categories, stats] = await Promise.all([
    listApis(params),
    listCategories(),
    getCatalogStats(),
  ]);

  const notice = typeof rawSearchParams.notice === 'string' ? rawSearchParams.notice : undefined;
  const isFiltered = hasActiveFilters(params);
  // Deleting from a card returns to this exact view, not to an unfiltered list.
  const deletedHref = withNotice(`/${buildQueryString(params)}`, 'deleted');

  return (
    <div>
      <CatalogHeader stats={stats} />

      <div className={styles.layout}>
        <CategorySidebar params={params} categories={categories} allCount={stats.apiCount} />

        <section className={styles.results} aria-labelledby="results-heading">
          <div className={styles.resultsHead}>
            <div className={styles.resultsTitles}>
              <h2 id="results-heading" className={styles.resultsTitle}>
                {params.category || 'All APIs'}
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
            </div>

            <ViewToggle params={params} />
          </div>

          <CatalogToolbar params={params} />

          {notice ? <NoticeBanner notice={notice} /> : null}

          {result.items.length === 0 ? (
            <EmptyState
              filtered={isFiltered}
              resetHref={isFiltered ? '/' : `/${buildQueryString(params, { page: 1 })}`}
            />
          ) : params.view === 'list' ? (
            <ApiTable items={result.items} />
          ) : (
            <div className={styles.grid} data-testid="card-grid">
              {result.items.map((api) => (
                <ApiCard key={api.id} api={api} deletedHref={deletedHref} />
              ))}
            </div>
          )}

          <Pagination params={params} meta={result.meta} />
        </section>
      </div>
    </div>
  );
}
