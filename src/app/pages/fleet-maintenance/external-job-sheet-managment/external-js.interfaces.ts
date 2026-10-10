// ─── External Job Sheet Interfaces ───────────────────────────────────────────

// ── Dropdown option ───────────────────────────────────────────────────────────
export interface ExtJsDropdownOption {
  label: string;
  value: string;
  data?: any;
}

// ── Vendor / Workshop ─────────────────────────────────────────────────────────
export interface ExtJsVendorInfo {
  vendorId?: string | null;
  vendor_name?: string;
  vandor_name?: string;
  vendor_address?: string;
  vandor_address?: string;
  vendor_phone?: string;
  vandor_phone?: string;
  vendor_email?: string;
  vandor_email?: string;
  vendor_gstin?: string;
  vandor_gstin?: string;
  vendor_state?: string;
  vandor_state?: string;
}

// ── Customer ──────────────────────────────────────────────────────────────────
export interface ExtJsCustomerInfo {
  customerId?: string | null;
  customer_name?: string;
  customer_address?: string;
  customer_state?: string;
  customer_stateCode?: string;
  customer_gstin?: string;
  customer_email?: string;
  customer_mobile?: string;
}

// ── Vehicle Technical ─────────────────────────────────────────────────────────
export interface ExtJsVehicleTechnical {
  vehicleId?: string | null;
  vehicle_vin?: string;
  vehicle_engine_no?: string;
  vehicle_model?: string;
  vehicle_make?: string;
  vehicle_registration_no?: string;
  vehicle_odometer_kms?: string | number;
  vehicle_odometer_hours?: string | number;
  vehicle_date_of_sale?: string | null;
}

// ── Invoice & Job Card ────────────────────────────────────────────────────────
export interface ExtJsInvoiceInfo {
  invoice_no?: string;
  invoice_date?: string | null;
  job_card_no?: string;
  job_card_date?: string | null;
}

// ── Service ───────────────────────────────────────────────────────────────────
export interface ExtJsServiceInfo {
  serviceTypeId?: string | null;
  serviceType?: string;
}

// ── Bank ──────────────────────────────────────────────────────────────────────
export interface ExtJsBankInfo {
  bank_name?: string;
  bank_account_no?: string;
  bank_ifsc_code?: string;
  bank_account_holders_name?: string;
}

// ── Work Labour Item (Step 2 - Work List) ────────────────────────────────────
export interface ExtJsWorkLabourItem {
  id?: string;
  's.No'?: string | number;
  sNo?: number | string;
  lineNo?: number | string;
  billTo?: string;
  laborCode?: string;
  workSubGroupId?: string | null;
  itemSupGroupId?: string | null;
  itemSupGroupName?: string;
  itemId?: string | null;
  item_name?: string;
  workItemName?: string;
  hsn_sac?: string;
  quantity?: number | string | null;
  UOM_unit?: string;
  price_per_unit?: number | string | null;
  'discount/Rebate'?: number | string | null;
  discount_rebate?: number | string | null;
  taxableValue?: number | string | null;
  cgstRate?: number | string | null;
  cgstAmount?: number | string | null;
  sgstUtgstRate?: number | string | null;
  sgstUtgstAmount?: number | string | null;
  igstRate?: number | string | null;
  igstAmount?: number | string | null;
  totalLaborAmount?: number | string | null;
  remarks?: string;
}

// ── Parts Item (Step 3 - Material / Parts Used) ───────────────────────────────
export interface ExtJsPartsItem {
  id?: string;
  sNo?: number;
  lineNo?: number;
  billTo?: string;
  partNo?: string;
  itemId?: string | null;
  item_name?: string;
  hsn_sac?: string;
  quantity?: number | null;
  UOM_unit?: string;
  price_per_unit?: number | null;
  unitRetailPrice?: number | null;
  discount_rebate?: number | null;
  taxableValue?: number | null;
  cgstAmount?: number | null;
  sgst_UtgstAmount?: number | null;
  igstAmount?: number | null;
  gst_amount?: number | null;
  gst_tax_percent?: number | null;
  totalPartsAmount?: number | null;
  amount?: number | null;
}

// ── Full Payload ──────────────────────────────────────────────────────────────
export interface ExternalJobSheetPayload {
  id?: string;

  // Vendor / Workshop
  vendorId?: string | null;
  vendor_name?: string;
  vandor_name?: string;
  vendor_address?: string;
  vandor_address?: string;
  vendor_phone?: string;
  vandor_phone?: string;
  vendor_email?: string;
  vandor_email?: string;
  vendor_gstin?: string;
  vandor_gstin?: string;
  vendor_state?: string;
  vandor_state?: string;

  // Customer
  customerId?: string | null;
  customer_name?: string;
  customer_address?: string;
  customer_state?: string;
  customer_stateCode?: string;
  customer_gstin?: string;
  customer_email?: string;
  customer_mobile?: string;

  // Vehicle
  vehicleId?: string | null;
  vehicle_vin?: string;
  vehicle_engine_no?: string;
  vehicle_model?: string;
  vehicle_make?: string;
  vehicle_registration_no?: string;
  vehicle_odometer_kms?: string | number;
  vehicle_odometer_hours?: string | number;
  vehicle_date_of_sale?: string | null;

  // Invoice
  invoice_no?: string;
  invoice_date?: string | null;
  job_card_no?: string;
  job_card_date?: string | null;
  vehicleInDate?: string | null;

  // Service
  serviceTypeId?: string | null;
  serviceType?: string;

  // Bank
  bank_name?: string;
  bank_account_no?: string;
  bank_ifsc_code?: string;
  bank_account_holders_name?: string;

  // Remarks
  remarks?: string;

  // Line items
  job_work_labour_work?: ExtJsWorkLabourItem[];
  'item-parts'?: ExtJsPartsItem[];
  attachments?: any[];
}

// ── PDF extracted response (same shape as payload) ────────────────────────────
export type PdfExtractedResponse = Partial<ExternalJobSheetPayload>;

// ── Step config (legacy kept) ─────────────────────────────────────────────────
export interface StepConfig {
  index: number;
  label: string;
  key: string;
  icon?: string;
}
