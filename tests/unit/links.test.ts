import { describe, expect, it } from 'vitest';
import { apiDetailHref, apiEditHref, safeInternalPath, withNotice } from '@/lib/links';

describe('safeInternalPath', () => {
  it('keeps a catalog URL with its query string intact', () => {
    expect(safeInternalPath('/?q=job&category=Compute&page=2')).toBe(
      '/?q=job&category=Compute&page=2',
    );
    expect(safeInternalPath('/?view=list')).toBe('/?view=list');
  });

  it('falls back to the catalog root when the value is missing or empty', () => {
    expect(safeInternalPath(undefined)).toBe('/');
    expect(safeInternalPath(null)).toBe('/');
    expect(safeInternalPath('')).toBe('/');
    expect(safeInternalPath(42)).toBe('/');
  });

  it('rejects absolute and protocol-relative URLs', () => {
    expect(safeInternalPath('https://evil.example/steal')).toBe('/');
    expect(safeInternalPath('//evil.example/steal')).toBe('/');
    expect(safeInternalPath('javascript:alert(1)')).toBe('/');
  });

  it('rejects fragments and oversized values', () => {
    expect(safeInternalPath('/?q=job#section')).toBe('/');
    expect(safeInternalPath(`/${'a'.repeat(600)}`)).toBe('/');
  });

  it('accepts any internal path, not just the catalog', () => {
    expect(safeInternalPath('/apis/scheduler')).toBe('/apis/scheduler');
    expect(safeInternalPath('/apis/scheduler?from=%2F%3Fq%3Djob')).toBe(
      '/apis/scheduler?from=%2F%3Fq%3Djob',
    );
  });

  it('uses the provided fallback', () => {
    expect(safeInternalPath('//evil.example', '/fallback')).toBe('/fallback');
  });
});

describe('apiDetailHref', () => {
  it('returns a clean URL for the default catalog view', () => {
    expect(apiDetailHref('job-execution')).toBe('/apis/job-execution');
    expect(apiDetailHref('job-execution', '/')).toBe('/apis/job-execution');
  });

  it('encodes the catalog return target', () => {
    expect(apiDetailHref('job-execution', '/?q=job&page=2')).toBe(
      '/apis/job-execution?from=%2F%3Fq%3Djob%26page%3D2',
    );
  });

  it('encodes ids that need it', () => {
    expect(apiDetailHref('a b')).toBe('/apis/a%20b');
  });
});

describe('apiEditHref', () => {
  it('points at the edit page and keeps the return target', () => {
    expect(apiEditHref('scheduler')).toBe('/apis/scheduler/edit');
    expect(apiEditHref('scheduler', '/?category=Compute')).toBe(
      '/apis/scheduler/edit?from=%2F%3Fcategory%3DCompute',
    );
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
