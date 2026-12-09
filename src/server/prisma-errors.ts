// which unique constraint failed, read from a P2002
import { Prisma } from '../generated/prisma/client';

// Prisma 7 changed the way it reports unique constraint violations (meta.target=['name'] is the old way while new Rust-free client and the Postgres adapter it arrives with the constaint name instead), so I need to handle both the old and new formats. 
// The new format is more structured and reliable, but the old format is still used in some cases.
const CONSTRAINT_FIELDS: Record<string, string[]> = {
  Api_pkey: ['id'],
  Api_name_key: ['name'],
  Endpoint_pkey: ['id'],
  Endpoint_apiId_method_path_key: ['apiId', 'method', 'path'],
};

function fieldsFromConstraintName(name: string): string[] {
  const known = CONSTRAINT_FIELDS[name];
  if (known) return known;

  if (/_pkey$/.test(name)) return ['id'];

  const withoutSuffix = name.replace(/_key$/, '');
  const afterTable = withoutSuffix.slice(withoutSuffix.indexOf('_') + 1);
  if (!afterTable || afterTable === withoutSuffix) return [];

  return afterTable.split('_').filter(Boolean);
}

function constraintIndex(error: Prisma.PrismaClientKnownRequestError): string | null {
  const meta = error.meta as
    | {
        target?: unknown;
        driverAdapterError?: { cause?: { constraint?: { index?: unknown } } };
      }
    | undefined;

  const target = meta?.target;
  if (typeof target === 'string') return target;

  const index = meta?.driverAdapterError?.cause?.constraint?.index;
  return typeof index === 'string' ? index : null;
}

export function uniqueConstraintFields(error: unknown): string[] | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return null;
  }

  const target = (error.meta as { target?: unknown } | undefined)?.target;
  if (Array.isArray(target)) {
    return target.filter((field): field is string => typeof field === 'string');
  }

  const index = constraintIndex(error);
  if (index) {
    return /^[A-Z][A-Za-z0-9]*_(pkey|[A-Za-z0-9]+(_[A-Za-z0-9]+)*_key)$/.test(index)
      ? fieldsFromConstraintName(index)
      : [index];
  }

  const parenthesised = /\(([^)]*)\)/.exec(error.message);
  return parenthesised?.[1]
    ? parenthesised[1]
        .split(/[`,()\s]+/)
        .map((field) => field.trim())
        .filter(Boolean)
    : [];
}
