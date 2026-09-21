export interface BranchItem {
  id: string;
  branchCode: string;
  branchName: string;
  branchType: 'Hub' | 'Regional Office' | 'Warehouse' | 'Spoke' | string;
  companyId?: string;
  phone: string;
  email: string;
  addressLine1: string;
  city: string;
  state?: string;
  postalCode?: string;
  country?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BranchQueryFilter {
  search?: string;
  branchType?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface BranchListResponse {
  items: BranchItem[];
  totalRecords: number;
  page: number;
  pageSize: number;
}
