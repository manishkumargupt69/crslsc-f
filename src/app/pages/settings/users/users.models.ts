export interface UserItem {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  branch: string;
  companyId?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserQueryFilter {
  search?: string;
  role?: string;
  branch?: string;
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
