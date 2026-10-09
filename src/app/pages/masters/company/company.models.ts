/**
 * Company Master Domain Models & DTOs.
 * Adheres to AGENTS.md Rule 1 (Strict TypeScript, zero unconstrained any).
 */

export interface CompanyGstDetail {
  id?: string;
  companyId?: string;
  address1: string;
  address2?: string | null;
  stateId: string;
  stateName?: string;
  state?: {
    id?: string;
    name?: string;
    nameCode?: string;
  };
  gstNo: string;
}

export interface CompanyItem {
  id: string;
  name: string;
  legalName?: string;
  phone?: string;
  countryId?: string | null;
  country?: {
    id?: string;
    name?: string;
    code?: string;
    callingCode?: string;
    maxMobileLength?: number;
  };
  email?: string;
  address1?: string;
  address2?: string | null;
  stateId?: string;
  state?: {
    id?: string;
    name?: string;
    nameCode?: string;
  };
  cityId?: string;
  city?: {
    id?: string;
    name?: string;
  };
  postalCodeId?: string;
  postalCode?: {
    id?: string;
    code?: string;
  };
  panNo?: string;
  tanNo?: string;
  CIN?: string;
  isActive?: boolean;
  active?: boolean;
  gstDetail?: CompanyGstDetail[];
  clientId?: number;
  createdAt?: string;
  createdBy?: string;
  updateAt?: string | null;
  updateBy?: string | null;
}

export interface CompanyListResponse {
  status: string;
  message?: string;
  data: {
    data: CompanyItem[];
    totalRecords: number;
    page: number;
    limit: number;
  };
}

export interface CreateCompanyPayload {
  name: string;
  legalName: string;
  phone: string;
  countryId?: string | null;
  email: string;
  address1: string;
  address2?: string;
  stateId: string;
  cityId: string;
  postalCodeId: string;
  panNo?: string;
  tanNo?: string;
  CIN?: string;
  active?: boolean;
  gstDetail?: Array<{
    id?: string;
    address1: string;
    address2?: string;
    stateId: string;
    gstNo: string;
  }>;
}

export interface UpdateCompanyPayload extends CreateCompanyPayload {
  id?: string;
}

