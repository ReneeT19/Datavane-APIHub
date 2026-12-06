import type { HttpMethod } from './schemas/api';

/** Plain DTOs shared by server components, client components and tests. */
export interface EndpointDto {
  id: string;
  method: HttpMethod;
  path: string;
  summary: string;
}

/** One row on the catalog list — no endpoints payload, just a short preview. */
export interface ApiSummary {
  id: string;
  name: string;
  category: string;
  description: string;
  internal: boolean;
  endpointCount: number;
  /** First endpoints in author-defined order, for the card preview. */
  previewEndpoints: { method: HttpMethod; path: string }[];
  updatedAt: string;
}

export interface ApiDetail {
  id: string;
  name: string;
  category: string;
  description: string;
  internal: boolean;
  endpointCount: number;
  endpoints: EndpointDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ListMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ListResult {
  items: ApiSummary[];
  meta: ListMeta;
}

export interface CatalogStats {
  apiCount: number;
  endpointCount: number;
  categoryCount: number;
}

export interface CategoryCount {
  category: string;
  count: number;
}

/** Response envelope: every endpoint returns `{ data }` or `{ error }`. */
export interface ApiSuccess<T> {
  data: T;
}

export interface ApiFailure {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: { field: string; message: string }[];
  };
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INVALID_JSON'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR';
