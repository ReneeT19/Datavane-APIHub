import { describe, expect, it } from 'vitest';
import { formatDate, pluralize, truncate } from '@/lib/format';
import { slugify } from '@/lib/slug';

describe('slugify', () => {
  it('turns a display name into a kebab-case id', () => {
    expect(slugify('Job Execution')).toBe('job-execution');
    expect(slugify('Model Registry v2')).toBe('model-registry-v2');
  });

  it('strips accents and punctuation', () => {
    expect(slugify('Café & Crème')).toBe('cafe-creme');
    expect(slugify('  Trailing — dashes  ')).toBe('trailing-dashes');
  });

  it('never returns an empty id', () => {
    expect(slugify('***')).toBe('api');
    expect(slugify('')).toBe('api');
  });
});

describe('format helpers', () => {
  it('formats dates in UTC so server and client agree', () => {
    expect(formatDate('2024-03-12T23:30:00.000Z')).toBe('12 Mar 2024');
  });

  it('degrades gracefully on an invalid date', () => {
    expect(formatDate('not-a-date')).toBe('—');
  });

  it('pluralises counts', () => {
    expect(pluralize(1, 'endpoint')).toBe('1 endpoint');
    expect(pluralize(7, 'endpoint')).toBe('7 endpoints');
  });

  it('truncates long text with an ellipsis', () => {
    expect(truncate('abcdef', 4)).toBe('abc…');
    expect(truncate('abc', 10)).toBe('abc');
  });
});
