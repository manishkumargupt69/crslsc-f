/**
 * Role Master Models & Contracts.
 * Strictly scoped to Global Role Master CRUD (/masterData/global/role).
 */

export interface RoleItem {
  id?: string;
  code?: string;
  roleName: string;
  admin: boolean;
  nameCode?: string;
  clientId?: string | number;
  companyId?: string | number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleQueryFilter {
  page?: number;
  limit?: number;
  search?: {
    name?: string;
    roleName?: string;
  } | string;
  sort?: Record<string, 'asc' | 'desc' | string>;
  filters?: Record<string, any>;
}

export interface RoleListResponse {
  status?: string;
  message?: string;
  data?: {
    data?: RoleItem[];
    totalRecords?: number;
  };
}

export interface RoleDetailResponse {
  status?: string;
  message?: string;
  data?: {
    data?: RoleItem;
  } | RoleItem;
}
