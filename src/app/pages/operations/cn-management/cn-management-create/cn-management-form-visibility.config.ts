// cn-management-form-visibility.config.ts
// Support both old and new (nested) condition structures
export type FieldConditionRule = {
  field: string;
  operator: 'EQUALS' | 'IN';
  value: any;
};

export type FieldConditionGroup = {
  operator: 'AND' | 'OR';
  rules: (FieldConditionRule | FieldConditionGroup)[];
};

export interface FieldVisibilityConfig {
  key: string;
  visible?: boolean; // default true
  condition?: { [questionKey: string]: any[] } | FieldConditionGroup;
  operator?: 'AND' | 'OR'; // for old style only
  labelField?: string;
}

export const CN_MANAGEMENT_FORM_VISIBILITY_CONFIG: FieldVisibilityConfig[] = [
  // Step 1: Basic Info
  { key: 'gcDate', visible: true },
  { key: 'gcTypeId', visible: true },
  { key: 'customerId', visible: true },
  { key: 'transportServiceTypeId', visible: true },
 {
    key: 'transportSubService',
    visible: true,
    // // Nested AND/OR condition as per user request
    // condition: {
    //   operator: 'OR',
    //   rules: [
    //     {
    //       operator: 'OR',
    //       rules: [
    //         { field: 'transportServiceTypeId', operator: 'IN', value: ['LTL', 'FTL'] },
    //       ]
    //     },
    //     {
    //       operator: 'OR',
    //       rules: [
    //         { field: 'quantity', operator: 'EQUALS', value: 7 },
    //         { field: 'weight', operator: 'EQUALS', value: 8 }
    //       ]
    //     }
    //   ]
    // }
  },  
  { key: 'consignorName', visible: true },
  { key: 'consignorAddress', visible: true },
  { key: 'consigneeId', visible: true },
  { key: 'consigneeAddress', visible: true },
  { key: 'pickupDateTime', visible: true },
  { key: 'edd', visible: true },
  { key: 'rdd', visible: true },
  { key: 'riskCoverId', visible: true },
  { key: 'number', visible: true },
  { key: 'gcStatusId', visible: true },
  { key: 'customerContractId', visible: true },
  { key: 'remarks', visible: true },
  { key: 'riskCoverAmount', visible: true },
  { key: 'bookingBranchId', visible: true },
  { key: 'servingBranchId', visible: true },
  { key: 'deliveryBranchId', visible: true },
  { key: 'BookingService', visible: true },

  // Step 2: Goods Info
  { key: 'ghuid', visible: true },
  { key: 'ghuDescription', visible: true },
  { key: 'quantity', visible: true },
  { key: 'weight', visible: true },
  { key: 'dimensions', visible: true },
  { key: 'volume', visible: true },
  { key: 'ghuSrNo', visible: true },
  { key: 'materialId', visible: true },
  { key: 'goodsValue', visible: true },
  { key: 'hsnCode', visible: true },
  { key: 'isHazardous', visible: true },
  // Step 3: Charges
  { key: 'chargeTypeId', visible: true },
  { key: 'chargeRate', visible: true },
  { key: 'chargeable', visible: true },
  { key: 'UOMId', visible: true },
  { key: 'chargeValue', visible: true },
  { key: 'taxRate', visible: true },
  { key: 'taxValue', visible: true },
  { key: 'totalAmount', visible: true },
  // Step 4: Instructions
  { key: 'instructionType', visible: true },
  { key: 'instructionName', visible: true },
  { key: 'description', visible: true },
  // Step 5: Invoice
  { key: 'invoiceNumber', visible: true },
  { key: 'invoiceDate', visible: true },
  { key: 'value', visible: true },
  { key: 'eWaybill', visible: true },
  { key: 'expiryDate', visible: true },
  // Step 6: Documents
  { key: 'documentName', visible: true },
  { key: 'documentType', visible: true },
  { key: 'fileUpload', visible: true },
  { key: 'description', visible: true },
  // Step 7: Service Jobs
  { key: 'serviceJobsData', visible: true },
];