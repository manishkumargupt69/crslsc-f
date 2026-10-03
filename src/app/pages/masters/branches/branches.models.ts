/**
 * Branch Master — Data Models
 * Matches TMS branch/search-branch and branch/details-branch API contracts.
 */

export interface BranchGstDetail {
  address1: string;
  address2?: string | null;
  stateId: string;
  stateName?: string;
  gstNo?: string;
}

export interface BranchItem {
  id: string;
  branchCode: string;
  branchName: string;
  branchType: string;
  companyId?: string;
  phone?: string;
  email?: string;
  address1?: string;
  address2?: string;
  stateId?: string;
  stateName?: string;
  cityId?: string;
  cityName?: string;
  postalCodeId?: string;
  postalCode?: string;
  country?: string;
  panNo?: string;
  tanNo?: string;
  CIN?: string;
  isActive: boolean;
  gstDetail?: BranchGstDetail[];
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

export interface CreateBranchPayload {
  branchCode: string;
  branchName: string;
  branchType: string;
  companyId?: string;
  phone?: string;
  email?: string;
  address1?: string;
  address2?: string;
  stateId?: string;
  cityId?: string;
  postalCodeId?: string;
  panNo?: string;
  tanNo?: string;
  CIN?: string;
  isActive?: boolean;
  gstDetail?: Array<{
    address1: string;
    address2?: string;
    stateId: string;
    gstNo?: string;
  }>;
}

export type UpdateBranchPayload = Partial<CreateBranchPayload>;
