import type { NextRequest } from 'next/server';
import { parseListParams } from '@/lib/list-params';
import { createApiSchema } from '@/lib/schemas/api';
import { createApi, listApis } from '@/server/catalog';
import { created, ok, readJson, toErrorResponse, zodFailure } from '@/server/http';

// Prisma needs the Node.js runtime (not Edge), and the catalog must never be
// cached: the demo edits data live and the list should reflect it immediately.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/apis?q=&category=&internal=all|true|false&sort=name-asc&page=1&pageSize=10
 * → { data: { items, meta } }
 */
export async function GET(request: NextRequest): Promise<Response> {
  try {
    const params = parseListParams(Object.fromEntries(request.nextUrl.searchParams));
    const result = await listApis(params);
    return ok(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * POST /api/apis
 * body: { name, category, description, internal?, endpoints: [{ method, path, summary }] }
 * → 201 { data: ApiDetail }
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const body = await readJson(request);
    const parsed = createApiSchema.safeParse(body);
    if (!parsed.success) return zodFailure(parsed.error);

    return created(await createApi(parsed.data));
  } catch (error) {
    return toErrorResponse(error);
  }
}
