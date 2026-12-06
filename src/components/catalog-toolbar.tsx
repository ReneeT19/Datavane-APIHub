'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import {
  buildQueryString,
  hasActiveFilters,
  METHOD_FILTERS,
  type InternalFilter,
  type ListParams,
  type MethodFilter,
} from '@/lib/list-params';
import { SORT_OPTIONS, type SortKey } from '@/lib/sort';
import styles from './catalog-toolbar.module.scss';

const VISIBILITY_OPTIONS: { value: InternalFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'false', label: 'Public' },
  { value: 'true', label: 'Internal' },
];

/** Typing waits this long before hitting the server; every other control is immediate. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Controls for the catalog. State lives in the URL (`?q=&method=&sort=&category=`),
 * not in React state — so search/sort/filter results are server-side, shareable and
 * survive a refresh. `router.replace` keeps the back button clean.
 */
export function CatalogToolbar({ params }: { params: ListParams }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.q);

  // Latest params, so a debounced search never resurrects a stale sort/filter.
  const paramsRef = useRef(params);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    paramsRef.current = params;
    setQuery(params.q);
  }, [params]);

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );

  function navigate(overrides: Partial<ListParams>) {
    const search = buildQueryString(paramsRef.current, { page: 1, ...overrides });
    startTransition(() => {
      router.replace(`${pathname}${search}`, { scroll: false });
    });
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => navigate({ q: value }), SEARCH_DEBOUNCE_MS);
  }

  function clearQuery() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setQuery('');
    navigate({ q: '' });
  }

  return (
    <section className={styles.toolbar} aria-label="Catalog controls">
      <div className={styles.searchRow}>
        <div className={styles.search}>
          <span className={styles.searchIcon} aria-hidden="true">
            ⌕
          </span>
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search APIs, categories or endpoint paths…"
            aria-label="Search APIs"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') clearQuery();
            }}
            data-testid="search-input"
          />
          {query ? (
            <button
              type="button"
              className={styles.clear}
              onClick={clearQuery}
              aria-label="Clear search"
            >
              ×
            </button>
          ) : null}
        </div>

        <div className={styles.controls}>
          <label className={styles.control}>
            <span className={styles.controlLabel}>Method</span>
            <select
              className={styles.select}
              value={params.method}
              onChange={(event) => navigate({ method: event.target.value as MethodFilter })}
              data-testid="method-select"
            >
              {METHOD_FILTERS.map((method) => (
                <option key={method} value={method}>
                  {method === 'all' ? 'Any method' : method}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.control}>
            <span className={styles.controlLabel}>Sort</span>
            <select
              className={styles.select}
              value={params.sort}
              onChange={(event) => navigate({ sort: event.target.value as SortKey })}
              data-testid="sort-select"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <div className={styles.control}>
            <span className={styles.controlLabel} id="visibility-label">
              Visibility
            </span>
            <div className={styles.segmented} role="group" aria-labelledby="visibility-label">
              {VISIBILITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={styles.segmentButton}
                  data-active={option.value === params.internal}
                  aria-pressed={option.value === params.internal}
                  onClick={() => navigate({ internal: option.value })}
                  data-testid={`visibility-${option.value}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {hasActiveFilters(params) ? (
            <Link href="/" className={styles.reset} data-testid="reset-filters">
              Clear filters
            </Link>
          ) : null}
        </div>
      </div>

      <p className={styles.statusLine} role="status" aria-live="polite">
        {isPending ? 'Updating results…' : ''}
      </p>
    </section>
  );
}
