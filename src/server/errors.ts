// expected failures (404, 409, 400) travel as AppError subclasses
import type { ApiErrorCode } from '@/lib/types';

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
