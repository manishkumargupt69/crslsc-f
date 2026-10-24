export const SHIPPER_CONSTANTS = {
  CODE_TYPES: {
    SHIPPER_TYPE: 'ShipperType',
    DOMAIN: 'DomainType',
    SHIPPER_ROLE: 'ShipperRole'
  },
  DEFAULT_RETURN_URL: '/masterData/global/shipper'
} as const;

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

export interface ShipperServiceItemPayload {
  serviceId: string;
  subServiceId: string[];
}

export interface ShipperServiceTableRow {
  id?: string;
  serviceId: string;
  serviceName: string;
  subServiceId: string[];
  subServiceNames: string[];
  subServicesDisplay?: string;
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
  services: ShipperServiceItemPayload[];
  include?: Record<string, any>;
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
  services: ShipperServiceItemPayload[];
  include?: Record<string, any>;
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
  serviceId?: string | string[];
  subServiceId?: string | string[];
  isActive: boolean;
  contacts: ShipperContactResponse[];
  shipperType?: { id?: string; codeValue?: string };
  country?: { id?: string; name?: string; nameCode?: string };
  state?: { id?: string; name?: string; nameCode?: string };
  city?: { id?: string; name?: string };
  postalCode?: { id?: string; code?: string };
  domain?: { id?: string; codeValue?: string };
  service?: any;
  subService?: any;
  services?: any[];
  subServices?: any[];
}
