import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { uniqueConstraintFields } from '@/server/prisma-errors';

function p2002(
  options: { target?: unknown; message?: string } = {},
): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(
    options.message ?? 'Unique constraint failed on the fields: (`name`)',
    {
      code: 'P2002',
      clientVersion: 'test',
      ...(options.target === undefined ? {} : { meta: { target: options.target } }),
    },
  );
}

describe('uniqueConstraintFields', () => {
  it('reads a single name conflict', () => {
    expect(uniqueConstraintFields(p2002({ target: ['name'] }))).toEqual(['name']);
  });

  it('reads a composite endpoint conflict', () => {
    expect(uniqueConstraintFields(p2002({ target: ['apiId', 'method', 'path'] }))).toEqual([
      'apiId',
      'method',
      'path',
    ]);
  });

  it('accepts a string target', () => {
    expect(uniqueConstraintFields(p2002({ target: 'name' }))).toEqual(['name']);
  });

  it('falls back to the error message when meta is missing', () => {
    expect(
      uniqueConstraintFields(
        p2002({ message: 'Unique constraint failed on the fields: (`name`)' }),
      ),
    ).toEqual(['name']);
    expect(
      uniqueConstraintFields(
        p2002({ message: 'Unique constraint failed on the fields: (`apiId`,`method`,`path`)' }),
      ),
    ).toEqual(['apiId', 'method', 'path']);
  });

  it('ignores anything that is not a P2002', () => {
    const notFound = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: 'test',
    });

    expect(uniqueConstraintFields(notFound)).toBeNull();
    expect(uniqueConstraintFields(new Error('boom'))).toBeNull();
    expect(uniqueConstraintFields(null)).toBeNull();
  });
});
