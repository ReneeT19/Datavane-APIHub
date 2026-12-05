import type { Prisma } from '@prisma/client';
import { describeSort, type SortKey } from '@/lib/sort';

/**
 * Translates a `?sort=` key into a Prisma orderBy clause.
 *
 * Endpoint-count sorting uses Prisma's relation aggregate (`_count`), which the
 * database executes as a JOIN + COUNT — no in-memory sorting of the catalog.
 *
 * A secondary `name asc` keeps ordering deterministic for ties, otherwise two
 * pages could show the same row.
 */
export function toPrismaOrderBy(sort: SortKey): Prisma.ApiOrderByWithRelationInput[] {
  const { field, direction } = describeSort(sort);

  const primary: Prisma.ApiOrderByWithRelationInput =
    field === 'name'
      ? { name: direction }
      : field === 'category'
        ? { category: direction }
        : field === 'updatedAt'
          ? { updatedAt: direction }
          : { endpoints: { _count: direction } };

  return field === 'name' ? [primary] : [primary, { name: 'asc' }];
}
