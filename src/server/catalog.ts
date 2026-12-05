import { Prisma } from '@prisma/client';
import type { ListParams } from '@/lib/list-params';
import type { CreateApiInput, EndpointInput, UpdateApiInput } from '@/lib/schemas/api';
import { slugify } from '@/lib/slug';
import type { ApiDetail, ApiSummary, CatalogStats, CategoryCount, ListResult } from '@/lib/types';
import { prisma } from './db';
import { ConflictError, NotFoundError } from './errors';
import { toPrismaOrderBy } from './order-by';

/**
 * The catalog service: the only place that talks to Prisma.
 *
 * Reads are used twice — by server components (no HTTP hop) and by the REST
 * handlers — so both surfaces share the same queries and the same rules.
 */

const SUMMARY_SELECT = {
  id: true,
  name: true,
  category: true,
  description: true,
  internal: true,
  updatedAt: true,
  _count: { select: { endpoints: true } },
} satisfies Prisma.ApiSelect;

const DETAIL_SELECT = {
  ...SUMMARY_SELECT,
  createdAt: true,
  endpoints: {
    select: { id: true, method: true, path: true, summary: true },
    // Resource-oriented reading order: /jobs before /jobs/{jobId}/results.
    orderBy: [{ path: 'asc' }, { method: 'asc' }],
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

function toEndpointCreate(endpoint: EndpointInput): Prisma.EndpointCreateWithoutApiInput {
  return { method: endpoint.method, path: endpoint.path, summary: endpoint.summary };
}

/** Search + filter pushed down to SQL (ILIKE via `mode: 'insensitive'`). */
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

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/** Derives a readable, collision-free id ("scheduler" → "scheduler-2"). */
async function generateUniqueId(name: string): Promise<string> {
  const base = slugify(name).slice(0, 72);

  for (let suffix = 1; suffix <= 50; suffix += 1) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    const existing = await prisma.api.findUnique({
      where: { id: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  throw new ConflictError('Could not derive a unique id for this name. Please pick another name.');
}

export async function createApi(input: CreateApiInput): Promise<ApiDetail> {
  const id = await generateUniqueId(input.name);

  try {
    const row = await prisma.api.create({
      data: {
        id,
        name: input.name,
        category: input.category,
        description: input.description,
        internal: input.internal,
        endpoints: { create: input.endpoints.map(toEndpointCreate) },
      },
      select: DETAIL_SELECT,
    });

    return toDetail(row);
  } catch (error) {
    // `name` is unique in the schema; the pre-check above only covers ids.
    if (isUniqueViolation(error)) {
      throw new ConflictError(`An API named “${input.name}” already exists.`);
    }
    throw error;
  }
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
        // Sending endpoints replaces the whole set — the form always sends all of them.
        ...(endpoints
          ? { endpoints: { deleteMany: {}, create: endpoints.map(toEndpointCreate) } }
          : {}),
      },
      select: DETAIL_SELECT,
    });

    return toDetail(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError('That name is already used by another API.');
    }
    throw error;
  }
}

export async function deleteApi(id: string): Promise<void> {
  // deleteMany avoids a P2025 round-trip: the row count tells us if it existed.
  const { count } = await prisma.api.deleteMany({ where: { id } });
  if (count === 0) {
    throw new NotFoundError(`No API with id “${id}”.`);
  }
}
