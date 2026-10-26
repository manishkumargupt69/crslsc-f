export interface ShipperContactPayload {
  roleId: string;
  contactName: string;
  countryCallingCode: string;
  phone: string;
  email: string;
}

export interface ShipperServiceSubServicePayload {
  subServiceId: string;
}

export interface ShipperServicePayload {
  serviceId: string;
  subServices: ShipperServiceSubServicePayload[];
}

export interface CreateShipperPayload {
  companyName: string;
  cin: string | null;
  shipperTypeId: string | null;
  domainId: string | null;
  address: string | null;
  countryId: string | null;
  stateId: string | null;
  cityId: string | null;
  postalCodeId: string | null;
  expiryDate: string | null;
  services: ShipperServicePayload[];
  contacts: ShipperContactPayload[];
}

export interface UpdateShipperPayload extends CreateShipperPayload {
  id: string;
}

export interface ShipperDetailPayload {
  include: Record<string, unknown>;
}

export interface ShipperSearchPayload {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc' | string;
  search?: Record<string, string>;
  filters?: Record<string, unknown>;
  include?: Record<string, unknown>;
}
