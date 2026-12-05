/**
 * Sorting is defined once, in a framework-free module, so that:
 *   - the <select> options, the Zod enum and the Prisma orderBy cannot drift apart;
 *   - the URL contract (`?sort=endpoints-desc`) is easy to explain and test.
 */
export const SORT_KEYS = [
  'name-asc',
  'name-desc',
  'category-asc',
  'category-desc',
  'endpoints-desc',
  'endpoints-asc',
  'updated-desc',
  'updated-asc',
] as const;

export type SortKey = (typeof SORT_KEYS)[number];

export type SortField = 'name' | 'category' | 'endpoints' | 'updatedAt';

export interface SortDescriptor {
  field: SortField;
  direction: 'asc' | 'desc';
}

export const SORT_DESCRIPTORS: Record<SortKey, SortDescriptor> = {
  'name-asc': { field: 'name', direction: 'asc' },
  'name-desc': { field: 'name', direction: 'desc' },
  'category-asc': { field: 'category', direction: 'asc' },
  'category-desc': { field: 'category', direction: 'desc' },
  'endpoints-desc': { field: 'endpoints', direction: 'desc' },
  'endpoints-asc': { field: 'endpoints', direction: 'asc' },
  'updated-desc': { field: 'updatedAt', direction: 'desc' },
  'updated-asc': { field: 'updatedAt', direction: 'asc' },
};

/** Options rendered in the sort <select>. */
export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'name-asc', label: 'Name (A–Z)' },
  { value: 'name-desc', label: 'Name (Z–A)' },
  { value: 'category-asc', label: 'Category (A–Z)' },
  { value: 'category-desc', label: 'Category (Z–A)' },
  { value: 'endpoints-desc', label: 'Most endpoints' },
  { value: 'endpoints-asc', label: 'Fewest endpoints' },
  { value: 'updated-desc', label: 'Recently updated' },
  { value: 'updated-asc', label: 'Oldest update' },
];

export const DEFAULT_SORT: SortKey = 'name-asc';

export function describeSort(sort: SortKey): SortDescriptor {
  return SORT_DESCRIPTORS[sort];
}
