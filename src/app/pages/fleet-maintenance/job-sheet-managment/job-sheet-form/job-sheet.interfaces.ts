export type JobSheetType = 'BREAKDOWN' | 'PREVENTIVE' | 'ACCIDENT';
export type WorkItemStatus = 'PENDING' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';
export type MaterialApprovalStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
export type JobSheetStatus = 'DRAFT' | 'SUBMITTED' | 'IN_PROGRESS' | 'CLOSED';
export type WorkItemPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface JobSheetVehicleInfo {
  id: string;
  vehicleNumber: string;
  vehicleTypeId: string;
  vehicleType?: string;
  model?: string;
  initialKm?: number;
  purchaseDate?: string;
  registrationDate?: string;
  make?: string;
  totalTyres?: number;
}

export interface JobSheetDriverInfo {
  id: string;
  driverCode: string;
  driverName: string;
  licenseValidTill?: string;
}

export interface PreventiveDueItem {
  scheduleId: string;
  vehicleTypeId: string;
  vehicleTypeName: string;
  workGroupId: string;
  workGroupName: string;
  workItemId: string;
  workItemName: string;
  everyRunKm: number;       // km interval from pmSchedule
  periodDays: number;       // duration days from pmSchedule
  mandatory: boolean;
  lastDoneDate: string | null;
  lastDoneKm: number | null;
  kmSinceLastMaint: number;
  daysSinceLastMaint: number;
  dueKm: number;
  dueDate: string | null;
  overdueKm: number;
  overdueDays: number;
  isDue: boolean;
  isSelected: boolean;
}

export interface ComplaintItem {
  id?: string;
  lineNo?: number;
  complaintDate: string | Date;
  workGroupId: string;
  workGroupName?: string;
  workItemId?: string;
  moveToWorkList?: boolean;
  complaint: string;
  actionRemarks: string;
  convertedToWorkItem?: boolean;
}

export interface WorkItemRow {
  id?: string;
  workGroupId: string;
  workGroupName?: string;
  workItemId: string;
  workItemName?: string;
  mechanicId?: string;
  mechanicName?: string;
  priority: WorkItemPriority;
  estimatedHours?: number;
  remarks?: string;
  status: WorkItemStatus;
  fromPreventive?: boolean;
  fromComplaint?: boolean;
}

export interface MaterialItemRow {
  id?: string;
  workItemId?: string;
  itemGroupId: string;
  itemGroupName?: string;
  itemSubGroupId?: string;
  itemSubGroupName?: string;
  itemCode: string;
  itemName?: string;
  stockStatusId?: string;
  stockStatusName?: string;
  inventoryStatusId?: string;
  inventoryStatusName?: string;
  inventoryStatus?: any;
  availableQty: number;
  requiredQty: number;
  issuedQty?: number;
  pendingQty?: number;
  approvedQty?: number;
  uom?: string;
  uomId?: string;
  uomName?: string;
  remarks?: string;
  approvalStatus: MaterialApprovalStatus;
}

export interface JobSheetDocument {
  id?: string;
  documentTypeId?: string;
  documentName?: string;

  filePath?: string;
  step?: number;
}

export interface MechanicRequirementItem {
  id?: string;
  mechanicId: string;
  name: string;
  email: string;
  phone: string;
  mechanicType: string;
  skillLevel?: string;
  fromDate?: string | null;
  toDate?: string | null;
  workSubGroupId: string;
  workSubGroupName?: string;
  workItemId?: string;
}

export interface PreventiveMaintenanceItem {
  id?: string;
  lineNo: number;
  selected: boolean;
  additional: boolean;
  scheduleDetailId: string | null;
  workGroupId: string | null;
  workItemId: string | null;
  lastJobDate: string | null;
  lastJobKmRun: number | null;
  dueKm: number | null;
  dueDate: string | null;
  overdueKm: number | null;
  overdueDays: number | null;
  remarks: string;
  reason?: string | null;
  uniqueId?: string;
  audioUrl?: string | null;
  audioBlob?: Blob | null;
  isPreventive?: boolean;
  isRemoved?: boolean;
  isDriverComplaint?: boolean;
  complaintId?: string | null;
  // Display-only (not sent to API)
  workGroupName?: string;
  workItemName?: string;
  everyRunKm?: number;
  periodDays?: number;
  mandatory?: boolean;
  lastJobSheetNumber?: string | null;
}

export interface JobSheetToolPayload {
  id?: string;
  itemId: string;
  itemSubGroupId: string;
  itemGroupId: string;
  serialNo: string | null;
  quantity?: number;
  issueQty?: number;
  qty?: number;
  currentQty?: number;
  uom?: string;
  isVerified?: boolean;
  verificationStatus?: string;
  verifiedAt?: string | null;
}

export interface JobSheetPayload {
  id?: string;
  typeId?: string;
  vehicleId: string;
  vehicleTypeId?: string;
  driverId?: string;
  prevKmReading?: number;
  kmReading?: number;
  kmRun?: number;
  driverComplaints?: ComplaintItem[];
  preventiveMaintenances?: PreventiveMaintenanceItem[];
  workItems: WorkItemRow[];
  mechanics?: MechanicRequirementItem[];
  materialRequirements?: any[];
  tools?: JobSheetToolPayload[];
  storeId?: string;
  store?: any;
  documents?: JobSheetDocument[];
  locationId?: string;
  jobSheetNo?: string;
  workshopType?: string;
  workshopVendorId?: string;
  vehicleInDate?: string | Date;
  expectedCompletionDate?: string | Date;
  supervisorId?: string;
  tyreSupervisorId?: string;
  addKmRun?: number;
  supervisorName?: string;
  licenseValidTill?: string | Date | null;
  lastJobSheetNo?: string | null;
}

export interface StepConfig {
  index: number;
  label: string;
  key: string;
  icon?: string;
}

// StepChangeEvent is owned by the shared stepper component:
// import type { StepChangeEvent } from '@/shared/components/stepper/stepper.interfaces';

export interface DropdownOption {
  label: string;
  value: string;
  data?: any;
  fullData?: any;
  name?: string;
  companyId?: string | null;
}

export interface JobSheetLookupFieldConfig {
  endpoint: string;
  payload: Record<string, unknown>;
  optionLabel: string;
  optionValue: string;
  labelField: string;
  placeholder: string;
}

export interface JobSheetStep1LookupConfig {
  vehicle: JobSheetLookupFieldConfig;
  jobSheetType: JobSheetLookupFieldConfig;
  workshop: JobSheetLookupFieldConfig;
  supervisor: JobSheetLookupFieldConfig;
}

export interface JobSheetStep1SelectedOptions {
  vehicle?: object | null;
  jobSheetType?: object | null;
  workshop?: object | null;
  supervisor?: object | null;
  tyreSupervisor?: object | null;
}
