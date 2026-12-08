// sort key -> prisma orderBy
import type { Prisma } from '../generated/prisma/client';
import { describeSort, type SortKey } from '@/lib/sort';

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
