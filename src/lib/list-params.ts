// url contract: bad values fall back instead of 422, so old links keep working
import { z } from 'zod';
import { HTTP_METHODS } from './schemas/api';
import { DEFAULT_SORT, SORT_KEYS, type SortKey } from './sort';

export const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

const INTERNAL_FILTERS = ['all', 'true', 'false'] as const;
export type InternalFilter = (typeof INTERNAL_FILTERS)[number];

export const METHOD_FILTERS = ['all', ...HTTP_METHODS] as const;
export type MethodFilter = (typeof METHOD_FILTERS)[number];

export const VIEWS = ['cards', 'list'] as const;
export type CatalogView = (typeof VIEWS)[number];

const listQuerySchema = z.object({
  q: z.string().trim().max(100).catch(''),
  category: z.string().trim().max(40).catch(''),
  internal: z.enum(INTERNAL_FILTERS).catch('all'),
  method: z.enum(METHOD_FILTERS).catch('all'),
  view: z.enum(VIEWS).catch('cards'),
  sort: z.enum(SORT_KEYS).catch(DEFAULT_SORT),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).catch(DEFAULT_PAGE_SIZE),
});

export type ListParams = z.infer<typeof listQuerySchema>;

type RawSearchParams = Record<string, string | string[] | undefined>;

export function parseListParams(searchParams: RawSearchParams): ListParams {
  const flattened: Record<string, string | undefined> = {};

  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === 'string') flattened[key] = value;
    else if (Array.isArray(value)) flattened[key] = value[0];
  }

  return listQuerySchema.parse(flattened);
}

export function hasActiveFilters(params: ListParams): boolean {
  return (
    params.q !== '' ||
    params.category !== '' ||
    params.internal !== 'all' ||
    params.method !== 'all' ||
    params.sort !== DEFAULT_SORT
  );
}

export function buildQueryString(
  params: Partial<ListParams>,
  overrides: Partial<ListParams> = {},
): string {
  const merged = { ...params, ...overrides };
  const search = new URLSearchParams();

  if (merged.q) search.set('q', merged.q);
  if (merged.category) search.set('category', merged.category);
  if (merged.internal && merged.internal !== 'all') search.set('internal', merged.internal);
  if (merged.method && merged.method !== 'all') search.set('method', merged.method);
  if (merged.view && merged.view !== 'cards') search.set('view', merged.view);
  if (merged.sort && merged.sort !== DEFAULT_SORT) search.set('sort', merged.sort);
  if (merged.page && merged.page > 1) search.set('page', String(merged.page));
  if (merged.pageSize && merged.pageSize !== DEFAULT_PAGE_SIZE) {
    search.set('pageSize', String(merged.pageSize));
  }

  const query = search.toString();
  return query ? `?${query}` : '';
}

export function catalogHref(
  params: Partial<ListParams>,
  overrides: Partial<ListParams> = {},
): string {
  const query = buildQueryString(params, overrides);
  return query ? `/${query}` : '/';
}
