import type { NextRequest } from 'next/server';
import { updateApiSchema } from '@/lib/schemas/api';
import { deleteApi, getApiById, updateApi } from '@/server/catalog';
import { NotFoundError } from '@/server/errors';
import { noContent, ok, readJson, toErrorResponse, zodFailure } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  // Next.js 15 passes dynamic params as a promise.
  params: Promise<{ id: string }>;
}

/** GET /api/apis/:id → { data: ApiDetail } */
export async function GET(_request: NextRequest, { params }: RouteContext): Promise<Response> {
  try {
    const { id } = await params;
    const api = await getApiById(id);
    if (!api) throw new NotFoundError(`No API with id “${id}”.`);
    return ok(api);
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * PATCH /api/apis/:id — partial update.
 * Providing `endpoints` replaces the whole endpoint list (that is what the form sends).
 * → { data: ApiDetail }
 */
export async function PATCH(request: NextRequest, { params }: RouteContext): Promise<Response> {
  try {
    const { id } = await params;
    const body = await readJson(request);
    const parsed = updateApiSchema.safeParse(body);
    if (!parsed.success) return zodFailure(parsed.error);

    return ok(await updateApi(id, parsed.data));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** DELETE /api/apis/:id → 204 (endpoints are removed by the FK cascade). */
export async function DELETE(_request: NextRequest, { params }: RouteContext): Promise<Response> {
  try {
    const { id } = await params;
    await deleteApi(id);
    return noContent();
  } catch (error) {
    return toErrorResponse(error);
  }
}
