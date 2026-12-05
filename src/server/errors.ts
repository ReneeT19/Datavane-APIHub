import type { ApiErrorCode } from '@/lib/types';

/**
 * Expected failures (404, 409, bad JSON) are thrown as AppError subclasses and
 * translated to the JSON error envelope in `src/server/http.ts`. Anything else
 * is a bug and becomes a 500 with a server-side log.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: { field: string; message: string }[];

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: { field: string; message: string }[],
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'The requested resource does not exist.') {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'CONFLICT', message);
    this.name = 'ConflictError';
  }
}
