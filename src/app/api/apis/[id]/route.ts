import type { NextRequest } from 'next/server';
import { updateApiSchema } from '@/lib/schemas/api';
import { deleteApi, getApiById, updateApi } from '@/server/catalog';
import { NotFoundError } from '@/server/errors';
import { noContent, ok, readJson, toErrorResponse, zodFailure } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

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

export async function DELETE(_request: NextRequest, { params }: RouteContext): Promise<Response> {
  try {
    const { id } = await params;
    await deleteApi(id);
    return noContent();
  } catch (error) {
    return toErrorResponse(error);
  }
}
