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
  clientId?: string | number;
  name: string;
  displayName: string;
  clientCode?: string;
  clientName?: string;
  email: string;
  mobile?: string;
  phone?: string;
  employeeCount?: number;
  countryId?: string | number;
  countryCode?: string;
  address1?: string;
  address2?: string;
  stateId?: string;
  cityId?: string;
  postalCodeId?: string;
  state?: { id: string; nameCode: string; stateCode?: string };
  city?: { id: string; name: string };
  postalCode?: { id: string; code: string; area?: any };
  panNo?: string;
  gstNo?: string;
  tanNo?: string;
  isActive: boolean;
  apiModules?: any[];
  statusHistory?: any[];
  components?: any[];
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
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
