import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { requestJson } from '@/lib/client-api';
import { ConflictError, NotFoundError } from '@/server/errors';
import { created, failure, noContent, ok, toErrorResponse, zodFailure } from '@/server/http';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('HTTP envelope', () => {
  it('wraps success payloads in { data }', async () => {
    const response = ok({ id: 'job-execution' });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { id: 'job-execution' } });
  });

  it('returns 201 for created resources and 204 for deletes', () => {
    expect(created({ id: 'x' }).status).toBe(201);
    expect(noContent().status).toBe(204);
  });

  it('turns a ZodError into a 422 with per-field details', async () => {
    const parsed = z
      .object({ name: z.string().min(3, 'Name is too short.') })
      .safeParse({ name: 'ab' });

    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const response = zodFailure(parsed.error);
    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Name is too short.',
        details: [{ field: 'name', message: 'Name is too short.' }],
      },
    });
  });

  it('maps domain errors to their status code', async () => {
    const notFound = toErrorResponse(new NotFoundError('No API with id “nope”.'));
    expect(notFound.status).toBe(404);
    await expect(notFound.json()).resolves.toMatchObject({
      error: { code: 'NOT_FOUND', message: 'No API with id “nope”.' },
    });

    const conflict = toErrorResponse(new ConflictError('Duplicate name.'));
    expect(conflict.status).toBe(409);
  });

  it('never leaks internal error messages to the client', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = toErrorResponse(new Error('connection string leaked'));
    expect(response.status).toBe(500);

    const body = await response.json();
    expect(JSON.stringify(body)).not.toContain('connection string leaked');
  });

  it('keeps the failure envelope shape', async () => {
    const body = await failure(400, 'INVALID_JSON', 'Bad JSON.').json();
    expect(body).toEqual({ error: { code: 'INVALID_JSON', message: 'Bad JSON.' } });
  });
});

describe('requestJson (browser client)', () => {
  it('unwraps the data envelope', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ data: { id: 'files' } }), { status: 200 })),
    );

    await expect(requestJson<{ id: string }>('/api/apis/files')).resolves.toEqual({
      ok: true,
      data: { id: 'files' },
    });
  });

  it('surfaces field-level validation details from a 422', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Path must start with "/".',
                details: [{ field: 'endpoints.0.path', message: 'Path must start with "/".' }],
              },
            }),
            { status: 422 },
          ),
      ),
    );

    const result = await requestJson('/api/apis', { method: 'POST', body: '{}' });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(422);
    expect(result.error.details).toEqual([
      { field: 'endpoints.0.path', message: 'Path must start with "/".' },
    ]);
  });

  it('treats 204 No Content as success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );

    await expect(requestJson('/api/apis/files', { method: 'DELETE' })).resolves.toEqual({
      ok: true,
      data: undefined,
    });
  });

  it('reports network failures instead of throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    const result = await requestJson('/api/apis');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('NETWORK_ERROR');
  });
});
