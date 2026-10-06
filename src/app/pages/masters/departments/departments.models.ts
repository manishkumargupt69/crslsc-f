/**
 * Department Master Data Contracts.
 * Matches TMS Department Master and backend API models.
 */

export interface DepartmentItem {
  id: string;
  name: string;
  description?: string;
  hodId?: string;
  hod?: {
    id: string;
    nameCode: string;
  };
  clientId?: string | number;
  companyId?: string;
  company?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DepartmentQueryPayload {
  page: number;
  limit: number;
  search?: {
    name?: string;
  };
  filters?: Record<string, any>;
  sortBy?: string;
  sortOrder?: string;
  include?: Record<string, any>;
}

export interface DepartmentListResponse {
  data: DepartmentItem[];
  totalRecords: number;
}
