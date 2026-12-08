// dtos shared by server components, client components and tests
import type { HttpMethod } from './schemas/api';

interface EndpointDto {
  id: string;
  method: HttpMethod;
  path: string;
  summary: string;
}

export interface ApiSummary {
  id: string;
  name: string;
  category: string;
  description: string;
  internal: boolean;
  endpointCount: number;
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
