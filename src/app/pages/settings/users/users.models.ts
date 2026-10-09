/**
 * User Management — Data Models
 * Matches TMS user/search-user, user/details-user, and full relational API contracts.
 */

export type UserType = 'VENDOR' | 'CUSTOMER' | 'EMPLOYEE' | 'DRIVER' | 'VENDORTEAM';

export interface UserCompanyAssignment {
  companyId: string;
  userBranch: string[];
  userRole: string[];
}

export interface UserItem {
  id: string;
  userId?: string;
  username?: string;
  name: string;
  fullName?: string;
  userType: UserType;
  email: string;
  mobile?: string;
  phone?: string;
  countryId?: string;
  dob?: string | Date;
  employeeId?: string;
  employeeCode?: string;
  vendorId?: string;
  vendorTeamId?: string;
  driverId?: string;
  customerId?: string;
  departmentId?: string;
  stateId?: string;
  cityId?: string;
  postalCodeId?: string;
  userVendor?: string[];
  userCustomer?: string[];
  userCompany?: UserCompanyAssignment[];
  roleId?: string;
  roleName?: string;
  locationId?: string;
  branchId?: string;
  branchName?: string;
  companyId?: string;
  isActive: boolean;
  employee?: any;
  vendor?: any;
  driver?: any;
  customer?: any;
  department?: any;
  state?: any;
  city?: any;
  postalCode?: any;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface UserQueryFilter {
  search?: string;
  roleId?: string;
  branchId?: string;
  isActive?: boolean;
  filters?: Record<string, any>;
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
  userType: UserType;
  name: string;
  email: string;
  userId: string;
  countryId?: string;
  mobile?: string;
  pwdHash?: string;
  dob?: string;
  employeeId?: string;
  vendorId?: string;
  vendorTeamId?: string;
  driverId?: string;
  customerId?: string;
  departmentId?: string;
  stateId?: string;
  cityId?: string;
  postalCodeId?: string;
  userVendor?: string[];
  userCustomer?: string[];
  userCompany?: UserCompanyAssignment[];
  isActive?: boolean;
}

export type UpdateUserPayload = Partial<Omit<CreateUserPayload, 'pwdHash'>>;

export interface SelectOption {
  label: string;
  value: string;
  data?: any;
}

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

export interface CompanyLookupItem {
  id: string;
  name: string;
  companyName?: string;
  companyCode?: string;
}

export interface DepartmentLookupItem {
  id: string;
  name: string;
  nameCode?: string;
}

export interface StateLookupItem {
  id: string;
  name: string;
  nameCode?: string;
  stateCode?: string;
}

export interface CityLookupItem {
  id: string;
  name: string;
  nameCode?: string;
}

export interface PostalCodeLookupItem {
  id: string;
  code: string;
  name?: string;
  cityId?: string;
}

export interface PartyLookupItem {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  mobile?: string;
  dob?: string | Date;
  departmentId?: string;
  stateId?: string;
  cityId?: string;
  postalCodeId?: string;
  [key: string]: unknown;
}
