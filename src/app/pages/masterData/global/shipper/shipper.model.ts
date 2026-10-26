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
  countryCallingCode?: string | null;
  phone: string;
  email: string;
}

export interface ShipperContactTableRow extends ShipperContactPayload {
  roleName?: string;
  countryId?: string | null;
  phoneDisplay?: string;
}

export interface ShipperServiceSubServicePayload {
  subServiceId: string;
}

export interface ShipperServicePayload {
  serviceId: string;
  subServices: ShipperServiceSubServicePayload[];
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
  cin?: string | null;
  shipperTypeId?: string | null;
  address?: string | null;
  countryId?: string | null;
  stateId?: string | null;
  cityId?: string | null;
  postalCodeId?: string | null;
  expiryDate?: string | null;
  domainId?: string | null;
  services: ShipperServicePayload[];
  contacts: ShipperContactPayload[];
  include?: Record<string, any>;
}

export interface UpdateShipperPayload extends CreateShipperPayload {}

export interface ShipperSearchPayload {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc' | string;
  search?: Record<string, string>;
  filters?: Record<string, any>;
  include?: Record<string, any>;
}
