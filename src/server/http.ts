// response envelope and error mapping for every route handler
import { Prisma } from '../generated/prisma/client';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { toErrorMessage, toFieldErrors, type FieldError } from '@/lib/schemas/api';
import { AppError } from './errors';

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data } satisfies { data: T }, { status });
}

export function created<T>(data: T): NextResponse {
  return ok(data, 201);
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export function failure(
  status: number,
  code: string,
  message: string,
  details?: FieldError[],
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(details && details.length > 0 ? { details } : {}) } },
    { status },
  );
}

export function zodFailure(error: ZodError): NextResponse {
  return failure(422, 'VALIDATION_ERROR', toErrorMessage(error), toFieldErrors(error));
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
  }
}

export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return zodFailure(error);
  }

  if (error instanceof AppError) {
    return failure(error.status, error.code, error.message, error.details);
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return failure(409, 'CONFLICT', 'That value already exists. Names must be unique.');
    }
    if (error.code === 'P2025') {
      return failure(404, 'NOT_FOUND', 'The requested resource does not exist.');
    }
  }

  console.error('[apihub] unhandled route error:', error);
  return failure(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
}
