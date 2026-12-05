import { describe, expect, it } from 'vitest';
import { SORT_KEYS, SORT_OPTIONS } from '@/lib/sort';
import { toPrismaOrderBy } from '@/server/order-by';

describe('toPrismaOrderBy', () => {
  it('maps a name sort without a redundant tiebreaker', () => {
    expect(toPrismaOrderBy('name-asc')).toEqual([{ name: 'asc' }]);
    expect(toPrismaOrderBy('name-desc')).toEqual([{ name: 'desc' }]);
  });

  it('sorts by the endpoint relation count', () => {
    expect(toPrismaOrderBy('endpoints-desc')).toEqual([
      { endpoints: { _count: 'desc' } },
      { name: 'asc' },
    ]);
  });

  it('maps category and updatedAt', () => {
    expect(toPrismaOrderBy('category-asc')).toEqual([{ category: 'asc' }, { name: 'asc' }]);
    expect(toPrismaOrderBy('updated-asc')).toEqual([{ updatedAt: 'asc' }, { name: 'asc' }]);
  });

  it('adds a deterministic tiebreaker to every non-name sort', () => {
    for (const sort of SORT_KEYS.filter((key) => !key.startsWith('name-'))) {
      const orderBy = toPrismaOrderBy(sort);
      expect(orderBy).toHaveLength(2);
      expect(orderBy[1]).toEqual({ name: 'asc' });
    }
  });

  it('produces an orderBy for every key the UI offers', () => {
    expect(SORT_OPTIONS.map((option) => option.value)).toEqual([...SORT_KEYS]);
  });
});
