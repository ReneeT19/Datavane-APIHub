import { PrismaClient } from '@prisma/client';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { GET as listApisRoute, POST as createApiRoute } from '@/app/api/apis/route';
import {
  DELETE as deleteApiRoute,
  GET as getApiRoute,
  PATCH as patchApiRoute,
} from '@/app/api/apis/[id]/route';
import { GET as listCategoriesRoute } from '@/app/api/categories/route';
import { TEST_DATABASE_URL } from './test-db';

/**
 * Integration tests exercise the real REST handlers against real PostgreSQL:
 * Zod validation, SQL search/filter/sort/pagination, the Prisma relations, the
 * endpoint ordering and the FK cascade all run for real. They are the contract the
 * frontend relies on.
 */
const prisma = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });

interface ListBody {
  data: {
    items: {
      id: string;
      name: string;
      category: string;
      internal: boolean;
      endpointCount: number;
    }[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
  };
}

interface DetailBody {
  data: {
    id: string;
    name: string;
    description: string;
    internal: boolean;
    endpointCount: number;
    endpoints: { method: string; path: string; summary: string }[];
  };
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: { field: string; message: string }[];
  };
}

const jobExecution = {
  name: 'Job Execution',
  category: 'Compute',
  description: 'Submit jobs, follow their progress and collect their output.',
  internal: false,
  endpoints: [
    { method: 'GET', path: '/jobs/{jobId}/results', summary: 'List the results of a job' },
    { method: 'GET', path: '/jobs', summary: 'List jobs' },
    { method: 'POST', path: '/jobs', summary: 'Submit a job' },
  ],
};

function request(url: string, method = 'GET', body?: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
  });
}

const detailContext = (id: string) => ({ params: Promise.resolve({ id }) });

async function createApi(payload: unknown = jobExecution) {
  const response = await createApiRoute(request('http://localhost/api/apis', 'POST', payload));
  return { response, body: (await response.json()) as DetailBody & ErrorBody };
}

async function listApis(query = '') {
  const response = await listApisRoute(request(`http://localhost/api/apis${query}`));
  return { response, body: (await response.json()) as ListBody & ErrorBody };
}

beforeEach(async () => {
  // Child rows first, then parents: deterministic even without cascade timing.
  await prisma.endpoint.deleteMany();
  await prisma.api.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('POST /api/apis', () => {
  it('creates an API, derives a slug id and persists its endpoints in order', async () => {
    const { response, body } = await createApi();

    expect(response.status).toBe(201);
    expect(body.data.id).toBe('job-execution');
    expect(body.data.endpointCount).toBe(3);

    const stored = await prisma.api.findUnique({
      where: { id: 'job-execution' },
      include: { endpoints: { orderBy: { position: 'asc' } } },
    });
    expect(stored?.name).toBe('Job Execution');
    expect(stored?.endpoints.map((endpoint) => endpoint.path)).toEqual([
      '/jobs/{jobId}/results',
      '/jobs',
      '/jobs',
    ]);
    expect(stored?.endpoints.map((endpoint) => endpoint.position)).toEqual([0, 1, 2]);
  });

  it('adds a random suffix when the readable id is already taken', async () => {
    // Both names slugify to "payments-api"; only the id collides, not the name.
    const first = await createApi({ ...jobExecution, name: 'Payments API' });
    const second = await createApi({ ...jobExecution, name: 'Payments-Api' });

    expect(first.body.data.id).toBe('payments-api');
    expect(second.response.status).toBe(201);
    expect(second.body.data.id).toMatch(/^payments-api-[0-9a-f]{8}$/);
    expect(await prisma.api.count()).toBe(2);
  });

  it('rejects an invalid body with 422 and per-field details', async () => {
    const { response, body } = await createApi({
      ...jobExecution,
      description: 'short',
      endpoints: [{ method: 'GET', path: 'jobs', summary: '' }],
    });

    expect(response.status).toBe(422);
    expect(body.error.code).toBe('VALIDATION_ERROR');

    const fields = (body.error.details ?? []).map((detail) => detail.field);
    expect(fields).toContain('description');
    expect(fields).toContain('endpoints.0.path');
    expect(fields).toContain('endpoints.0.summary');
  });

  it('rejects duplicate method + path pairs inside one API', async () => {
    const { response, body } = await createApi({
      ...jobExecution,
      endpoints: [
        { method: 'GET', path: '/jobs', summary: 'List jobs' },
        { method: 'GET', path: '/jobs', summary: 'List jobs once more' },
      ],
    });

    expect(response.status).toBe(422);
    expect(body.error.details).toContainEqual({
      field: 'endpoints.1.path',
      message: expect.stringMatching(/already listed/),
    });
  });

  it('reports a duplicate name as a name conflict, not an id conflict', async () => {
    await createApi();
    const { response, body } = await createApi({ ...jobExecution, name: 'Job Execution' });

    expect(response.status).toBe(409);
    expect(body.error.code).toBe('CONFLICT');
    expect(body.error.message).toContain('already exists');
  });

  it('rejects malformed JSON with 400 instead of 500', async () => {
    const response = await createApiRoute(
      new NextRequest('http://localhost/api/apis', {
        method: 'POST',
        body: '{ not json',
        headers: { 'content-type': 'application/json' },
      }),
    );

    expect(response.status).toBe(400);
    const body = (await response.json()) as ErrorBody;
    expect(body.error.code).toBe('INVALID_JSON');
  });
});

describe('GET /api/apis', () => {
  beforeEach(async () => {
    await createApi({
      ...jobExecution,
      name: 'Alpha API',
      category: 'Zeta',
      endpoints: [
        { method: 'GET', path: '/alpha', summary: 'List alpha' },
        { method: 'POST', path: '/alpha', summary: 'Create alpha' },
      ],
    });
    await createApi({
      ...jobExecution,
      name: 'Beta API',
      category: 'Alpha',
      endpoints: [{ method: 'GET', path: '/beta', summary: 'Read beta' }],
    });
    await createApi({
      ...jobExecution,
      name: 'Gamma API',
      category: 'Zeta',
      internal: true,
      description: 'An internal API used to verify visibility filtering.',
      endpoints: [
        { method: 'GET', path: '/gamma', summary: 'Read gamma' },
        { method: 'POST', path: '/gamma', summary: 'Write gamma' },
        { method: 'DELETE', path: '/gamma/{id}', summary: 'Delete gamma' },
      ],
    });
  });

  it('returns page meta and a stable default order', async () => {
    const { response, body } = await listApis();

    expect(response.status).toBe(200);
    expect(body.data.meta).toEqual({ page: 1, pageSize: 10, total: 3, totalPages: 1 });
    expect(body.data.items.map((item) => item.name)).toEqual([
      'Alpha API',
      'Beta API',
      'Gamma API',
    ]);
    expect(body.data.items[0]?.endpointCount).toBe(2);
  });

  it('returns lightweight summaries without endpoint payloads', async () => {
    const { body } = await listApis();

    // The cards need the count, not the endpoints: the list response must not carry
    // endpoint data at all (that is what the detail endpoint is for).
    expect(Object.keys(body.data.items[0] ?? {}).sort()).toEqual([
      'category',
      'description',
      'endpointCount',
      'id',
      'internal',
      'name',
      'updatedAt',
    ]);
    expect(body.data.items[0]).not.toHaveProperty('endpoints');
    expect(body.data.items[0]).not.toHaveProperty('previewEndpoints');
    expect(JSON.stringify(body.data.items)).not.toContain('"path"');
  });

  it('paginates server-side', async () => {
    const { body } = await listApis('?page=2&pageSize=2');

    expect(body.data.meta).toMatchObject({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    expect(body.data.items.map((item) => item.name)).toEqual(['Gamma API']);
  });

  it('searches name, description, category and endpoint paths', async () => {
    expect((await listApis('?q=gamma')).body.data.items.map((i) => i.name)).toEqual(['Gamma API']);
    expect((await listApis('?q=internal')).body.data.items.map((i) => i.name)).toEqual([
      'Gamma API',
    ]);
    expect((await listApis('?q=zeta')).body.data.items.map((i) => i.name)).toEqual([
      'Alpha API',
      'Gamma API',
    ]);
    expect((await listApis('?q=/beta')).body.data.items.map((i) => i.name)).toEqual(['Beta API']);
  });

  it('is case-insensitive', async () => {
    expect((await listApis('?q=ALPHA')).body.data.meta.total).toBe(2);
  });

  it('filters by category and visibility', async () => {
    const zeta = await listApis('?category=Zeta');
    expect(zeta.body.data.items.map((item) => item.name)).toEqual(['Alpha API', 'Gamma API']);

    const internal = await listApis('?internal=true');
    expect(internal.body.data.items.map((item) => item.name)).toEqual(['Gamma API']);

    const publicOnly = await listApis('?internal=false');
    expect(publicOnly.body.data.items.map((item) => item.name)).toEqual(['Alpha API', 'Beta API']);
  });

  it('filters by HTTP method', async () => {
    const deleters = await listApis('?method=DELETE');
    expect(deleters.body.data.items.map((item) => item.name)).toEqual(['Gamma API']);

    const getters = await listApis('?method=GET');
    expect(getters.body.data.meta.total).toBe(3);

    const patchers = await listApis('?method=PATCH');
    expect(patchers.body.data.meta.total).toBe(0);
  });

  it('combines the method filter with search', async () => {
    const { body } = await listApis('?method=POST&q=alpha');
    expect(body.data.items.map((item) => item.name)).toEqual(['Alpha API']);
  });

  it('sorts by endpoint count', async () => {
    const descending = await listApis('?sort=endpoints-desc');
    expect(descending.body.data.items.map((item) => item.endpointCount)).toEqual([3, 2, 1]);

    const ascending = await listApis('?sort=endpoints-asc');
    expect(ascending.body.data.items.map((item) => item.name)).toEqual([
      'Beta API',
      'Alpha API',
      'Gamma API',
    ]);
  });

  it('falls back to the default sort for an unknown key', async () => {
    const { body } = await listApis('?sort=nonsense');
    expect(body.data.items.map((item) => item.name)).toEqual([
      'Alpha API',
      'Beta API',
      'Gamma API',
    ]);
  });
});

describe('GET /api/apis/:id', () => {
  it('returns the API with its endpoints in author-defined order', async () => {
    await createApi();
    const response = await getApiRoute(
      request('http://localhost/api/apis/job-execution'),
      detailContext('job-execution'),
    );
    const body = (await response.json()) as DetailBody;

    expect(response.status).toBe(200);
    expect(body.data.name).toBe('Job Execution');
    expect(body.data.endpoints.map((endpoint) => endpoint.path)).toEqual([
      '/jobs/{jobId}/results',
      '/jobs',
      '/jobs',
    ]);
  });

  it('returns 404 for an unknown id', async () => {
    const response = await getApiRoute(
      request('http://localhost/api/apis/nope'),
      detailContext('nope'),
    );
    expect(response.status).toBe(404);
    const body = (await response.json()) as ErrorBody;
    expect(body.error.code).toBe('NOT_FOUND');
  });
});

describe('PATCH /api/apis/:id', () => {
  it('updates fields and replaces the endpoint set in the submitted order', async () => {
    await createApi();

    const response = await patchApiRoute(
      request('http://localhost/api/apis/job-execution', 'PATCH', {
        description: 'Submit jobs and collect their output, now with webhooks.',
        endpoints: [
          { method: 'POST', path: '/jobs', summary: 'Submit a job' },
          { method: 'GET', path: '/jobs', summary: 'List jobs' },
        ],
      }),
      detailContext('job-execution'),
    );

    const body = (await response.json()) as DetailBody;
    expect(response.status).toBe(200);
    expect(body.data.endpoints.map((endpoint) => endpoint.path)).toEqual(['/jobs', '/jobs']);

    const stored = await prisma.api.findUnique({
      where: { id: 'job-execution' },
      include: { endpoints: { orderBy: { position: 'asc' } } },
    });
    expect(stored?.description).toContain('webhooks');
    expect(stored?.endpoints.map((endpoint) => endpoint.method)).toEqual(['POST', 'GET']);
    expect(stored?.endpoints.map((endpoint) => endpoint.position)).toEqual([0, 1]);
  });

  it('rejects an empty patch and an unknown id', async () => {
    await createApi();

    const emptyPatch = await patchApiRoute(
      request('http://localhost/api/apis/job-execution', 'PATCH', {}),
      detailContext('job-execution'),
    );
    expect(emptyPatch.status).toBe(422);

    const unknown = await patchApiRoute(
      request('http://localhost/api/apis/missing', 'PATCH', { name: 'Renamed' }),
      detailContext('missing'),
    );
    expect(unknown.status).toBe(404);
  });

  it('rejects renaming onto another API’s name', async () => {
    await createApi();
    await createApi({
      ...jobExecution,
      name: 'Scheduler',
      endpoints: [{ method: 'GET', path: '/schedules', summary: 'List schedules' }],
    });

    const response = await patchApiRoute(
      request('http://localhost/api/apis/job-execution', 'PATCH', { name: 'Scheduler' }),
      detailContext('job-execution'),
    );

    expect(response.status).toBe(409);
  });
});

describe('DELETE /api/apis/:id', () => {
  it('deletes the API and cascades to its endpoints', async () => {
    await createApi();

    const response = await deleteApiRoute(
      request('http://localhost/api/apis/job-execution', 'DELETE'),
      detailContext('job-execution'),
    );
    expect(response.status).toBe(204);

    expect(await prisma.api.count()).toBe(0);
    expect(await prisma.endpoint.count()).toBe(0);
  });

  it('returns 404 when the API is already gone', async () => {
    const response = await deleteApiRoute(
      request('http://localhost/api/apis/job-execution', 'DELETE'),
      detailContext('job-execution'),
    );
    expect(response.status).toBe(404);
  });
});

describe('GET /api/categories', () => {
  it('returns categories with usage counts, alphabetically', async () => {
    await createApi({
      ...jobExecution,
      name: 'Alpha API',
      category: 'Zeta',
      endpoints: [{ method: 'GET', path: '/a', summary: 'A' }],
    });
    await createApi({
      ...jobExecution,
      name: 'Beta API',
      category: 'Alpha',
      endpoints: [{ method: 'GET', path: '/b', summary: 'B' }],
    });

    const response = await listCategoriesRoute();
    expect(response.status).toBe(200);

    const body = (await response.json()) as { data: { category: string; count: number }[] };
    expect(body.data).toEqual([
      { category: 'Alpha', count: 1 },
      { category: 'Zeta', count: 1 },
    ]);
  });
});
