import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  apiFixtureSchema,
  createApiSchema,
  endpointInputSchema,
  toFieldErrors,
  updateApiSchema,
} from '@/lib/schemas/api';

const validPayload = {
  name: 'Payments',
  category: 'Commerce',
  description: 'Create, capture and refund payments.',
  internal: false,
  endpoints: [{ method: 'POST', path: '/payments', summary: 'Create a payment' }],
};

describe('endpointInputSchema', () => {
  it('accepts a path with a {placeholder}', () => {
    const result = endpointInputSchema.safeParse({
      method: 'GET',
      path: '/jobs/{jobId}/results',
      summary: 'List results',
    });
    expect(result.success).toBe(true);
  });

  it('accepts reserved segments such as /users/@me', () => {
    const result = endpointInputSchema.safeParse({
      method: 'GET',
      path: '/users/@me',
      summary: 'Get the signed-in user',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a path without a leading slash', () => {
    const result = endpointInputSchema.safeParse({ method: 'GET', path: 'jobs', summary: 'List' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toMatch(/must start with/);
    }
  });

  it('rejects an unknown HTTP method', () => {
    const result = endpointInputSchema.safeParse({ method: 'TRACE', path: '/x', summary: 'X' });
    expect(result.success).toBe(false);
  });
});

describe('createApiSchema', () => {
  it('defaults internal to false', () => {
    const { internal: _internal, ...withoutInternal } = validPayload;
    expect(createApiSchema.parse(withoutInternal).internal).toBe(false);
  });

  it('trims surrounding whitespace', () => {
    const parsed = createApiSchema.parse({
      ...validPayload,
      name: '  Payments  ',
      category: ' Commerce ',
    });
    expect(parsed.name).toBe('Payments');
    expect(parsed.category).toBe('Commerce');
  });

  it('allows typical API name characters and rejects unsupported punctuation', () => {
    expect(createApiSchema.safeParse({ ...validPayload, name: 'Payments API v2' }).success).toBe(
      true,
    );
    expect(createApiSchema.safeParse({ ...validPayload, name: 'Payments & Billing' }).success).toBe(
      false,
    );
  });

  it('requires at least one endpoint', () => {
    const result = createApiSchema.safeParse({ ...validPayload, endpoints: [] });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.path).toEqual(['endpoints']);
  });

  it('flags duplicate method + path pairs at the duplicate row', () => {
    const result = createApiSchema.safeParse({
      ...validPayload,
      endpoints: [
        { method: 'GET', path: '/jobs', summary: 'List jobs' },
        { method: 'GET', path: '/jobs', summary: 'List jobs again' },
      ],
    });

    expect(result.success).toBe(false);
    if (result.success) return;

    expect(toFieldErrors(result.error)).toContainEqual({
      field: 'endpoints.1.path',
      message: expect.stringMatching(/already listed/),
    });
  });

  it('allows the same path with a different method', () => {
    const result = createApiSchema.safeParse({
      ...validPayload,
      endpoints: [
        { method: 'GET', path: '/jobs', summary: 'List jobs' },
        { method: 'POST', path: '/jobs', summary: 'Submit a job' },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects a description shorter than the minimum', () => {
    const result = createApiSchema.safeParse({ ...validPayload, description: 'too short' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.path).toEqual(['description']);
  });
});

describe('updateApiSchema (PATCH body)', () => {
  it('accepts a single field', () => {
    expect(updateApiSchema.parse({ name: 'Payments v2' })).toEqual({ name: 'Payments v2' });
  });

  it('rejects an empty patch', () => {
    expect(updateApiSchema.safeParse({}).success).toBe(false);
  });

  it('still validates endpoints when they are part of the patch', () => {
    const result = updateApiSchema.safeParse({
      endpoints: [{ method: 'GET', path: 'nope', summary: 'No leading slash' }],
    });
    expect(result.success).toBe(false);
  });
});

describe('the provided apis.json fixture', () => {
  const fixture = JSON.parse(
    readFileSync(path.join(process.cwd(), 'apis.json'), 'utf8'),
  ) as unknown;

  it('passes the same schema the REST API uses', () => {
    const apis = apiFixtureSchema.parse(fixture);
    expect(apis).toHaveLength(21);
    expect(new Set(apis.map((api) => api.category)).size).toBe(6);
    expect(apis.flatMap((api) => api.endpoints)).toHaveLength(117);
  });
});
