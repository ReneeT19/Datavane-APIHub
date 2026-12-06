import { Prisma } from '@prisma/client';

/**
 * Database constraints, not pre-flight checks, decide whether a value is free —
 * a check followed by an insert is a race two concurrent requests can lose.
 *
 * This helper reads a Prisma unique-constraint (P2002) error and returns the
 * fields that actually collided, so "id" and "name" conflicts can be reported
 * (and handled) differently instead of both being called "duplicate name".
 */
export function uniqueConstraintFields(error: unknown): string[] | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return null;
  }

  const target = error.meta?.target;

  if (Array.isArray(target)) {
    return target.filter((field): field is string => typeof field === 'string');
  }

  if (typeof target === 'string') {
    return [target];
  }

  // Fallback: the message looks like `Unique constraint failed on the fields: (`name`)`.
  const parenthesised = /\(([^)]*)\)/.exec(error.message);
  return parenthesised?.[1]
    ? parenthesised[1]
        .split(/[`,()\s]+/)
        .map((field) => field.trim())
        .filter(Boolean)
    : [];
}
