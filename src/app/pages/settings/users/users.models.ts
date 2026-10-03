/**
 * User Management — Data Models
 * Matches TMS user/search-user and user/details-user API contracts.
 */

export interface UserItem {
  id: string;
  username?: string;
  fullName: string;
  email: string;
  phone?: string;
  roleId?: string;
  roleName?: string;
  locationId?: string;
  branchId?: string;
  branchName?: string;
  companyId?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserQueryFilter {
  search?: string;
  roleId?: string;
  branchId?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface UserListResponse {
  items: UserItem[];
  totalRecords: number;
  page: number;
  pageSize: number;
}

export interface CreateUserPayload {
  fullName: string;
  email: string;
  phone?: string;
  roleId?: string;
  branchId?: string;
  password?: string;
  isActive?: boolean;
}

export type UpdateUserPayload = Partial<Omit<CreateUserPayload, 'password'>>;

export interface RoleLookupItem {
  id: string;
  roleName: string;
  roleCode?: string;
}

export interface BranchLookupItem {
  id: string;
  branchName: string;
  branchCode?: string;
}
