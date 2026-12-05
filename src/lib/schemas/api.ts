import { z } from 'zod';

/**
 * Single source of truth for APIHub's validation rules.
 *
 * The exact same schemas run in three places:
 *   1. the browser form (instant feedback),
 *   2. the REST layer (PATCH/POST bodies — never trust the client),
 *   3. `prisma/seed.ts` (guards the provided apis.json fixture).
 */
export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

export const httpMethodSchema = z.enum(HTTP_METHODS);

/** Slug format used for `Api.id` — readable URLs such as /apis/job-execution. */
export const API_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Paths may contain placeholders, e.g. /jobs/{jobId}/results, and reserved
 * segments such as /users/@me. Spaces and free-form text are rejected.
 */
const ENDPOINT_PATH_PATTERN = /^\/[A-Za-z0-9\-._/{}:@]*$/;

export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(80, 'Name must be 80 characters or fewer.');

export const categorySchema = z
  .string()
  .trim()
  .min(2, 'Category must be at least 2 characters.')
  .max(40, 'Category must be 40 characters or fewer.');

export const descriptionSchema = z
  .string()
  .trim()
  .min(10, 'Description must be at least 10 characters.')
  .max(280, 'Description must be 280 characters or fewer.');

export const endpointInputSchema = z.object({
  method: httpMethodSchema,
  path: z
    .string()
    .trim()
    .min(1, 'Path is required.')
    .max(200, 'Path must be 200 characters or fewer.')
    .regex(ENDPOINT_PATH_PATTERN, 'Path must start with "/" and contain no spaces.'),
  summary: z
    .string()
    .trim()
    .min(1, 'Summary is required.')
    .max(140, 'Summary must be 140 characters or fewer.'),
});

/** Rejects duplicate METHOD + path pairs inside one API (the DB also enforces it). */
function findDuplicateEndpoints(endpoints: { method: string; path: string }[]): number[] {
  const seen = new Set<string>();
  const duplicates: number[] = [];

  endpoints.forEach((endpoint, index) => {
    const key = `${endpoint.method} ${endpoint.path}`;
    if (seen.has(key)) duplicates.push(index);
    else seen.add(key);
  });

  return duplicates;
}

export const endpointListSchema = z
  .array(endpointInputSchema)
  .min(1, 'An API needs at least one endpoint.')
  .max(50, 'An API can have at most 50 endpoints.')
  .superRefine((endpoints, ctx) => {
    for (const index of findDuplicateEndpoints(endpoints)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, 'path'],
        message: 'This method + path combination is already listed.',
      });
    }
  });

/** Fields required when creating an API (id is derived server-side). */
export const createApiSchema = z.object({
  name: nameSchema,
  category: categorySchema,
  description: descriptionSchema,
  internal: z.boolean().default(false),
  endpoints: endpointListSchema,
});

/** PATCH semantics: every field optional, but an empty patch is meaningless. */
export const updateApiSchema = z
  .object({
    name: nameSchema,
    category: categorySchema,
    description: descriptionSchema,
    internal: z.boolean(),
    endpoints: endpointListSchema,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Provide at least one field to update.',
  });

/** Shape of one record in the provided apis.json fixture. */
export const apiSeedSchema = z.object({
  id: z.string().min(1).max(80).regex(API_ID_PATTERN, 'id must be a kebab-case slug.'),
  name: nameSchema,
  category: categorySchema,
  description: descriptionSchema,
  internal: z.boolean(),
  endpoints: endpointListSchema,
});

export const apiFixtureSchema = z
  .array(apiSeedSchema)
  .min(1, 'apis.json must contain at least one API.');

export type CreateApiInput = z.infer<typeof createApiSchema>;
export type UpdateApiInput = z.infer<typeof updateApiSchema>;
export type EndpointInput = z.infer<typeof endpointInputSchema>;
export type ApiSeed = z.infer<typeof apiSeedSchema>;

export interface FieldError {
  /** Dot-path of the invalid field, e.g. "endpoints.2.path" or "" for the whole body. */
  field: string;
  message: string;
}

/** Zod issues → a flat list the form can map onto inputs. */
export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

/** Human-readable summary used as the top-level 422 message. */
export function toErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'The request body is invalid.';
}
