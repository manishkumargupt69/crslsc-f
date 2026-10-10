import { MenuItem } from 'primeng/api';

export interface BookingTaskInstruction {
  id: string;
  remarks: string | null;
  instruction?: {
    id?: string;
    name?: string;
    code?: string;
    nameCode?: string;
    description?: string;
    instructionType?: {
      id: string;
      codeValue: string;
    };
  };
}

export interface BookingTaskAction {
  id: string;
  actionType: string;
  actionText: string;
  mandatory: boolean;
  status?: string;
  remarks?: string | null;
  completedAt?: string | null;
  inputCompletedAt?: string | null;
}

export interface BookingTask {
  id: string;
  sequence: number;
  name: string;
  mandatory: boolean;
  status: string;
  remarks: string | null;
  started?: boolean;
  ended?: boolean;
  performedAt?: string | null;
  inputPerformedAt?: string | null;
  startedAt?: string | null;
  inputStartedAt?: string | null;
  completedAt?: string | null;
  inputCompletedAt?: string | null;
  taskInstructions?: BookingTaskInstruction[];
  taskActions?: BookingTaskAction[];
}

export interface BookingJobRow {
  id: string;
  serviceName?: string;
  subServiceName?: string;
  jobName?: string;
  jobType?: string;
  jobLocation?: string;
  jobPurpose?: string;
  jobDescription?: string;
  expectedDuration?: string | number | null;
  startDate?: string | null;
  jobEquipments?: JobEquipment[];
  jobResources?: JobResource[];
  materialIssues?: MaterialIssue[];
  jobInstructions?: JobInstruction[];
  bookingRequest?: BookingRequestData;
  totalVolume?: number | null;
  totalWeight?: number | null;
  totalPackages?: number | null;
  bookingTask?: BookingTask[];
}

export interface BookingRequestData {
  id?: string;
  totalWeight?: number | null;
  totalVolume?: number | null;
  bookingNo?: string;
  consignorAddress?: string;
  instructions?: BookingInstruction[];
  articles?: BookingArticle[];
  customer?: { nameCode?: string };
  bookingBranch?: { id?: string; nameCode?: string };
  servingBranch?: { id?: string; nameCode?: string };
}

export interface BookingInstruction {
  instructionName?: string;
  instructionType?: string;
  description?: string;
}

export interface BookingArticle {
  articleName?: string;
  packingRequired?: boolean;
  quantity?: number;
  article?: {
    packingMaterials?: PackingMaterial[];
  };
}

export interface PackingMaterial {
  requiredUom?: string;
  requiredQty?: number;
  stockedUom?: string;
  stockedQty?: number;
  item?: {
    id?: string;
    nameCode?: string;
    itemCode?: string;
    itemName?: string;
    uom?: { id?: string; codeValue?: string } | string;
  };
}

export interface EditablePackingMaterialRow {
  itemId: string | null;
  itemCode: string;
  itemName: string;
  itemNameCode: string;
  uom: string;
  requiredQty: number;
  allocatedQty: number;
  stockedQty: number;
  selectedItemOption?: { label: string; value: string; fullData?: any } | null;
}

export interface UniquePackingMaterial {
  itemNameCode: string;
  requiredUom: string;
  stockedUom: string;
  requiredQty: number;
  stockedQty: number;
}

export interface JobEquipment {
  equipmentId?: string;
  quantity?: number;
  remark?: string;
  equipment?: {
    nameCode?: string;
  };
  location?: {
    codeValue?: string;
  };
}

export interface JobResource {
  roleId?: string;
  qty?: number;
  assignments?: ResourceAssignmentRow[];
  role?: {
    nameCode?: string;
  };
}

export interface MaterialIssue {
  itemId?: string;
  quantity?: number;
  uom?: string;
  item?: {
    nameCode?: string;
  };
}

export interface JobInstruction {
  description?: string;
  instruction?: {
    nameCode?: string;
  };
}

export interface ResourceAssignmentRow {
  employeeId: string | null;
  employeeNameCode?: string;
  selectedEmployeeData?: { id: string; nameCode: string } | null;
  employee?: { id?: string; nameCode?: string };
}

export interface ResourceRoleSection {
  roleId: string;
  roleName: string;
  qty: number;
  assignments: ResourceAssignmentRow[];
  employeePayload: object;
  collapsed: boolean;
}

export interface VendorTeamMember {
  id: string;
  firstName?: string;
  lastName?: string;
  roleId?: string;
  mobile?: string;
  teamMember?: string;
}

export interface VendorOptionData {
  id: string;
  nameCode?: string;
  vendorTeams?: VendorTeamMember[];
}

export interface IssueSlipMenuItem extends MenuItem {}
