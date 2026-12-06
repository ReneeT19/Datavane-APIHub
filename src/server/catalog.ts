import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { ListParams } from '@/lib/list-params';
import type { CreateApiInput, EndpointInput, UpdateApiInput } from '@/lib/schemas/api';
import { slugify } from '@/lib/slug';
import type { ApiDetail, ApiSummary, CatalogStats, CategoryCount, ListResult } from '@/lib/types';
import { prisma } from './db';
import { ConflictError, NotFoundError } from './errors';
import { toPrismaOrderBy } from './order-by';
import { uniqueConstraintFields } from './prisma-errors';

/**
 * The catalog service: the only place that talks to Prisma.
 *
 * Reads are used twice — by server components (no HTTP hop) and by the REST
 * handlers — so both surfaces share the same queries and the same rules.
 */

/** Endpoints are always read in the author's order (position), never alphabetically. */
const ENDPOINT_ORDER: Prisma.EndpointOrderByWithRelationInput[] = [
  { position: 'asc' },
  { id: 'asc' },
];

const SUMMARY_SELECT = {
  id: true,
  name: true,
  category: true,
  description: true,
  internal: true,
  updatedAt: true,
  _count: { select: { endpoints: true } },
  // Cards show real endpoints instead of only a count; three keeps the query small.
  endpoints: {
    select: { method: true, path: true },
    orderBy: ENDPOINT_ORDER,
    take: 3,
  },
} satisfies Prisma.ApiSelect;

const DETAIL_SELECT = {
  ...SUMMARY_SELECT,
  createdAt: true,
  endpoints: {
    select: { id: true, method: true, path: true, summary: true },
    orderBy: ENDPOINT_ORDER,
  },
} satisfies Prisma.ApiSelect;

type SummaryRow = Prisma.ApiGetPayload<{ select: typeof SUMMARY_SELECT }>;
type DetailRow = Prisma.ApiGetPayload<{ select: typeof DETAIL_SELECT }>;

function toSummary(row: SummaryRow): ApiSummary {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    internal: row.internal,
    endpointCount: row._count.endpoints,
    previewEndpoints: row.endpoints.map((endpoint) => ({
      method: endpoint.method,
      path: endpoint.path,
    })),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toDetail(row: DetailRow): ApiDetail {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    internal: row.internal,
    endpointCount: row.endpoints.length,
    endpoints: row.endpoints.map((endpoint) => ({
      id: endpoint.id,
      method: endpoint.method,
      path: endpoint.path,
      summary: endpoint.summary,
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The array order is the display order, stored explicitly as `position`. */
function toEndpointRows(endpoints: EndpointInput[]): Prisma.EndpointCreateWithoutApiInput[] {
  return endpoints.map((endpoint, position) => ({
    method: endpoint.method,
    path: endpoint.path,
    summary: endpoint.summary,
    position,
  }));
}

/** Search + filters pushed down to SQL (ILIKE via `mode: 'insensitive'`). */
function buildWhere(params: ListParams): Prisma.ApiWhereInput {
  const where: Prisma.ApiWhereInput = {};

  if (params.q) {
    where.OR = [
      { name: { contains: params.q, mode: 'insensitive' } },
      { description: { contains: params.q, mode: 'insensitive' } },
      { category: { contains: params.q, mode: 'insensitive' } },
      {
        endpoints: {
          some: {
            OR: [
              { path: { contains: params.q, mode: 'insensitive' } },
              { summary: { contains: params.q, mode: 'insensitive' } },
            ],
          },
        },
      },
    ];
  }

  if (params.category) {
    where.category = { equals: params.category, mode: 'insensitive' };
  }

  if (params.internal !== 'all') {
    where.internal = params.internal === 'true';
  }

  // "Show me everything that exposes a DELETE route", without polluting text search
  // (a query for "get" would otherwise match nearly every API).
  if (params.method !== 'all') {
    where.endpoints = { some: { method: params.method } };
  }

  return where;
}

export async function listApis(params: ListParams): Promise<ListResult> {
  const where = buildWhere(params);

  const [rows, total] = await Promise.all([
    prisma.api.findMany({
      where,
      orderBy: toPrismaOrderBy(params.sort),
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
      select: SUMMARY_SELECT,
    }),
    prisma.api.count({ where }),
  ]);

  return {
    items: rows.map(toSummary),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.ceil(total / params.pageSize),
    },
  };
}

export async function getApiById(id: string): Promise<ApiDetail | null> {
  const row = await prisma.api.findUnique({ where: { id }, select: DETAIL_SELECT });
  return row ? toDetail(row) : null;
}

export async function listCategories(): Promise<CategoryCount[]> {
  const groups = await prisma.api.groupBy({
    by: ['category'],
    _count: { _all: true },
    orderBy: { category: 'asc' },
  });

  return groups.map((group) => ({ category: group.category, count: group._count._all }));
}

export async function getCatalogStats(): Promise<CatalogStats> {
  const [apiCount, endpointCount, categories] = await Promise.all([
    prisma.api.count(),
    prisma.endpoint.count(),
    prisma.api.groupBy({ by: ['category'] }),
  ]);

  return { apiCount, endpointCount, categoryCount: categories.length };
}

const MAX_ID_ATTEMPTS = 3;

/**
 * Creates an API with a readable, collision-safe id.
 *
 * Attempt 1 uses the slug of the name. If that id is already taken — including by a
 * concurrent request that won the race — the insert fails with a unique constraint
 * on `id` and we retry with a short random suffix. There is deliberately no
 * "is this id free?" pre-check: between the check and the insert another request
 * can take the same id.
 */
export async function createApi(input: CreateApiInput): Promise<ApiDetail> {
  const baseId = slugify(input.name).slice(0, 72);

  for (let attempt = 1; attempt <= MAX_ID_ATTEMPTS; attempt += 1) {
    const id = attempt === 1 ? baseId : `${baseId}-${randomUUID().slice(0, 8)}`;

    try {
      const row = await prisma.api.create({
        data: {
          id,
          name: input.name,
          category: input.category,
          description: input.description,
          internal: input.internal,
          endpoints: { create: toEndpointRows(input.endpoints) },
        },
        select: DETAIL_SELECT,
      });

      return toDetail(row);
    } catch (error) {
      const fields = uniqueConstraintFields(error);
      if (!fields) throw error;

      // The name is the only other uniqueness rule a user can see; say so precisely.
      if (fields.includes('name')) {
        throw new ConflictError(`An API named “${input.name}” already exists.`);
      }

      if (fields.includes('id')) continue;

      throw new ConflictError('That value is already in use by another API.');
    }
  }

  throw new ConflictError('Could not allocate a unique id for this API. Please try again.');
}

export async function updateApi(id: string, patch: UpdateApiInput): Promise<ApiDetail> {
  const existing = await prisma.api.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new NotFoundError(`No API with id “${id}”.`);
  }

  const { endpoints, ...fields } = patch;

  try {
    const row = await prisma.api.update({
      where: { id },
      data: {
        ...fields,
        // Sending endpoints replaces the whole set — the form always sends all of them,
        // in display order, which is then persisted as `position`.
        ...(endpoints ? { endpoints: { deleteMany: {}, create: toEndpointRows(endpoints) } } : {}),
      },
      select: DETAIL_SELECT,
    });

    return toDetail(row);
  } catch (error) {
    const fields = uniqueConstraintFields(error);
    if (!fields) throw error;

    if (fields.includes('name')) {
      throw new ConflictError('That name is already used by another API.');
    }

    throw new ConflictError('That value is already in use by another API.');
  }
}

export async function deleteApi(id: string): Promise<void> {
  // deleteMany avoids a P2025 round-trip: the row count tells us if it existed.
  const { count } = await prisma.api.deleteMany({ where: { id } });
  if (count === 0) {
    throw new NotFoundError(`No API with id “${id}”.`);
  }
}
