export interface PermissionItem {
  id: string;
  code: string;
  name: string;
  module: string;
  description?: string;
}

export interface PermissionMatrixGroup {
  module: string;
  permissions: PermissionItem[];
}

export interface RoleItem {
  id: string;
  roleCode: string;
  roleName: string;
  description: string;
  permissions: string[];
  isSystemRole?: boolean;
  isActive: boolean;
  userCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleQueryFilter {
  search?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface RoleListResponse {
  items: RoleItem[];
  totalRecords: number;
  page: number;
  pageSize: number;
}
