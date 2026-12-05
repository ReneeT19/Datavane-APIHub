import { listCategories } from '@/server/catalog';
import { ok, toErrorResponse } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/categories → { data: [{ category, count }] }
 * Powers the filter chips and the category suggestions in the editor.
 */
export async function GET(): Promise<Response> {
  try {
    return ok(await listCategories());
  } catch (error) {
    return toErrorResponse(error);
  }
}
