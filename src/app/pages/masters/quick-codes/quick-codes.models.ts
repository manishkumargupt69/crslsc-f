/**
 * Quick Code Data Models and Filter Contracts.
 * Follows AGENTS.md Rule 1 (Strict TypeScript) and Rule 4 (Minimal API Payloads).
 */

export interface QuickCodeItem {
  id: string;
  codeType: string;
  codeValue: string;
  moduleName?: string;
  description?: string;
  isActive: boolean;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuickCodeQueryFilter {
  search?: string;
  codeType?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface QuickCodeListResponse {
  items: QuickCodeItem[];
  totalRecords: number;
  page?: number;
  pageSize?: number;
}
