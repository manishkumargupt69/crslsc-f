/**
 * Branch Master — Data Models
 * Matches TMS location/search-location, location/details-location API contracts.
 */

export interface BranchStatusLookupItem {
  id: string;
  codeValue: string;
}

export interface BranchTypeLookupItem {
  id: string;
  codeValue: string;
}

export interface UserManagerLookupItem {
  id: string;
  nameCode?: string;
  name?: string;
}

export interface OfferedServiceLookupItem {
  id: string;
  nameCode?: string;
  name?: string;
}

export interface ZoneLookupItem {
  id: string;
  nameCode?: string;
  name?: string;
}

export interface CountryLookupItem {
  id: string;
  nameCode?: string;
  name?: string;
}

export interface BranchItem {
  id: string;
  branchCode: string;
  branchName: string;
  branchStatusId?: string;
  branchStatus?: { id?: string; codeValue?: string };
  branchTypes?: Array<{ id?: string; typeId?: string; type?: { id?: string; codeValue?: string } }>;
  branchOpenDate?: string | Date;
  branchManagerId?: string;
  branchManager?: { id?: string; nameCode?: string; name?: string };
  offeredService?: Array<{ id?: string; serviceId?: string; service?: { id?: string; nameCode?: string; name?: string } }>;
  branchAddress1?: string;
  branchAddress2?: string;
  stateId?: string;
  state?: { id?: string; nameCode?: string; name?: string };
  cityId?: string;
  city?: { id?: string; name?: string };
  postalCodeId?: string;
  postalCode?: { id?: string; code?: string; area?: any[] };
  latitude?: number | null;
  longitude?: number | null;
  zoneId?: string;
  zone?: { id?: string; nameCode?: string; name?: string };
  contactPerson?: string;
  contactPhone?: string;
  phone?: string;
  contactEmail?: string;
  email?: string;
  countryId?: string;
  country?: { id?: string; nameCode?: string; name?: string };
  clientId?: string;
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
  branchStatusId: string;
  branchTypes: Array<{ typeId: string }>;
  branchOpenDate: string;
  branchManagerId: string;
  offeredService?: Array<{ serviceId: string }>;
  branchAddress1: string;
  branchAddress2?: string;
  stateId: string;
  cityId: string;
  postalCodeId: string;
  latitude?: number | null;
  longitude?: number | null;
  zoneId?: string | null;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  countryId?: string | null;
}

export type UpdateBranchPayload = Partial<CreateBranchPayload> & { id: string };
