import type { NextRequest } from 'next/server';
import { parseListParams } from '@/lib/list-params';
import { createApiSchema } from '@/lib/schemas/api';
import { createApi, listApis } from '@/server/catalog';
import { created, ok, readJson, toErrorResponse, zodFailure } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest): Promise<Response> {
  try {
    const params = parseListParams(Object.fromEntries(request.nextUrl.searchParams));
    const result = await listApis(params);
    return ok(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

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
