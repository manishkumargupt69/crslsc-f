/**
 * Client Master Data Contracts.
 * Follows AGENTS.md Rule 1 (Strict TypeScript) and Rule 4 (Minimal API Payloads).
 */

export interface ClientAddress {
  addressType: string;
  addressLine1: string;
  city: string;
  postalCode?: string;
}

export interface ClientItem {
  id: string;
  clientCode: string;
  clientName: string;
  email: string;
  phone?: string;
  isActive: boolean;
  addresses?: ClientAddress[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientQueryFilter {
  search?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ClientListResponse {
  items: ClientItem[];
  totalRecords: number;
  page?: number;
  pageSize?: number;
}
