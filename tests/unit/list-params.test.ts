import { describe, expect, it } from 'vitest';
import {
  buildQueryString,
  DEFAULT_PAGE_SIZE,
  hasActiveFilters,
  parseListParams,
  withNotice,
} from '@/lib/list-params';

describe('parseListParams', () => {
  it('applies defaults for an empty URL', () => {
    expect(parseListParams({})).toEqual({
      q: '',
      category: '',
      internal: 'all',
      method: 'all',
      view: 'cards',
      sort: 'name-asc',
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it('reads every supported parameter', () => {
    const params = parseListParams({
      q: 'job',
      category: 'Compute',
      internal: 'false',
      method: 'DELETE',
      view: 'list',
      sort: 'endpoints-desc',
      page: '2',
      pageSize: '25',
    });

    expect(params).toEqual({
      q: 'job',
      category: 'Compute',
      internal: 'false',
      method: 'DELETE',
      view: 'list',
      sort: 'endpoints-desc',
      page: 2,
      pageSize: 25,
    });
  });

  it('falls back instead of throwing on an unknown sort key', () => {
    expect(parseListParams({ sort: 'popularity' }).sort).toBe('name-asc');
  });

  it('falls back on an unknown HTTP method or layout', () => {
    const params = parseListParams({ method: 'TRACE', view: 'gallery' });
    expect(params.method).toBe('all');
    expect(params.view).toBe('cards');
  });

  it('clamps a page below 1 and a page size above the maximum', () => {
    const params = parseListParams({ page: '0', pageSize: '999' });
    expect(params.page).toBe(1);
    expect(params.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it('ignores non-numeric paging values', () => {
    const params = parseListParams({ page: 'abc', pageSize: 'lots' });
    expect(params.page).toBe(1);
    expect(params.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it('uses the first value when a parameter is repeated', () => {
    expect(parseListParams({ q: ['scheduler', 'reports'] }).q).toBe('scheduler');
  });

  it('drops unknown parameters', () => {
    expect(parseListParams({ unexpected: 'x' })).not.toHaveProperty('unexpected');
  });
});

describe('hasActiveFilters', () => {
  it('is false for the default view', () => {
    expect(hasActiveFilters(parseListParams({}))).toBe(false);
  });

  it('is true when any filter or sort is set', () => {
    expect(hasActiveFilters(parseListParams({ q: 'job' }))).toBe(true);
    expect(hasActiveFilters(parseListParams({ category: 'Data' }))).toBe(true);
    expect(hasActiveFilters(parseListParams({ internal: 'true' }))).toBe(true);
    expect(hasActiveFilters(parseListParams({ method: 'GET' }))).toBe(true);
    expect(hasActiveFilters(parseListParams({ sort: 'name-desc' }))).toBe(true);
  });

  it('does not treat the layout choice as a filter', () => {
    expect(hasActiveFilters(parseListParams({ view: 'list' }))).toBe(false);
  });
});

describe('buildQueryString', () => {
  it('omits values that equal their default', () => {
    expect(buildQueryString(parseListParams({}))).toBe('');
  });

  it('serialises only the meaningful parameters', () => {
    const params = parseListParams({ q: 'job', page: '2' });
    expect(buildQueryString(params)).toBe('?q=job&page=2');
  });

  it('serialises the method filter and the list layout', () => {
    const params = parseListParams({ method: 'DELETE', view: 'list' });
    expect(buildQueryString(params)).toBe('?method=DELETE&view=list');
  });

  it('applies overrides on top of the current params', () => {
    const params = parseListParams({ q: 'job', sort: 'name-desc' });
    expect(buildQueryString(params, { page: 3 })).toBe('?q=job&sort=name-desc&page=3');
  });

  it('removes a parameter that is overridden to its default', () => {
    const params = parseListParams({ q: 'job', sort: 'name-desc' });
    expect(buildQueryString(params, { q: '', sort: 'name-asc' })).toBe('');
  });
});

describe('withNotice', () => {
  it('adds the first query parameter', () => {
    expect(withNotice('/', 'deleted')).toBe('/?notice=deleted');
  });

  it('appends to an existing query string', () => {
    expect(withNotice('/?q=job', 'deleted')).toBe('/?q=job&notice=deleted');
  });
});
