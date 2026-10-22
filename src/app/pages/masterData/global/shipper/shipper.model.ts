export interface ShipperContactPayload {
  id?: string;
  roleId: string;
  contactName: string;
  countryCallingCode?: string;
  phone: string;
  email: string;
}

export interface ShipperContactItem extends ShipperContactPayload {
  roleName?: string;
  countryId?: string | null;
}

export interface CreateShipperPayload {
  companyName: string;
  cin: string;
  shipperTypeId: string;
  address: string;
  countryId: string;
  stateId: string;
  cityId: string;
  postalCodeId: string;
  expiryDate: string;
  domainId: string;
  serviceId: string;
  subServiceId: string;
  isActive: boolean;
  contacts: ShipperContactPayload[];
}

export interface UpdateShipperPayload {
  companyName: string;
  cin: string;
  shipperTypeId: string;
  address: string;
  countryId: string;
  stateId: string;
  cityId: string;
  postalCodeId: string;
  expiryDate: string;
  domainId: string;
  serviceId: string;
  subServiceId: string;
  isActive: boolean;
  contacts: ShipperContactPayload[];
}

export interface ShipperSearchPayload {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc' | string;
  search?: Record<string, string>;
  filters?: Record<string, any>;
  include?: Record<string, any>;
}

export interface ShipperDetailPayload {
  include?: Record<string, any>;
}

export interface ShipperDeletePayload {
  id: string;
  ids: string[];
}

export interface ShipperContactResponse {
  id?: string;
  roleId: string;
  contactName: string;
  countryCallingCode?: string;
  phone: string;
  email: string;
  role?: {
    id?: string;
    name?: string;
    nameCode?: string;
    codeValue?: string;
  };
}

export interface ShipperDetailResponse {
  id: string;
  companyName: string;
  cin: string;
  shipperTypeId: string;
  address: string;
  countryId: string;
  stateId: string;
  cityId: string;
  postalCodeId: string;
  expiryDate: string;
  domainId: string;
  serviceId: string;
  subServiceId: string;
  isActive: boolean;
  contacts: ShipperContactResponse[];
  shipperType?: { id?: string; codeValue?: string };
  country?: { id?: string; name?: string; nameCode?: string };
  state?: { id?: string; name?: string; nameCode?: string };
  city?: { id?: string; name?: string };
  postalCode?: { id?: string; code?: string };
  domain?: { id?: string; codeValue?: string };
  service?: {
    id?: string;
    codeValue?: string;
    nameCode?: string;
    serviceName?: { id?: string; codeValue?: string; nameCode?: string; itemName?: string };
  };
  subService?: { id?: string; name?: string; codeValue?: string };
}
