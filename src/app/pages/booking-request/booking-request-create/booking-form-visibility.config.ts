// booking-form-visibility.config.ts
// Support both old and new (nested) condition structures
export type FieldConditionRule = {
  field: string;
  operator: 'EQUALS' | 'IN' | 'NOT_EQUALS' | 'NOT_IN';
  value: any;
};

export type FieldConditionGroup = {
  operator: 'AND' | 'OR';
  rules: (FieldConditionRule | FieldConditionGroup)[];
};

export interface FieldVisibilityConfig {
  key: string;
  visible?: boolean; // default true
  computable?: boolean; // for fields that are calculated based on other fields
  // Old style: { [questionKey]: allowedValues[] }
  // New style: nested AND/OR group
  condition?: { [questionKey: string]: any[] } | FieldConditionGroup;
  operator?: 'AND' | 'OR'; // for old style only
  labelField?: string; // for specifying label logic (e.g. 'code - name', 'codeValue - name')
  configType?: 'field' | 'tab'; // discriminator for field vs tab rules
}

export const BOOKING_FORM_VISIBILITY_CONFIG: FieldVisibilityConfig[] = [
  // Step 1: Basic Info
  { key: 'customerPRRef', visible: true },
  {key:'gcTypeId', visible: true},
  {key:'gcDate', visible: true},
  { key: 'brDateTime', visible: true },
  { key: 'customerId', visible: true },
  { key: 'loadWeightUom', visible: true },
  { key: 'loadWeight', visible: true },
  { key: 'consignorName', visible: true },
  { key: 'consignorAddress', visible: true },
  { key: 'consigneeId', visible: true },
  { key: 'consigneeAddress', visible: true },
  { key: 'pickupDateTime', visible: true },
  { key: 'edd', visible: true },
  { key: 'rdd', visible: true },
  { key: 'riskCoverId', visible: true },
  { key: 'brStatusId', visible: true },
  { key: 'customerContractId', visible: true },
  { key: 'billingPartyId', visible: true },
  { key: 'transportServiceTypeId', visible: true },
  { key: 'transportSubService', visible: true },
  { key: 'bookingBranchId', visible: true },
  { key: 'servingBranchId', visible: true },
  { key: 'deliveryBranchId', visible: true },
  { key: 'BookingService', visible: true },
  { key: 'dropByConsignor', visible: true },
  { key: 'pickupByConsignee', visible: true },
  { key: 'remarks', visible: true },
  { key: 'riskCoverAmount', visible: true },
  { key: 'consignorId', visible: true },
  { key: 'consigneeAddress', visible: true },
  { key: 'consignorAddress', visible: true },
  { key: 'vehicleTypeId', visible: true },

  // Step 2: Article List
  { key: 'articleCategoryId', visible: true },
  { key: 'articleId', visible: true },
  { key: 'articleLocationId', visible: true },
  { key: 'quantity', visible: true, computable: true },
  { key: 'unitPrice', visible: true, computable: true },
  { key: 'totalPrice', visible: true, computable: true },
  { key: 'packingRequired', visible: true },

  // Step 3: Goods (Shipment Details, tempShipmentForm)
  { key: 'ghuid', visible: true },
  { key: 'ghuDescription', visible: true },
  { key: 'weightUom', visible: true },
  { key: 'weight', visible: true, computable: true },
  { key: 'totalWeight', visible: true, computable: true },
  { key: 'volumeUom', visible: true },
  { key: 'dimensions', visible: true, computable: true },
  { key: 'totalVolume', visible: true, computable: true },
  { key: 'ghuSrNo', visible: true },
  { key: 'materialId', visible: true },
  { key: 'goodsValue', visible: true, computable: true },
  { key: 'hsnCode', visible: true },
  { key: 'materialGroup', visible: true },
  { key: 'isHazardous', visible: true },

  // Step 4: Charges (tempChargeForm)
  { key: 'chargeTypeId', visible: true },
  { key: 'chargeRate', visible: true, computable: true },
  { key: 'chargeable', visible: true},
  { key: 'UOMId', visible: true },
  { key: 'rateBasisCode', visible: true },
  { key: 'chargeValue', visible: true, computable: true },
  { key: 'taxRate', visible: true, computable: true },
  { key: 'taxValue', visible: true, computable: true },
  { key: 'totalAmount', visible: true, computable: true },

  // Step 5: Instructions (tempInstructionForm)
  { key: 'instructionType', visible: true },
  { key: 'instructionName', visible: true },
  { key: 'description', visible: true },

  // Step 6: Invoice (tempInvoiceForm)
  { key: 'invoiceNumber', visible: true },
  { key: 'invoiceDate', visible: true },
  { key: 'value', visible: true },
  { key: 'eWaybill', visible: true },
  { key: 'expiryDate', visible: true },

  // CN page fields
  { key: 'gcTypeId', visible: true },
  { key: 'gcDate', visible: true },
  { key: 'gcStatusId', visible: true },
];

export const BOOKING_FORM_TAB_VISIBILITY_CONFIG: FieldVisibilityConfig[] = [
  { key: 'tab_basic_info',     configType: 'tab', visible: true },
  { key: 'tab_article_list',   configType: 'tab', visible: true },
  { key: 'tab_goods_info',     configType: 'tab', visible: true },
  { key: 'tab_charges',        configType: 'tab', visible: true },
  { key: 'tab_instructions',   configType: 'tab', visible: true },
  { key: 'tab_invoice',        configType: 'tab', visible: true },
  { key: 'tab_documents',      configType: 'tab', visible: true },
  { key: 'tab_br_cn',          configType: 'tab', visible: true },
  { key: 'tab_booking_execution', configType: 'tab', visible: true },
  { key: 'tab_review',         configType: 'tab', visible: true },
];
