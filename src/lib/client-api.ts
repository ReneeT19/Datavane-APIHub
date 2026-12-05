import type { ApiErrorCode, ApiFailure } from './types';

export type RequestResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: ApiFailure['error'] };

const NETWORK_ERROR: ApiFailure['error'] = {
  code: 'NETWORK_ERROR',
  message: 'Could not reach the API. Check that the database and dev server are running.',
};

function extractError(payload: unknown, status: number): ApiFailure['error'] {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof (payload as ApiFailure).error === 'object'
  ) {
    const error = (payload as ApiFailure).error;
    if (typeof error.message === 'string') return error;
  }

  return {
    code: (status >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_ERROR') as ApiErrorCode,
    message: 'The request failed. Please try again.',
  };
}

/**
 * Thin `fetch` wrapper used by client components. Keeping it tiny (and shared)
 * means the form and the delete button speak exactly the same error contract.
 */
export async function requestJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<RequestResult<T>> {
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    return { ok: false, status: 0, error: NETWORK_ERROR };
  }

  // 204 No Content (DELETE) has no body to parse.
  if (response.status === 204) {
    return { ok: true, data: undefined as T };
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    return { ok: false, status: response.status, error: extractError(payload, response.status) };
  }

  return { ok: true, data: (payload as { data: T }).data };
}
