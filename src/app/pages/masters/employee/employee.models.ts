/**
 * Employee Master Data Models & Contracts.
 * Matches TMS employee/search-employee and employee/details-employee contracts.
 */

export interface EmployeeItem {
  id: string;
  employeeCode?: string;
  autoCodeGenerated?: boolean;
  firstName: string;
  middleName?: string;
  lastName: string;
  fullName?: string;
  email: string;
  countryId?: string;
  phoneNumber?: string;
  dob?: string | Date;
  doj?: string | Date;
  departmentId?: string;
  roleId?: string;
  designationId?: string;
  department?: { id: string; nameCode: string };
  role?: { id: string; nameCode: string };
  designation?: { id: string; codeValue: string };
  clientId?: string | number;
  companyId?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface DepartmentOption {
  id: string;
  name: string;
}

export interface RoleOption {
  id: string;
  name: string;
}

export interface DesignationOption {
  id: string;
  name: string;
}

export interface EmployeeQueryFilter {
  search?: string;
  departmentId?: string;
  roleId?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface EmployeeListResponse {
  items: EmployeeItem[];
  totalRecords: number;
  page?: number;
  pageSize?: number;
}
