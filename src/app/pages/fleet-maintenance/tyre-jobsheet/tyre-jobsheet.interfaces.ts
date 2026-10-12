export interface WheelPositionRef {
  id?: string;
  codeValue?: string;
}

export interface TyreDetailItem {
  id?: string;
  tyreJobSheetHeaderId?: string;
  tyreId?: string;
  tyreNumber?: string;
  make?: string;
  model?: string;
  size?: string;
  tyreType?: string;
  stepney?: boolean;
  old?: boolean;
  life?: number;
  inventoryStatus?: string | null;
  inventoryStatusName?: string | null;
  lastWheelPositionId?: string | null;
  lastWheelPosition?: WheelPositionRef | null;
  lastWPDate?: string | null;
  lastPSI?: number | null;
  lastNSD?: number | null;
  currentWheelPositionId?: string | null;
  currentWheelPosition?: WheelPositionRef | null;
  currentWPDate?: string | null;
  currentPSI?: number | null;
  currentNSD?: number | null;
  prevKmRun?: number | null;
  totalKmRun?: number | null;
  remarks?: string | null;
  // UI helper mappings
  lastWp?: string | null;
  lastDate?: string | null;
  lastPsi?: number | null;
  lastNsd?: number | null;
  currentWp?: string | null;
  wpDate?: string | null;
  psi?: number | null;
  nsd?: number | null;
  isStepney?: boolean;
  isOld?: boolean;
}

export interface TyreJobSheetHeader {
  id?: string;
  tyrejobSheetNumber?: string;
  locationId?: string;
  locationName?: string;
  vehicleId?: string;
  vehicleNumber?: string;
  driverId?: string | null;
  driverName?: string | null;
  driverMobile?: string | null;
  driverLicExpiry?: string | null;
  vehicleInDate?: string | null;
  vehicleOutDate?: string | null;
  prevKmReading?: number | null;
  kmReading?: number | null;
  addKmRun?: number | null;
  kmRun?: number | null;
  expectedCompletionDate?: string | null;
  actualCompletionDate?: string | null;
  statusId?: string | null;
  lastJobSheetNo?: string | null;
  tyreSupervisorId?: string | null;
  tyreSupervisorName?: string | null;
  remarks?: string | null;
  totalTyres?: number;
  modelName?: string | null;
  submit?: boolean;
  storeId?: string | null;
  vehicle?: any;
  tyreSupervisor?: any;
  store?: any;
  location?: any;
  tyreJobSheetDetails?: TyreDetailItem[];
  checklist?: TyreChecklistItem[];
  createdAt?: string;
  createdBy?: string;
}

export interface TyreChecklistItem {
  id: number;
  itemKey: string;
  itemText: string;
  checked: boolean;
  remarks: string;
}

export interface TyreJobSheetPayload {
  id?: string;
  tyrejobSheetNumber?: string;
  locationId?: string;
  locationName?: string;
  vehicleId?: string;
  vehicleNumber?: string;
  driverId?: string | null;
  driverName?: string | null;
  driverMobile?: string | null;
  vehicleInDate?: string | null;
  vehicleOutDate?: string | null;
  prevKmReading?: number | null;
  kmReading?: number | null;
  addKmRun?: number | null;
  kmRun?: number | null;
  expectedCompletionDate?: string | null;
  actualCompletionDate?: string | null;
  statusId?: string | null;
  lastJobSheetNo?: string | null;
  tyreSupervisorId?: string | null;
  remarks?: string | null;
  totalTyres?: number;
  modelName?: string | null;
  submit?: boolean;
  storeId?: string | null;
  tyreJobSheetDetails?: TyreDetailItem[];
  checklist?: TyreChecklistItem[];
}
