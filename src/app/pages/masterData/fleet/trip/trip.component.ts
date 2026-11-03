import { TranslationService } from '@/core/i18n/translation.service';
import {
  Component,
  ViewEncapsulation,
  inject,
  OnDestroy,
  ChangeDetectorRef,
  OnInit,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FormGroup,
  FormArray,
  Validators,
  FormBuilder,
  FormsModule,
} from '@angular/forms';
import { UtilityService } from '../../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { primeNgModules } from '@/importPrimeNg';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { environment } from '../../../../../environment/environment';
import { EmptyTripFormComponent } from '../empty-trip/empty-trip-form/empty-trip-form.component';
import {
  QUICK_CODE_ENDPOINTS,
  DRIVER_MASTER_ENDPOINTS,
  VEHICLE_ENDPOINTS,
  ITEM_ENDPOINTS,
  ON_HAND_INVENTORY_ENDPOINTS,
  VENDOR_EQUIPMENT_ENDPOINTS,
  EMPLOYEE_ENDPOINTS,
  TRIPSHEET_ENDPOINTS,
  VENDOR_ENDPOINTS,
  ROLE_ENDPOINTS,
  VENDOR_PORTAL_ENDPOINTS,
  FORM_CONFIG_ENDPOINTS,
  INSPECTION_FORM_ENDPOINTS,
  LOCATION_ENDPOINTS,
  TRIP_ENDPOINTS
} from '../../../../apiEndPoint';
import { FormConfigRenderComponent, InspectionFormSubmitEvent } from '../../../master/config/form-config/form-config-render.component';
import { DynamicFormConfig } from '../../../master/config/form-config/form-config.model';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { FleetService } from '../fleet.service';
import { TripService } from './trip.service';
import { UomService } from '@/shared/services/uom.service';
import { ListStateService } from '@/shared/services/list-state.service';

@Component({
  selector: 'app-trip',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, primeNgModules, FormConfigRenderComponent, EmptyTripFormComponent, FormsModule, LazyDropdownComponent],
  templateUrl: './trip.component.html',
  styleUrl: './trip.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class TripComponent implements OnInit, OnDestroy {
  // ─── Injected Services ────────────────────────────────────────────────────────
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private fleetService = inject(FleetService);
  private tripService = inject(TripService);
  private uomService = inject(UomService);
  private listStateService = inject(ListStateService);
  targetTripNumber = '';
  targetTripId = '';
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private commonFunctionService = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();

  roleEndpoint = ROLE_ENDPOINTS.GET_ALL;
  locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  equipmentEndpoint = ITEM_ENDPOINTS.GET_ALL;
  handlerEndpoint = EMPLOYEE_ENDPOINTS.GET_ALL;
  equipmentSerialEndpoint = ON_HAND_INVENTORY_ENDPOINTS.GET_ALL;

  printConfig = {
    endPoint: TRIP_ENDPOINTS.GET_DETAIL,
    print: true
  }

  get roleDropdownPayload(): any {
    return {
      limit: 25,
      page: 1,
      sortBy: 'roleName',
      sortOrder: 'asc',
      select: { id: true, roleName: true }
    };
  }

  get locationDropdownPayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  get equipmentDropdownPayload(): any {
    return {
      page: 1,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {
        itemType: { codeValue: 'Equipment' },
        serialNumber: true
      }
    };
  }

  getHandlerDetailPayload(rowIndex: number): any {
    const row = this.handlers?.at(rowIndex);
    const roleId = row?.get('roleId')?.value;
    return {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true,
        fullName: true,
        employeeCode: true,
        phoneNumber: true,
        roleId: true,
      },
      ...(roleId ? { filters: { roleId: { equals: roleId } } } : {})
    };
  }

  getEquipmentSerialPayload(rowIndex: number): any {
    const row = this.equipments?.at(rowIndex);
    const itemId = row?.get('equipmentId')?.value;
    return {
      page: 1,
      limit: 50,
      sortBy: 'createdAt',
      sortOrder: 'asc',
      ...(itemId ? {
        filters: { itemId: { equals: itemId } },
        include: { onHandInventorySerial: { select: { serialNo: true, itemId: true } } }
      } : {})
    };
  }

  constructor(private fb: FormBuilder, private cdr: ChangeDetectorRef) {
  }

  // ─── Table State ──────────────────────────────────────────────────────────────
  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = {
    page: 1, limit: 25, search: '', sortBy: 'tripNumber', sortOrder: 'asc',
  };

  // ─── Toolbar Permissions ──────────────────────────────────────────────────────
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showInspectionForm = false;
  showInspectionDialog = false;
  inspectionFormLoading = false;
  inspectionFormSaving = false;
  showEmptyTripCreate = false;
  showCancelTrip = false;
  showStartTrip = false;
  showEndTrip = false;
  showCancelTripFilter = false;
  inspectionFormConfig: DynamicFormConfig | null = null;
  inspectionSelectedRow: any = null;
  showAllocateResource = false;
  viewBidResponse = false;
  enableReleaseButton = false;
  selectedRow: any;
  openEmptyTripDialog = false;
  emptyTripViewOnly = false;
  showCancelTripDialog = false;
  cancelTripReason = '';
  isCancellingTrip = false;
  showStartTripDialog = false;
  showEndTripDialog = false;
  startTripDate: Date | null = null;
  endTripDate: Date | null = null;
  startTripRemark = '';
  endTripRemark = '';
  isStartingTrip = false;
  isEndingTrip = false;

  get isSelectedRowCancelled(): boolean {
    return this.isTripCancelled(this.selectedRow);
  }

  // ─── Handler Detail Popup (Own / Contracted) ───────────────────────────────────
  showHandlerDetailPopup = false;
  handlerDetailRowIndex = -1;
  handlerOptionsMap: { [rowIndex: number]: any[] } = {};

  showEquipmentDetailPopup = false;
  equipmentDetailRowIndex = -1;
  equipmentSerialOptions: { [rowIndex: number]: any[] } = {};


  showViewTripDialog = false;
  viewTripData: any = null;
  viewTripBidData: any = null;
  viewTripBidLoading = false;
  viewTripBidError: string | null = null;

  // Info Detail Popup (nested handler / equipment detail)
  showInfoDetailPopup = false;
  infoDetailType: 'handler' | 'equipment' = 'handler';
  infoDetailItems: any[] = [];
  infoDetailVendorName = '';


  // ─── Resource Allocation State ────────────────────────────────────────────────
  selectedTrip: any = {};
  resourceAllocationForm!: FormGroup;
  openResourceAllocationDialog = false;
  isEditableV = false;
  isEditableH = false;
  isEditableE = false;

  // ─── Dropdown Options ─────────────────────────────────────────────────────────
  ownershipOptions: any[] = [];
  driverOptions: any[] = [];
  vehicleOptions: any[] = [];
  vendorOptions: any[] = [];
  handlerOptions: any[] = [];
  equipmentOptions: any[] = [];
  locationOptions: any[] = [];
  roleOptions: any[] = [];
  ContractedVendorOptions: any[] = [];

  // ─── Ownership Type Trackers ──────────────────────────────────────────────────
  vehicleOwnershipType: any = '';
  handlerOwnershipType: any = '';
  equipmentOwnershipType: any = '';

  get ownershipType(): string {
    return this.vehicleOwnershipType;
  }

  // ─── Module / Component ───────────────────────────────────────────────────────
  moduleName = '';
  componentName = '';
  readOnly = false;

  // ─── Grid Config ──────────────────────────────────────────────────────────────
  columnDefs = [];
  defaultColDef = {
    resizable: true, editable: true, sortable: true, filter: true,
    flex: 1, minWidth: 150, suppressSorting: false, suppressFilterSync: true,
  };
  gridOptions = {
    rowSelection: { mode: 'multiRow', checkboxes: true, headerCheckbox: true },
  };

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.fleetService.getTrip(finalPayload);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // BID RESPONSE DIALOG STATE
  // ═══════════════════════════════════════════════════════════════════════════

  showBidResponseDialog = false;
  bidSummaryData: any = null;
  bidSummaryLoading = false;
  bidSummaryError: string | null = null;

  selectedVehicleVendor: string | null = null;
  selectedHandlerVendors: { [detailId: string]: string } = {};
  selectedEquipmentVendors: { [detailId: string]: string } = {};

  selectedContractedVehicleVendor: string | null = null;
  selectedContractedHandlerVendor: string | null = null;
  selectedContractedEquipmentVendor: string | null = null;

  selectedHandlerVendorOption: any = null;
  selectedEquipmentVendorOption: any = null;

  get vendorEndpoint(): string {
    return VENDOR_ENDPOINTS.GET_ALL;
  }

  get vendorDropdownPayload(): any {
    const selectedBranchId = localStorage.getItem('selectBranchId');
    return {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      include: {
        status: { select: { codeValue: true } },
        associatedBranches: { select: { branchId: true } },
        vendorTeams: {
          select: {
            firstName: true,
            lastName: true,
            id: true,
            roleId: true,
            mobile: true,
            teamMember: true,
            employeeCode: true,
            phoneNumber: true,
          }
        },
        vendorEquipments: { select: { serials: true, equipment: { select: { nameCode: true, id: true } } } },
      },
      filters: {
        associatedBranches: { some: { branchId: { equals: selectedBranchId } } },
        vendorTypes: { some: { type: { codeValue: { in: ['Contracted', 'Dedicated'] } } } },
        status: { codeValue: 'Approved' },
      }
    };
  }

  get activeVehicleEndpoint(): string {
    if (this.vehicleOwnershipType === 'Dedicated') {
      return VEHICLE_ENDPOINTS.GET_ALL;
    }
    return TRIPSHEET_ENDPOINTS.GET_ALL;
  }

  get activeVehiclePayload(): any {
    if (this.vehicleOwnershipType === 'Dedicated') {
      return {
        page: 1,
        limit: 100,
        sortBy: 'vehicleNumber',
        sortOrder: 'asc',
        filters: {
          ownershipType: 'Dedicated',
          vehicleStatus: { codeValue: 'Available' }
        },
        select: {
          vendor: { select: { id: true, nameCode: true, name: true } },
          ownershipType: true,
          vehicleNumber: true,
          id: true,
          drivers: { select: { id: true, nameCode: true } },
          vehicleStatus: { select: { codeValue: true } }
        }
      };
    }
    return {
      page: 1,
      limit: 25,
      sortBy: 'vehicle.vehicleNumber',
      sortOrder: 'asc',
      filters: { vehicle: { ownershipType: 'Own' }, status: { codeValue: 'Created' } },
      include: {
        vehicle: { select: { vehicleNumber: true, vendorId: true, vendor: { select: { nameCode: true, name: true } } } },
        driver: { select: { nameCode: true } },
        vendor: { select: { nameCode: true, name: true } },
        status: { select: { codeValue: true } },
        branch: { select: { nameCode: true } }
      }
    };
  }

  get activeVehicleOptionLabel(): string {
    return this.vehicleOwnershipType === 'Dedicated' ? 'vehicleNumber' : 'vehicle.vehicleNumber';
  }

  get activeVehicleOptionValue(): string {
    return this.vehicleOwnershipType === 'Dedicated' ? 'id' : 'vehicleId';
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }

      const qpTrip = (params['tripNumber'] || params['search'] || '').toString().trim();
      const qpId = (params['tripId'] || params['id'] || '').toString().trim();
      if (qpTrip || qpId) {
        this.targetTripNumber = qpTrip;
        this.targetTripId = qpId;
        if (qpTrip) {
          this.lastPayload = {
            ...this.lastPayload,
            search: qpTrip,
            page: 1
          };
        }
        this.listStateService.save('TRIP', {
          filterModel: null,
          sortModel: null,
          page: 1,
          searchString: qpTrip,
          selectedRow: { id: qpId, tripNumber: qpTrip, tripNo: qpTrip }
        });
      } else {
        const saved = this.listStateService.get('TRIP');
        if (!this.targetTripNumber && saved?.searchString) {
          this.targetTripNumber = saved.searchString.trim();
          this.lastPayload = {
            ...this.lastPayload,
            search: this.targetTripNumber,
            page: saved.page || 1
          };
        }
        if (saved?.selectedRow) {
          this.targetTripId = saved.selectedRow.id || '';
          if (!this.targetTripNumber && (saved.selectedRow.tripNumber || saved.selectedRow.tripNo)) {
            this.targetTripNumber = (saved.selectedRow.tripNumber || saved.selectedRow.tripNo).toString().trim();
          }
        }
      }
    });
    this.setToolbarPermissions();
    this.getData(this.lastPayload);
  }

  viewCancelledTrips(event: any): void {
    const payload = { filters: { isCancelled: true } };
    this.getData(payload);
  }

  private normalizeSelectedRow(row: any): any {
    return Array.isArray(row) ? row[0] : row;
  }

  private isTripCancelled(row: any): boolean {
    const selected = this.normalizeSelectedRow(row);
    if (!selected) {
      return false;
    }
    return selected?.isCancelled === true || selected?.isCancelled === 'true';
  }

  private canExecuteTripAction(row: any, actionLabel: string): boolean {
    const selected = this.normalizeSelectedRow(row) || this.selectedRow;
    if (this.isTripCancelled(selected)) {
      this.utilityService.showWarn(
        this.t('errorMessages.actionNotAllowedOnCancelledTrip', `Cannot ${actionLabel} on a cancelled trip.`)
      );
      return false;
    }
    return true;
  }

  setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showAllocateResource = permissions.includes('write');
    this.viewBidResponse = permissions.includes('write');
    this.showInspectionForm = permissions.includes('write');
    this.showEmptyTripCreate = permissions.includes('write');
    this.showCancelTrip = permissions.includes('write');
    this.showStartTrip = permissions.includes('write');
    this.showEndTrip = permissions.includes('write');
    this.showCancelTripFilter = permissions.includes('write');
  }


  createEmptyTrip(event: any): void {
    this.selectedTrip = null;
    this.emptyTripViewOnly = false;
    this.openEmptyTripDialog = true;
  }

  closeEmptyTripDialog(): void {
    this.openEmptyTripDialog = false;
    this.emptyTripViewOnly = false;
    this.selectedTrip = null;
  }

  onEmptyTripFormSubmit(event: any): void {
    this.closeEmptyTripDialog();
    this.getData(this.lastPayload);
  }

  private toOptionalDate(value: any): Date | null {
    if (!value) return null;
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  // ─── Unit Conversion Helpers (Delegated to UomService) ─────────────────────
  convertWeightToTon(val: any, uom?: string): string {
    return this.uomService.convertWeightToTon(val, uom);
  }

  convertVolumeToCft(val: any, uom?: string): string {
    return this.uomService.convertVolumeToCft(val, uom);
  }

  convertDistanceToKm(val: any, uom?: string): string {
    return this.uomService.convertDistanceToKm(val, uom);
  }

  startTrip(event: any): void {
    const selected = (Array.isArray(event) ? event[0] : event) || this.selectedRow;
    if (!this.canExecuteTripAction(selected, 'start trip')) {
      return;
    }
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdate', 'Please select a row first'));
      return;
    }

    this.selectedRow = selected;
    this.startTripDate = this.toOptionalDate(selected?.startDate);
    this.startTripRemark = '';
    this.showStartTripDialog = true;
  }

  endTrip(event: any): void {
    const selected = (Array.isArray(event) ? event[0] : event) || this.selectedRow;
    if (!this.canExecuteTripAction(selected, 'end trip')) {
      return;
    }
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdate', 'Please select a row first'));
      return;
    }

    this.selectedRow = selected;
    this.endTripDate = this.toOptionalDate(selected?.endDate);
    this.endTripRemark = '';
    this.showEndTripDialog = true;
  }

  closeStartTripDialog(): void {
    this.showStartTripDialog = false;
    this.startTripDate = null;
    this.startTripRemark = '';
    this.isStartingTrip = false;
  }

  closeEndTripDialog(): void {
    this.showEndTripDialog = false;
    this.endTripDate = null;
    this.endTripRemark = '';
    this.isEndingTrip = false;
  }

  confirmStartTrip(): void {
    if (!this.startTripDate) {
      this.utilityService.showWarn(this.t('errorMessages.startDateRequired', 'Please select start date'));
      return;
    }

    const tripId = this.selectedRow?.id;
    if (!tripId) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdate', 'Please select a row first'));
      return;
    }

    const payload: { startDate: string; remark?: string } = {
      startDate: this.startTripDate.toISOString()
    };
    const remark = this.startTripRemark?.trim();
    if (remark) payload.remark = remark;

    this.isStartingTrip = true;
    this.tripService.startTrip(tripId, payload).subscribe({
      next: (res: any) => {
        this.isStartingTrip = false;
        this.showStartTripDialog = false;
        this.startTripDate = null;
        this.startTripRemark = '';
        this.utilityService.showSuccess(res?.message || this.t('successMessages.tripStarted', 'Trip started successfully'));
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.isStartingTrip = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.startTripFailed', 'Start trip failed'));
      }
    });
  }

  confirmEndTrip(): void {
    if (!this.endTripDate) {
      this.utilityService.showWarn(this.t('errorMessages.endDateRequired', 'Please select end date'));
      return;
    }

    const tripId = this.selectedRow?.id;
    if (!tripId) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdate', 'Please select a row first'));
      return;
    }

    const payload: { endDate: string; remark?: string } = {
      endDate: this.endTripDate.toISOString()
    };
    const remark = this.endTripRemark?.trim();
    if (remark) payload.remark = remark;

    this.isEndingTrip = true;
    this.tripService.endTrip(tripId, payload).subscribe({
      next: (res: any) => {
        this.isEndingTrip = false;
        this.showEndTripDialog = false;
        this.endTripDate = null;
        this.endTripRemark = '';
        this.utilityService.showSuccess(res?.message || this.t('successMessages.tripEnded', 'Trip ended successfully'));
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.isEndingTrip = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.endTripFailed', 'End trip failed'));
      }
    });
  }


  cancelTrip(event: any): void {
    const selected = (Array.isArray(event) ? event[0] : event) || this.selectedRow;
    if (!this.canExecuteTripAction(selected, 'cancel trip')) {
      return;
    }
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdate', 'Please select a row first'));
      return;
    }

    this.selectedRow = selected;
    this.cancelTripReason = '';
    this.showCancelTripDialog = true;
  }

  closeCancelTripDialog(): void {
    this.showCancelTripDialog = false;
    this.cancelTripReason = '';
    this.isCancellingTrip = false;
  }

  confirmCancelTrip(): void {
    const reason = this.cancelTripReason?.trim();
    if (!reason) {
      this.utilityService.showWarn(this.t('errorMessages.reasonRequired', 'Please enter a reason'));
      return;
    }

    const tripId = this.selectedRow?.id;
    if (!tripId) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdate', 'Please select a row first'));
      return;
    }

    this.isCancellingTrip = true;
    this.tripService.cancelTrip(tripId, { reason }).subscribe({
      next: (res: any) => {
        this.isCancellingTrip = false;
        this.showCancelTripDialog = false;
        this.cancelTripReason = '';
        this.utilityService.showSuccess(res?.message || this.t('successMessages.tripCancelled', 'Trip cancelled successfully'));
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.isCancellingTrip = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.cancelTripFailed', 'Cancel failed'));
      }
    });
  }


  onVehicleVendorChange(event: any): void {
    this.selectedContractedVehicleVendor = event?.value;
    this.vehicleOptions = [];
    this.loadAllContractedVehicles();
  }

  onContractedVendorFilter(event: any): void {
    this.loadAllContractedVendors(undefined, event?.filter ?? '');
  }

  onContractedVehicleFilter(event: any): void {
    if (this.vehicleOwnershipType === 'Dedicated') {
      this.loadDedicatedVehicles(event?.filter ?? '');
    } else {
      this.loadAllContractedVehicles(event?.filter ?? '');
    }
  }

  onHandlerVendorChange(event: any): void {
    const vendorId = event?.value;
    this.selectedContractedHandlerVendor = vendorId;
    this.handlerOptions = [];
    this.handlerOptionsMap = {};
    for (let i = 0; i < this.handlers.length; i++) {
      const roleId = this.handlers.at(i).get('roleId')?.value;
      const details = this.getHandlerDetails(i);
      while (details.length > 0) details.removeAt(0);
      if (roleId && vendorId) {
        this.filterContractedHandlersByRole(roleId, i);
      }
    }
  }

  onEquipmentVendorOptionSelect(event: any): void {
    const vendor = event?.data || event;
    this.selectedEquipmentVendorOption = vendor;
    if (this.equipmentOwnershipType === 'Dedicated') {
      this.populateDedicatedVendorEquipments(vendor);
    }
  }

  onEquipmentVendorChange(event: any): void {
    const vendorId = event?.value;
    this.selectedContractedEquipmentVendor = vendorId;
    this.equipmentOptions = [];
    this.equipmentSerialOptions = {};
    for (let i = 0; i < this.equipments.length; i++) {
      const details = this.equipments.at(i).get('equipmentDetails') as FormArray;
      if (details) while (details.length > 0) details.removeAt(0);
      const equipGroup = this.equipments.at(i) as FormGroup;
      equipGroup.patchValue({ equipmentId: '', equipmentData: null, equipmentCode: '', quantity: null });
    }
    if (vendorId) {
      if (this.equipmentOwnershipType === 'Dedicated') {
        this.populateDedicatedVendorEquipments();
      } else {
        this.loadContractedEquipmentsByVendor(vendorId);
      }
    } else if (this.equipmentOwnershipType === 'Dedicated') {
      this.selectedEquipmentVendorOption = null;
      this.equipmentOptions = [];
    }
  }

  private populateDedicatedVendorEquipments(vendorObj?: any, callback?: () => void): void {
    const vendor = vendorObj || this.selectedEquipmentVendorOption;
    const vendorEquipments: any[] = vendor?.vendorEquipments || vendor?.data?.vendorEquipments || [];
    if (vendorEquipments && vendorEquipments.length > 0) {
      this.equipmentOptions = vendorEquipments.map((ve: any) => ({
        data: ve,
        label: ve?.equipment?.nameCode || '',
        value: ve?.equipment?.id || ve?.equipmentId,
      }));
      if (callback) callback();
      this.cdr.detectChanges();
    } else {
      const vendorId = this.resourceAllocationForm.get('equipmentVendorId')?.value || vendor?.id;
      if (vendorId) {
        this.loadContractedEquipmentsByVendor(vendorId, callback);
      } else {
        this.equipmentOptions = [];
        if (callback) callback();
        this.cdr.detectChanges();
      }
    }
  }


  private loadContractedEquipmentsByVendor(vendorId: string, callback?: () => void): void {
    if (!vendorId) return;
    const endpoint = environment.baseUrls.api + VENDOR_EQUIPMENT_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1, limit: 200, sortBy: 'createdAt', sortOrder: 'asc',
      filters: { vendorId: { equals: vendorId } },
      include: { serials: true, equipment: { select: { nameCode: true, itemId: true, id: true } } }
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe(
      (response: any) => {
        this.equipmentOptions = (response?.data?.data || []).map((e: any) => ({
          data: e,
          label: e?.equipment?.nameCode,
          value: e?.equipment?.id,
        }));
        if (callback) callback();
      },
      () => {
        this.utilityService.showError('Error loading vendor equipments.');
        if (callback) callback();
      },
    );
  }


  private loadAllContractedVehicles(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + VEHICLE_ENDPOINTS.GET_ALL;
    const payload: any = {
      sortBy: 'vehicleNumber', sortOrder: 'asc',
      include: {
        "drivers": {
          "select": {
            "nameCode": true,
            "id": true
          }
        }
      },
      filters: {
        vendorId: { equals: this.selectedContractedVehicleVendor },
        ownershipType: 'Dedicated',
      },
    };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) {
      payload.filters = {
        ...payload.filters,
        vehicleNumber: { contains: searchTerm },
      };
    }
    this.commonFunctionService.postApi(endpoint, payload).subscribe(
      (response: any) => {
        this.vehicleOptions = response?.data?.data?.map((item: any) => ({
          label: item.vehicleNumber, value: item.id, data: item,
        })) || [];
      },
      () => { this.utilityService.showError('Error loading Contracted vehicles.'); },
    );
  }

  // ── CHANGED: added optional callback parameter ──────────────────────────────
  private loadAllContractedVendors(callback?: () => void, searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + VENDOR_ENDPOINTS.GET_ALL;
    const selectedBranchId = localStorage.getItem('selectBranchId');
    const payload: any = {
      sortBy: 'nameCode', sortOrder: 'asc',
      include: {
        status: { select: { codeValue: true } },
        associatedBranches: { select: { branchId: true } },
        vendorTeams: {
          "select": {
            "firstName": true,
            "lastName": true,
            "id": true,
            "roleId": true,
            "mobile": true,
            "teamMember": true,
            "employeeCode": true,
            "phoneNumber": true,
          }
        },
        vendorEquipments: { select: { serials: true, equipment: { select: { nameCode: true, id: true } } } },
      },
      filters: {
        associatedBranches: { some: { branchId: { equals: selectedBranchId } } },
        vendorTypes: { some: { type: { codeValue: { in: ['Contracted', 'Dedicated'] } } } },
        status: { codeValue: 'Approved' },
      },
    };
    if (searchTerm && searchTerm.length < 2) { if (callback) callback(); return; }
    if (searchTerm) {
      payload.filters = {
        ...payload.filters,
        nameCode: { contains: searchTerm },
      };
    }
    this.commonFunctionService.postApi(endpoint, payload).subscribe(
      (response: any) => {
        this.ContractedVendorOptions = response?.data?.data?.map((item: any) => ({
          label: item.nameCode, value: item.id, data: item,
        })) || [];
        // ── CHANGED: invoke callback after options are ready ──────────────────
        if (callback) callback();
      },
      () => {
        this.utilityService.showError('Error loading additional vendors.');
        // ── CHANGED: invoke callback even on error so callers don't hang ──────
        if (callback) callback();
      },
    );
  }




  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private parseDate(dateStr: any): Date | null {
    return dateStr ? new Date(dateStr) : null;
  }

  // ─── Location Helpers ─────────────────────────────────────────────────────────

  buildLocationOptions(): void {
    this.locationOptions = [
      { label: this.selectedTrip.source, value: this.selectedTrip.source },
      { label: this.selectedTrip.destination, value: this.selectedTrip.destination },
    ];
  }

  // ─── Date truncation to minute (ignore seconds & ms) ─────────────────────────

  private truncateToMinute(date: Date): Date {
    const d = new Date(date);
    d.setSeconds(0, 0);
    return d;
  }

  private toMinuteTimestamp(dateValue: any): number | null {
    if (!dateValue) return null;
    return this.truncateToMinute(new Date(dateValue)).getTime();
  }

  // ─── Duplicate Checks ─────────────────────────────────────────────────────────

  private isHandlerDuplicate(index: number): boolean {
    const current = this.handlers.at(index);
    const roleId = current.get('roleId')?.value;
    const timeFrom = this.toMinuteTimestamp(current.get('timeFrom')?.value);
    const timeTo = this.toMinuteTimestamp(current.get('timeTo')?.value);
    const location = current.get('location')?.value;

    if (!roleId || !timeFrom || !timeTo || !location) return false;

    return this.handlers.controls.some((control, i) => {
      if (i === index) return false;
      const sameRole = control.get('roleId')?.value === roleId;
      const sameFrom = this.toMinuteTimestamp(control.get('timeFrom')?.value) === timeFrom;
      const sameTo = this.toMinuteTimestamp(control.get('timeTo')?.value) === timeTo;
      const sameLocation = control.get('location')?.value === location;
      return sameRole && sameFrom && sameTo && sameLocation;
    });
  }

  private isEquipmentDuplicate(index: number): boolean {
    const current = this.equipments.at(index);
    const equipmentId = current.get('equipmentId')?.value;
    const timeFrom = this.toMinuteTimestamp(current.get('timeFrom')?.value);
    const timeTo = this.toMinuteTimestamp(current.get('timeTo')?.value);
    const location = current.get('location')?.value;

    if (!equipmentId || !timeFrom || !timeTo || !location) return false;

    return this.equipments.controls.some((control, i) => {
      if (i === index) return false;
      const sameEquip = control.get('equipmentId')?.value === equipmentId;
      const sameFrom = this.toMinuteTimestamp(control.get('timeFrom')?.value) === timeFrom;
      const sameTo = this.toMinuteTimestamp(control.get('timeTo')?.value) === timeTo;
      const sameLocation = control.get('location')?.value === location;
      return sameEquip && sameFrom && sameTo && sameLocation;
    });
  }

  private hasDuplicateHandlers(): boolean {
    for (let i = 0; i < this.handlers.length; i++) {
      if (this.isHandlerDuplicate(i)) return true;
    }
    return false;
  }

  private hasDuplicateEquipment(): boolean {
    for (let i = 0; i < this.equipments.length; i++) {
      if (this.isEquipmentDuplicate(i)) return true;
    }
    return false;
  }

  private isLastHandlerRowValid(): boolean {
    if (this.handlers.length === 0) return true;
    const lastGroup = this.handlers.at(this.handlers.length - 1) as FormGroup;
    if (this.handlerOwnershipType === 'Own' || this.handlerOwnershipType === 'Dedicated') {
      const { handlerCount, roleId, timeFrom, timeTo, location } = lastGroup.controls;
      const details = lastGroup.get('handlerDetails') as FormArray;
      return !!(handlerCount?.value && roleId?.value && timeFrom?.value && timeTo?.value && location?.value && details?.length > 0);
    }
    // Market — completely unchanged
    const { handlerCount, timeFrom, timeTo, location } = lastGroup.controls;
    return !!(handlerCount?.value && timeFrom?.value && timeTo?.value && location?.value && lastGroup.valid);
  }

  private isLastEquipmentRowValid(): boolean {
    if (this.equipments.length === 0) return true;
    const lastGroup = this.equipments.at(this.equipments.length - 1) as FormGroup;
    const { equipmentId, equipmentCode, quantity, timeFrom, timeTo, location } = lastGroup.controls;
    const baseValid = !!(equipmentId?.value && equipmentCode?.value && quantity?.value
      && timeFrom?.value && timeTo?.value && location?.value && lastGroup.valid);
    if (!baseValid) return false;
    if (this.equipmentOwnershipType === 'Own' || this.equipmentOwnershipType === 'Dedicated') {
      const details = lastGroup.get('equipmentDetails') as FormArray;
      return !!(details && details.length > 0);
    }
    return true;
  }

  // ─── Time Range Validation Against Trip Dates (to-minute precision) ───────────

  private truncateDateToMinute(date: Date): Date {
    const d = new Date(date);
    d.setSeconds(0, 0);
    return d;
  }

  private validateRowTimeRange(timeFrom: any, timeTo: any, rowLabel: string, tripStart: Date, tripEnd: Date): string | null {
    if (!timeFrom || !timeTo) return null;

    const from = this.truncateDateToMinute(new Date(timeFrom));
    const to = this.truncateDateToMinute(new Date(timeTo));
    const tripStartM = this.truncateDateToMinute(new Date(tripStart));
    const tripEndM = this.truncateDateToMinute(new Date(tripEnd));

    if (from < tripStartM || from > tripEndM) {
      return `${rowLabel}: Time From must be within trip dates (${this.formatDateDisplay(tripStart)} – ${this.formatDateDisplay(tripEnd)}).`;
    }
    if (to < tripStartM || to > tripEndM) {
      return `${rowLabel}: Time To must be within trip dates (${this.formatDateDisplay(tripStart)} – ${this.formatDateDisplay(tripEnd)}).`;
    }
    if (from >= to) {
      return `${rowLabel}: Time From must be before Time To.`;
    }
    return null;
  }

  private formatDateDisplay(date: Date): string {
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      + ' ' + date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  private validateAllRowTimes(): boolean {
    const tripStart = this.selectedTrip?.startDate ? new Date(this.selectedTrip.startDate) : null;
    const tripEnd = this.selectedTrip?.endDate ? new Date(this.selectedTrip.endDate) : null;

    if (!tripStart || !tripEnd) return true;

    for (let i = 0; i < this.handlers.length; i++) {
      const h = this.handlers.at(i);
      const err = this.validateRowTimeRange(h.get('timeFrom')?.value, h.get('timeTo')?.value, `Handler row ${i + 1}`, tripStart, tripEnd);
      if (err) { this.utilityService.showError(err); return false; }
    }

    for (let i = 0; i < this.equipments.length; i++) {
      const e = this.equipments.at(i);
      const err = this.validateRowTimeRange(e.get('timeFrom')?.value, e.get('timeTo')?.value, `Equipment row ${i + 1}`, tripStart, tripEnd);
      if (err) { this.utilityService.showError(err); return false; }
    }

    return true;
  }

  // ─── Inline time error helpers (used in template) ────────────────────────────

  getHandlerTimeError(index: number, field: 'timeFrom' | 'timeTo'): string {
    const group = this.handlers.at(index) as FormGroup;
    const ctrl = group?.get(field);
    if (!ctrl?.touched && !ctrl?.dirty) return '';

    if (ctrl?.hasError('required') || !ctrl?.value) return 'This field is required.';

    const tripStart = this.selectedTrip?.startDate ? new Date(this.selectedTrip.startDate) : null;
    const tripEnd = this.selectedTrip?.endDate ? new Date(this.selectedTrip.endDate) : null;

    if (tripStart && tripEnd) {
      const val = this.truncateDateToMinute(new Date(ctrl.value));
      const startM = this.truncateDateToMinute(new Date(tripStart));
      const endM = this.truncateDateToMinute(new Date(tripEnd));

      if (val < startM || val > endM) {
        return `Must be within trip dates (${this.formatDateDisplay(tripStart)} – ${this.formatDateDisplay(tripEnd)}).`;
      }

      if (field === 'timeFrom') {
        const toVal = group.get('timeTo')?.value;
        if (toVal) {
          const toM = this.truncateDateToMinute(new Date(toVal));
          if (val >= toM) return 'Time From must be before Time To.';
        }
      }

      if (field === 'timeTo') {
        const fromVal = group.get('timeFrom')?.value;
        if (fromVal) {
          const fromM = this.truncateDateToMinute(new Date(fromVal));
          if (val <= fromM) return 'Time To must be after Time From.';
        }
      }
    }

    return '';
  }

  getEquipmentTimeError(index: number, field: 'timeFrom' | 'timeTo'): string {
    const group = this.equipments.at(index) as FormGroup;
    const ctrl = group?.get(field);
    if (!ctrl?.touched && !ctrl?.dirty) return '';

    if (ctrl?.hasError('required') || !ctrl?.value) return 'This field is required.';

    const tripStart = this.selectedTrip?.startDate ? new Date(this.selectedTrip.startDate) : null;
    const tripEnd = this.selectedTrip?.endDate ? new Date(this.selectedTrip.endDate) : null;

    if (tripStart && tripEnd) {
      const val = this.truncateDateToMinute(new Date(ctrl.value));
      const startM = this.truncateDateToMinute(new Date(tripStart));
      const endM = this.truncateDateToMinute(new Date(tripEnd));

      if (val < startM || val > endM) {
        return `Must be within trip dates (${this.formatDateDisplay(tripStart)} – ${this.formatDateDisplay(tripEnd)}).`;
      }

      if (field === 'timeFrom') {
        const toVal = group.get('timeTo')?.value;
        if (toVal) {
          const toM = this.truncateDateToMinute(new Date(toVal));
          if (val >= toM) return 'Time From must be before Time To.';
        }
      }

      if (field === 'timeTo') {
        const fromVal = group.get('timeFrom')?.value;
        if (fromVal) {
          const fromM = this.truncateDateToMinute(new Date(fromVal));
          if (val <= fromM) return 'Time To must be after Time From.';
        }
      }
    }

    return '';
  }


  getHandlerOptionsForRow(rowIndex: number): any[] {
    return this.handlerOptionsMap[rowIndex] || [];
  }

  onHandlerRowRoleChange(event: any, rowIndex: number): void {
    const roleId = event?.value;
    const details = this.getHandlerDetails(rowIndex);
    while (details?.length > 0) details.removeAt(0);
    this.handlerOptionsMap[rowIndex] = [];

    if (!roleId) return;

    if (this.handlerOwnershipType === 'Dedicated') {
      this.filterContractedHandlersByRole(roleId, rowIndex);
    }
  }

  private filterContractedHandlersByRole(roleId: string, rowIndex: number): void {
    const vendorId = this.resourceAllocationForm.get('handlerVendorId')?.value;
    if (!vendorId) {
      this.handlerOptionsMap = { ...this.handlerOptionsMap, [rowIndex]: [] };
      return;
    }

    const vendorObj = (this.selectedHandlerVendorOption?.id === vendorId) ? this.selectedHandlerVendorOption : null;
    const vendorTeams: any[] = vendorObj?.vendorTeams || vendorObj?.data?.vendorTeams || [];

    if (vendorTeams && vendorTeams.length > 0) {
      this.populateVendorTeamOptions(vendorTeams, roleId, rowIndex);
    } else {
      this.fetchVendorTeamsAndFilter(vendorId, roleId, rowIndex);
    }
  }

  private fetchVendorTeamsAndFilter(vendorId: string, roleId: string, rowIndex: number): void {
    const endpoint = environment.baseUrls.api + VENDOR_ENDPOINTS.GET_ALL;
    const payload = {
      filters: { id: { equals: vendorId } },
      include: {
        vendorTeams: {
          select: {
            firstName: true,
            lastName: true,
            id: true,
            roleId: true,
            mobile: true,
            teamMember: true,
            employeeCode: true,
            phoneNumber: true,
          }
        },
        vendorEquipments: { select: { serials: true, equipment: { select: { nameCode: true, id: true } } } },
      }
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe(
      (res: any) => {
        const vendor = res?.data?.data?.[0];
        if (vendor) {
          this.selectedHandlerVendorOption = vendor;
          const teams = vendor.vendorTeams || [];
          this.populateVendorTeamOptions(teams, roleId, rowIndex);
        } else {
          this.handlerOptionsMap = { ...this.handlerOptionsMap, [rowIndex]: [] };
          this.cdr.detectChanges();
        }
      },
      () => {
        this.handlerOptionsMap = { ...this.handlerOptionsMap, [rowIndex]: [] };
        this.cdr.detectChanges();
      }
    );
  }

  private populateVendorTeamOptions(vendorTeams: any[], roleId: string, rowIndex: number): void {
    this.handlerOptionsMap = {
      ...this.handlerOptionsMap,
      [rowIndex]: vendorTeams
        .filter((t: any) => t.roleId === roleId)
        .map((t: any) => ({
          data: t,
          label: `${t.firstName || ''} ${t.lastName || ''} (${t.teamMember || ''})`.trim(),
          value: t.id,
        })),
    };
    this.cdr.detectChanges();
  }

  // ─── Handler Detail Popup (Own / Dedicated) ───────────────────────────────────

  openHandlerDetailPopup(rowIndex: number): void {
    const row = this.handlers.at(rowIndex) as FormGroup;
    const count = row.get('handlerCount')?.value;
    if (!count || count < 1) {
      this.utilityService.showWarn('Please enter Handler Count before adding handler details.');
      return;
    }
    if (this.handlerOwnershipType === 'Dedicated') {
      const available = this.getAvailableContractedHandlerCount(rowIndex);
      if (available === 0) {
        this.utilityService.showWarn(
          'No team members available for this role. Please select a role first or check vendor team configuration.'
        );
        return;
      }
      if (count > available) {
        this.utilityService.showWarn(
          `Handler Count (${count}) exceeds available team members (${available}) for the selected role. Please reduce Handler Count.`
        );
        return;
      }
    }
    this.handlerDetailRowIndex = rowIndex;
    const details = this.getHandlerDetails(rowIndex);
    while (details.length < count) {
      details.push(this.fb.group({
        handlerId: ['', Validators.required],
        employeeName: [''],
        employeeCode: [''],
        contact: ['', [Validators.pattern('^[0-9]{10}$')]],
      }));
    }
    this.showHandlerDetailPopup = true;
  }

  closeHandlerDetailPopup(): void {
    this.showHandlerDetailPopup = false;
    this.handlerDetailRowIndex = -1;
  }

  // ─── Equipment Detail Helpers ────────────────────────────────────────────────

  get currentEquipmentDetailMax(): number {
    if (this.equipmentDetailRowIndex < 0 || this.equipmentDetailRowIndex >= this.equipments.length) return 0;
    return this.equipments.at(this.equipmentDetailRowIndex)?.get('quantity')?.value || 0;
  }

  getEquipmentGroupAt(rowIndex: number): FormGroup {
    return this.equipments.at(rowIndex) as FormGroup;
  }

  getEquipmentDetails(rowIndex: number): FormArray {
    const fg = this.equipments.at(rowIndex) as FormGroup;
    return (fg?.get('equipmentDetails') as FormArray) ?? this.fb.array([]);
  }

  getEquipmentDetailGroupAt(rowIndex: number, detailIndex: number): FormGroup {
    return this.getEquipmentDetails(rowIndex).at(detailIndex) as FormGroup;
  }

  getEquipmentSerialOptionsForRow(rowIndex: number): any[] {
    return this.equipmentSerialOptions[rowIndex] || [];
  }

  openEquipmentDetailPopup(rowIndex: number): void {
    const row = this.equipments.at(rowIndex) as FormGroup;
    const qty = row.get('quantity')?.value;
    if (!qty || qty < 1) {
      this.utilityService.showWarn('Please enter Quantity before adding equipment details.');
      return;
    }
    if (!row.get('equipmentId')?.value) {
      this.utilityService.showWarn('Please select an Equipment before adding details.');
      return;
    }
    this.equipmentDetailRowIndex = rowIndex;
    // Load serial options if Own and not already loaded
    if (this.equipmentOwnershipType === 'Own' &&
      (!this.equipmentSerialOptions[rowIndex] || this.equipmentSerialOptions[rowIndex].length === 0)) {
      this.loadEquipmentSerials(row.get('equipmentId')?.value, rowIndex);
    } else if (this.equipmentOwnershipType === 'Dedicated' &&
      (!this.equipmentSerialOptions[rowIndex] || this.equipmentSerialOptions[rowIndex].length === 0)) {
      const equipId = row.get('equipmentId')?.value;
      const opt = this.equipmentOptions.find((o: any) => o.value === equipId);
      if (opt?.data?.serials) {
        this.equipmentSerialOptions = {
          ...this.equipmentSerialOptions,
          [rowIndex]: (opt.data.serials || []).map((s: any) => ({
            label: s.serialNumber,
            value: s.serialNumber,
            data: { serialNumber: s.serialNumber, itemId: equipId },
          })),
        };
      }
    }
    // Dedicated: warn if quantity exceeds available serials
    if (this.equipmentOwnershipType === 'Dedicated') {
      const available = this.equipmentSerialOptions[rowIndex]?.length || 0;
      if (available === 0) {
        this.utilityService.showWarn(
          'No serials available for this equipment. Please select equipment first or check vendor inventory.'
        );
        return;
      }
      if (qty > available) {
        this.utilityService.showWarn(
          `Quantity (${qty}) exceeds available serials (${available}). Please reduce quantity.`
        );
        return;
      }
    }
    // Auto-populate detail rows up to quantity (create default blank rows or trim)
    const details = this.getEquipmentDetails(rowIndex);
    while (details.length < qty) {
      details.push(this.fb.group({
        serialId: [''],
        equipmentSrNo: ['', Validators.required],
        operatorName: [''],
        operatorContact: ['', [Validators.pattern('^[0-9]{10}$')]],
      }));
    }
    while (details.length > qty) {
      details.removeAt(details.length - 1);
    }
    this.showEquipmentDetailPopup = true;
  }

  closeEquipmentDetailPopup(): void {
    this.showEquipmentDetailPopup = false;
    this.equipmentDetailRowIndex = -1;
  }

  // ─── Input Helpers ────────────────────────────────────────────────────────────

  applyTitleCase(event: Event, group: FormGroup, field: string): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\b\w/g, (c) => c.toUpperCase());
    input.value = val;
    group.get(field)?.setValue(val, { emitEvent: false });
  }

  applyUpperCase(event: Event, group: FormGroup, field: string): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.toUpperCase();
    input.value = val;
    group.get(field)?.setValue(val, { emitEvent: false });
  }

  // ─── Default Active-Tab Getters ───────────────────────────────────────────────

  get defaultBidResponseTab(): string {
    if (!this.bidSummaryData) return '0';
    if (this.bidSummaryData.vehicle) return '0';
    if (this.bidSummaryData.handler) return '1';
    if (this.bidSummaryData.equipment) return '2';
    return '0';
  }

  get defaultViewTripBidTab(): string {
    if (!this.viewTripBidData) return '0';
    if (this.viewTripBidData.vehicle) return '0';
    if (this.viewTripBidData.handler) return '1';
    if (this.viewTripBidData.equipment) return '2';
    return '0';
  }

  addEquipmentDetail(): void {
    if (this.equipmentDetailRowIndex < 0) return;
    const details = this.getEquipmentDetails(this.equipmentDetailRowIndex);
    const maxCount = this.equipments.at(this.equipmentDetailRowIndex).get('quantity')?.value || 0;
    if (details.length >= maxCount) {
      this.utilityService.showWarn(`Cannot add more than ${maxCount} equipment detail(s).`);
      return;
    }
    details.push(this.fb.group({
      serialId: [''],
      equipmentSrNo: ['', Validators.required],
      operatorName: [''],
      operatorContact: ['', [Validators.pattern('^[0-9]{10}$')]],
    }));
  }

  removeEquipmentDetail(detailIndex: number): void {
    if (this.equipmentDetailRowIndex < 0) return;
    this.getEquipmentDetails(this.equipmentDetailRowIndex).removeAt(detailIndex);
  }

  onEquipmentDetailSerialChange(event: any, detailIndex: number): void {
    if (this.equipmentDetailRowIndex < 0) return;
    const detailGroup = this.getEquipmentDetailGroupAt(this.equipmentDetailRowIndex, detailIndex);
    const serialVal = event?.value !== undefined ? event.value : (typeof event === 'string' ? event : event?.serialNumber || '');
    detailGroup.patchValue({
      serialId: serialVal || '',
      equipmentSrNo: serialVal || '',
    });
  }

  private loadEquipmentSerials(itemId: string, rowIndex: number): void {
    const endpoint = environment.baseUrls.api + ON_HAND_INVENTORY_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1, limit: 200, sortBy: 'createdAt', sortOrder: 'asc',
      filters: { itemId: { equals: itemId } },
      include: {
        onHandInventorySerial: {
          select: { serialNo: true, itemId: true },
        },
      },
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe(
      (response: any) => {
        const records: any[] = response?.data?.data || [];
        // Flatten all serialNo entries from all inventory records for this item
        const allSerials: any[] = [];
        const seen = new Set<string>();
        records.forEach((record: any) => {
          (record.onHandInventorySerial || []).forEach((serial: any) => {
            if (serial.serialNo && !seen.has(serial.serialNo)) {
              seen.add(serial.serialNo);
              allSerials.push({
                label: serial.serialNo,
                value: serial.serialNo,   // use serialNo as value directly
                data: { serialNumber: serial.serialNo, itemId: serial.itemId },
              });
            }
          });
        });
        this.equipmentSerialOptions = {
          ...this.equipmentSerialOptions,
          [rowIndex]: allSerials,
        };
      },
      () => { this.equipmentSerialOptions = { ...this.equipmentSerialOptions, [rowIndex]: [] }; },
    );
  }

  private hasDuplicateHandlerDetail(rowIndex: number): boolean {
    const details = this.getHandlerDetails(rowIndex);
    const ids = details.controls
      .map(c => c.get('handlerId')?.value)
      .filter(v => !!v);
    return ids.length !== new Set(ids).size;
  }

  getAvailableContractedHandlerCount(rowIndex: number): number {
    if (this.handlerOwnershipType !== 'Dedicated') return Infinity;
    return (this.handlerOptionsMap[rowIndex] || []).length;
  }

  getHandlerDetailDuplicateError(rowIndex: number, detailIndex: number): string {
    const details = this.getHandlerDetails(rowIndex);
    const currentId = details.at(detailIndex)?.get('handlerId')?.value;
    if (!currentId) return '';
    const ids = details.controls.map(c => c.get('handlerId')?.value);
    const duplicates = ids.filter((id, i) => id === currentId && i !== detailIndex);
    return duplicates.length > 0 ? 'This handler is already added in this row.' : '';
  }

  getEquipmentSerialDuplicateError(rowIndex: number, detailIndex: number): string {
    const details = this.getEquipmentDetails(rowIndex);
    const currentSerial = details.at(detailIndex)?.get('equipmentSrNo')?.value;
    if (!currentSerial) return '';
    const serials = details.controls.map(c => c.get('equipmentSrNo')?.value);
    const duplicates = serials.filter((s, i) => s === currentSerial && i !== detailIndex);
    return duplicates.length > 0 ? 'This serial number is already added in this row.' : '';
  }

  private hasEquipmentDetailDuplicateSerial(rowIndex: number): boolean {

    const details = this.getEquipmentDetails(rowIndex);
    const serials = details.controls.map(c => c.get('equipmentSrNo')?.value).filter(s => !!s);
    return serials.length !== new Set(serials).size;
  }

  addHandlerDetail(): void {
    if (this.handlerDetailRowIndex < 0) return;
    const details = this.getHandlerDetails(this.handlerDetailRowIndex);
    const maxCount = this.handlers.at(this.handlerDetailRowIndex).get('handlerCount')?.value || 0;
    if (details.length >= maxCount) {
      this.utilityService.showWarn(`Cannot add more than ${maxCount} handler(s).`);
      return;
    }
    details.push(this.fb.group({
      handlerId: ['', Validators.required],
      employeeName: [''],
      employeeCode: [''],
      contact: ['', [Validators.pattern('^[0-9]{10}$')]],
    }));
  }

  removeHandlerDetail(detailIndex: number): void {
    if (this.handlerDetailRowIndex < 0) return;
    this.getHandlerDetails(this.handlerDetailRowIndex).removeAt(detailIndex);
  }

  getHandlerDetailSelectedOption(rowIndex: number, detailIndex: number): any {
    const detailGroup = this.getHandlerDetailGroupAt(rowIndex, detailIndex);
    if (!detailGroup) return null;
    const handlerId = detailGroup.get('handlerId')?.value;
    const employeeCode = detailGroup.get('employeeCode')?.value;
    const contact = detailGroup.get('contact')?.value;
    const employeeName = detailGroup.get('employeeName')?.value;
    if (!handlerId) return null;
    return {
      id: handlerId,
      nameCode: employeeName || handlerId,
      employeeCode: employeeCode,
      phoneNumber: contact,
    };
  }

  onHandlerDetailOptionSelect(event: any, detailIndex: number): void {
    if (this.handlerDetailRowIndex < 0) return;
    const detailGroup = this.getHandlerDetailGroupAt(this.handlerDetailRowIndex, detailIndex);
    const item = event?.data || event;
    if (item) {
      detailGroup.patchValue({
        handlerId: item.id || detailGroup.get('handlerId')?.value,
        employeeName: item.nameCode || item.fullName || item.name || '',
        employeeCode: item.employeeCode || item.teamMember || item.empCode || '',
        contact: item.phoneNumber || item.mobile || item.employeeContact || '',
      });
    }
  }

  onHandlerDetailChange(event: any, detailIndex: number): void {
    if (this.handlerDetailRowIndex < 0) return;
    const detailGroup = this.getHandlerDetailGroupAt(this.handlerDetailRowIndex, detailIndex);
    const handlerId = event?.value;

    const item = event?.data || event;
    if (item && (item.employeeCode || item.phoneNumber || item.teamMember || item.mobile)) {
      detailGroup.patchValue({
        employeeName: item.nameCode || item.fullName || item.name || detailGroup.get('employeeName')?.value || '',
        employeeCode: item.employeeCode || item.teamMember || item.empCode || '',
        contact: item.phoneNumber || item.mobile || item.employeeContact || '',
      });
      return;
    }

    const options = this.getHandlerOptionsForRow(this.handlerDetailRowIndex);
    const selected = options.find((o: any) => o.value === handlerId);
    if (selected?.data) {
      detailGroup.patchValue({
        employeeName: selected.label || selected.data?.fullName || '',
        employeeCode: selected.data?.employeeCode || selected.data?.teamMember || selected.data?.empCode || '',
        contact: selected.data?.phoneNumber || selected.data?.mobile || selected.data?.employeeContact || '',
      });
    }
  }

  // ─── Handler Events ───────────────────────────────────────────────────────────

  onHandlerChange(event: any, index: number): void {
    const handlerGroup = this.handlers.at(index) as FormGroup;
    const selectedHandlerId = event?.value;

    handlerGroup.patchValue({ employeeCode: '', contact: '' });
    const selectedHandler = this.handlerOptions.find((o) => o.value === selectedHandlerId);
    if (selectedHandler?.data) {
      handlerGroup.patchValue({
        employeeCode: selectedHandler?.data?.employeeCode || selectedHandler?.data?.teamMember || '',
        contact: selectedHandler?.data?.phoneNumber || selectedHandler?.data?.mobile || '',
        roleId: selectedHandler?.data?.roleId || '',
      });
    }
  }





  // ─── Equipment Events ─────────────────────────────────────────────────────────

  onEquipmentChange(event: any, index: number): void {
    const equipmentGroup = this.equipments.at(index) as FormGroup;
    const selectedEquipmentId = event?.value;

    equipmentGroup.patchValue({ equipmentCode: '', quantity: '' });
    const selectedEquipment = this.equipmentOptions.find((o) => o.value === selectedEquipmentId);
    const equipData = selectedEquipment?.data || (selectedEquipmentId ? { id: selectedEquipmentId, nameCode: selectedEquipment?.label || '' } : null);
    if (selectedEquipment?.data) {
      equipmentGroup.patchValue({
        equipmentId: selectedEquipment?.data?.equipmentId || selectedEquipment?.data?.id || '',
        equipmentCode: selectedEquipment?.data?.equipment?.itemId || selectedEquipment?.data?.itemId || '',
        equipmentData: equipData,
        quantity: 1,
      });
    } else {
      equipmentGroup.patchValue({ equipmentData: equipData });
    }
    // Clear existing details when equipment changes
    const details = equipmentGroup.get('equipmentDetails') as FormArray;
    if (details) while (details.length > 0) details.removeAt(0);
    this.equipmentSerialOptions = { ...this.equipmentSerialOptions, [index]: [] };

    // Load serial options from inventory for Own type
    if (this.equipmentOwnershipType === 'Own' && selectedEquipmentId) {
      this.loadEquipmentSerials(selectedEquipmentId, index);
    } else if (this.equipmentOwnershipType === 'Dedicated' && selectedEquipment?.data?.serials) {
      this.equipmentSerialOptions = {
        ...this.equipmentSerialOptions,
        [index]: (selectedEquipment.data.serials || []).map((s: any) => ({
          label: s.serialNumber,
          value: s.serialNumber,
          data: { serialNumber: s.serialNumber, itemId: selectedEquipmentId },
        })),
      };
    }
  }



  // ─── Table / Data ─────────────────────────────────────────────────────────────


  private autoSelectMatchingRow(): void {
    const searchVal = this.targetTripNumber || this.lastPayload?.search;
    const targetId = this.targetTripId;
    if (!searchVal && !targetId) {
      return;
    }
    const matched = this.rowData.find((r: any) =>
      (targetId && r?.id === targetId) ||
      (searchVal && (r?.tripNumber === searchVal || r?.tripNo === searchVal))
    );
    if (matched) {
      this.selectedRow = matched;
      if (this.selectedRow?.status?.codeValue && !this.isSelectedRowCancelled) {
        this.enableReleaseButton = true;
      }
    }
  }
  clearUrlQueryParams(): void {
    const currentParams = this.route.snapshot.queryParams;
    if (
      currentParams['tripNumber'] ||
      currentParams['search'] ||
      currentParams['tripId'] ||
      currentParams['id']
    ) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          tripNumber: null,
          search: null,
          tripId: null,
          id: null
        },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });
    }
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    if (payload?.search !== undefined) {
      this.targetTripNumber = payload.search || '';
      if (!this.targetTripNumber) {
        this.targetTripId = '';
        this.clearUrlQueryParams();
        this.listStateService.clear('TRIP');
      }
    }
    if (!payload?.search && (!payload?.filters || Object.keys(payload.filters).length === 0)) {
      this.clearUrlQueryParams();
    }
    this.getData(this.lastPayload);
  }

  onClearFilters(): void {
    this.targetTripNumber = '';
    this.targetTripId = '';
    this.selectedRow = null;
    this.lastPayload = {
      ...this.lastPayload,
      search: '',
      filters: {},
      page: 1
    };
    this.clearUrlQueryParams();
    this.listStateService.clear('TRIP');
    this.getData(this.lastPayload);
  }

  openInspectionForm(row: any): void {
    const selected = (Array.isArray(row) ? row[0] : row) || this.selectedRow;
    if (!this.canExecuteTripAction(selected, 'open inspection form')) {
      return;
    }
    if (!selected?.id) {
      this.utilityService.showWarn('Please select a row to inspect.');
      return;
    }

    this.inspectionSelectedRow = selected;
    this.inspectionFormConfig = null;
    this.showInspectionDialog = true;
    this.loadInspectionFormConfig();
  }

  closeInspectionDialog(): void {
    this.showInspectionDialog = false;
    this.inspectionFormLoading = false;
    this.inspectionFormSaving = false;
    this.inspectionFormConfig = null;
    this.inspectionSelectedRow = null;
  }

  onInspectionFormSubmit(event: InspectionFormSubmitEvent): void {
    const configId = event?.config?.id || this.inspectionFormConfig?.id;
    const documentId = this.inspectionSelectedRow?.id;

    if (!configId || !documentId) {
      this.utilityService.showWarn('Inspection configuration or selected document is missing.');
      return;
    }

    const payload = {
      inspectionFormConfigId: configId,
      documentId,
      inspectionDate: event.inspectionDate || new Date().toISOString(),
      responses: event.responses
    };

    const endpoint = environment.baseUrls.api + INSPECTION_FORM_ENDPOINTS.ADD;
    this.inspectionFormSaving = true;
    this.commonFunctionService.postApi(endpoint, payload).subscribe({
      next: () => {
        this.inspectionFormSaving = false;
        this.utilityService.showSuccess('Inspection saved successfully.');
        this.closeInspectionDialog();
      },
      error: (error: any) => {
        this.inspectionFormSaving = false;
        this.utilityService.showError(error?.error?.message || error?.message || 'Failed to save inspection.');
      }
    });
  }

  private loadInspectionFormConfig(): void {
    const endpoint = environment.baseUrls.api + FORM_CONFIG_ENDPOINTS.GET_ALL;
    const payload = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      include: {
        module: true,
        subModule: true,
        component: true
      },
      filters: {
        module: { componentName: 'Operations' },
        subModule: { componentName: 'Planning' },
        component: { componentName: 'Trip Planning' }
      }
    };

    this.inspectionFormLoading = true;
    this.commonFunctionService.postApi(endpoint, payload).subscribe({
      next: (response: any) => {
        this.inspectionFormLoading = false;
        this.inspectionFormConfig = response?.data?.data?.[0] || null;
        if (!this.inspectionFormConfig) {
          this.utilityService.showWarn('No inspection form configuration found for Trip Planning.');
          this.closeInspectionDialog();
        }
      },
      error: (error: any) => {
        this.inspectionFormLoading = false;
        this.utilityService.showError(error?.error?.message || error?.message || 'Failed to load inspection form.');
        this.closeInspectionDialog();
      }
    });
  }


  getData(payload: any = {}): void {
    if (payload) {
      this.lastPayload = { ...this.lastPayload, ...payload };
    }
    const payloadObj = this.buildPayload();
    if (payload?.filters) {
      payloadObj.filters = { ...payloadObj.filters, ...payload.filters };
    }
    this.fleetService.getTrip(payloadObj).subscribe({
      next: (response) => {
        this.rowData = [...(response?.data?.data || [])];
        this.totalItems = response?.data?.totalRecords || 0;
        this.autoSelectMatchingRow();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error fetching trip data:', err);
        this.utilityService.showError('Error fetching trip data.');
      },
    });
  }

  buildPayload(extra = {}, iscancelled: boolean = false): any {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'tripNumber',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...extra,
      filters: {
        status: { codeValue: { in: ['Created', 'Quotation Received'] } },
        isCancelled: iscancelled,
        ...(this.lastPayload.filters ? this.lastPayload.filters : {})
      },
      include: {
        hubLoadings: true,
        hubReceivings: true,
        hubScanSessions: true,
        bookingJobs: true,
        totalVolume: true,
        totalWeight: true,
        routeKm: true,
        branch: { select: { id: true, branchName: true, branchCode: true } },
        tripEvents: { select: { eventName: true, eventDate: true } },
        vehicleInfos: { select: { driverName: true, driverCode: true, vehicleNumber: true } },
        status: { select: { codeValue: true } },
        vehicleType: { select: { vehicleType: true, capacity: true, capacityUom: true } },
        vendor: { select: { id: true, name: true, code: true, nameCode: true } },
        vehicle: { select: { id: true, vehicleNumber: true, vendor: { select: { id: true, nameCode: true } } } },
        driver: { select: { nameCode: true } },
        tripHandlers: {
          select: { ownershipType: true, vendor: { select: { id: true, name: true, code: true, nameCode: true } } },
          include: {
            bid: {
              include: { bidSuppliers: { include: { vendor: true, bidSupplierResponses: true } } }
            },
            details: {
              include: {
                role: { select: { id: true, roleName: true } },
                handlerInfo: {
                  select: {
                    employeeName: true,
                    empCode: true,
                    employeeContact: true,
                    vendorEmployeeId: true,
                    employeeId: true
                  }
                }
              }
            }
          }
        },
        tripEquipments: {
          select: { ownershipType: true, vendor: { select: { id: true, name: true, code: true, nameCode: true } } },
          include: {
            bid: {
              include: {
                bidSuppliers: {
                  include: { vendor: true, bidSupplierResponses: true }
                }
              }
            },
            details: {
              include: {
                equipment: {
                  select: { id: true, itemId: true, nameCode: true }
                },
                equipmentInfo: {
                  select: {
                    operatorName: true,
                    operatorContact: true,
                    equipmentSrNo: true
                  }
                }
              }
            }
          }
        },
        bid: {
          where: { tripHandler: null, tripEquipment: null },
          include: {
            bidSuppliers: {
              include: { vendor: true, bidSupplierResponses: true }
            }
          }
        },
        tripSheet: {
          include: {
            vehicle: {
              select: {
                id: true,
                vehicleNumber: true
              }
            },
            driver: {
              select: { id: true, nameCode: true }
            }
          }
        }
      }
    };
  }

  viewData(row: any): void {
    if (!row) {
      this.fleetService.getTrip(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      }); return;
    }
    const selected = Array.isArray(row) ? row[0] : row;

    if (selected?.loadStatus === 'EMPTY') {
      this.selectedTrip = selected;
      this.emptyTripViewOnly = true;
      this.openEmptyTripDialog = true;
      return;
    }

    this.openViewTripDialog(selected);
  }

  openViewTripDialog(trip: any): void {
    this.viewTripData = trip;
    this.viewTripBidData = null;
    this.viewTripBidError = null;
    this.viewTripBidLoading = false;
    this.showViewTripDialog = true;
    this.loadViewBidSummary(trip?.id);
  }

  closeViewTripDialog(): void {
    this.showViewTripDialog = false;
    this.viewTripData = null;
    this.viewTripBidData = null;
    this.viewTripBidError = null;
    this.viewTripBidLoading = false;
  }

  loadViewBidSummary(tripId: string): void {
    if (!tripId) {
      // No trip id — skip API, fallback will render from row data
      return;
    }
    this.viewTripBidLoading = true;
    this.viewTripBidError = null;

    const endpoint = `${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS.GET_BID_SUMMARY}/${tripId}`;
    this.commonFunctionService.putApi(endpoint, {}).subscribe({
      next: (res: any) => {
        this.viewTripBidLoading = false;
        this.viewTripBidData = res?.data || null;
        // viewTripBidData === null → fallback panels render from viewTripData
        this.cdr.detectChanges();
      },
      error: () => {
        // On API error silently fall through to fallback — don't block view
        this.viewTripBidLoading = false;
        this.viewTripBidData = null;
        this.cdr.detectChanges();
      },
    });
  }

  // ── Info Detail Popup ────────────────────────────────────────────────────────

  openInfoDetail(type: 'handler' | 'equipment', items: any[], vendorName: string): void {
    this.infoDetailType = type;
    this.infoDetailItems = items || [];
    this.infoDetailVendorName = vendorName;
    this.showInfoDetailPopup = true;
  }

  closeInfoDetail(): void {
    this.showInfoDetailPopup = false;
    this.infoDetailItems = [];
    this.infoDetailVendorName = '';
  }

  // ── Fallback tab count helpers ────────────────────────────────────────────────

  getTotalHandlerDetails(trip: any): number {
    if (!trip?.tripHandlers?.length) return 0;
    return trip.tripHandlers.reduce(
      (acc: number, h: any) => acc + (h.tripHandlerDetails?.length || 0), 0
    );
  }

  getTotalEquipmentDetails(trip: any): number {
    if (!trip?.tripEquipments?.length) return 0;
    return trip.tripEquipments.reduce(
      (acc: number, e: any) => acc + (e.tripEquipmentDetails?.length || 0), 0
    );
  }

  // ── View-mode Bid Helpers ────────────────────────────────────────────────────

  /** Vendors who responded with a non-null response and are interested */
  getViewRespondedCount(vendors: any[]): number {
    return (vendors || []).filter(
      (v) => v.interested === true && v.response !== null
    ).length;
  }

  /** Vendors who declined or have no response */
  getViewDeclinedCount(vendors: any[]): number {
    return (vendors || []).filter(
      (v) => !v.interested || v.response === null
    ).length;
  }

  /**
   * For the matrix table: unique vendors who responded to at least one detail row.
   */
  getViewRespondingVendors(details: any[]): any[] {
    const vendorMap = new Map<string, any>();
    (details || []).forEach((detail) => {
      (detail.suppliers || []).forEach((v: any) => {
        if (v.interested === true && v.response !== null && !vendorMap.has(v.vendorId)) {
          vendorMap.set(v.vendorId, v);
        }
      });
    });
    return Array.from(vendorMap.values());
  }

  /** Resolve a vendor's data for a specific detail row */
  getViewVendorForDetail(detail: any, vendorId: string): any {
    return (detail.suppliers || []).find((v: any) => v.vendorId === vendorId) || null;
  }


  async addData(): Promise<void> {
    const navInfo = { master: 'trip', initialValue: {}, returnUrl: this.router.url };
    this.router.navigate(['/masterData/fleet/trip/transport-job-planning'], {
      info: navInfo,
      state: { info: navInfo }
    });
  }

  async editData(row: any): Promise<void> {
    if (!row) { this.utilityService.showWarn('Please select a row to edit.'); return; }
    const selected = Array.isArray(row) ? row[0] : row;

    if (!this.canExecuteTripAction(selected, 'edit')) {
      return;
    }

    if (selected?.loadStatus === 'EMPTY') {
      this.selectedTrip = selected;
      this.emptyTripViewOnly = false;
      this.openEmptyTripDialog = true;
      return;
    }

    const navInfo = {
      master: 'trip',
      initialValue: selected,
      tripId: selected?.id,
      returnUrl: this.router.url
    };

    this.router.navigate(['/masterData/fleet/trip/transport-job-planning'], {
      info: navInfo,
      state: { info: navInfo, tripId: selected?.id }
    });
  }

  confirmDelete(item: string | any | any[]): void {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string' ? [item]
        : item && typeof item === 'object' && item.id ? [item.id] : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }
    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        `Are you sure you want to delete ${idArray.length} record(s)?`,
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.fleetService.deleteTrip(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  // ─── Handler Form Array ───────────────────────────────────────────────────────

  addHandler(): void {
    if (!this.handlerOwnershipType) {
      this.utilityService.showWarn('Please select an Ownership Type first.'); return;
    }
    if (!this.isLastHandlerRowValid()) {
      this.utilityService.showWarn('Please complete the current handler row before adding a new one.');
      if (this.handlers.length > 0) {
        const lastGroup = this.handlers.at(this.handlers.length - 1) as FormGroup;
        Object.keys(lastGroup.controls).forEach((key) => lastGroup.get(key)?.markAsTouched());
      }
      return;
    }
    if (this.handlerOwnershipType === 'Own' || this.handlerOwnershipType === 'Dedicated') {
      this.handlers.push(this.fb.group({
        handlerCount: [null, [Validators.required, Validators.min(1)]],
        roleId: ['', Validators.required],
        roleData: [null],
        askingPrice: [null],
        timeFrom: [null, Validators.required],
        timeTo: [null, Validators.required],
        location: ['', Validators.required],
        handlerDetails: this.fb.array([]),
      }));
    } else {
      // ── Market — completely unchanged ──────────────────────────────────────
      this.handlers.push(this.fb.group({
        handlerCount: [null, [Validators.required, Validators.min(1)]],
        roleId: ['', Validators.required],
        roleData: [null],
        askingPrice: [null],
        timeFrom: [null, Validators.required],
        timeTo: [null, Validators.required],
        location: ['', Validators.required],
      }));
    }
  }

  removeHandler(index: number): void {
    if (this.handlers.length > 0) this.handlers.removeAt(index);
  }

  // ─── Equipment Form Array ─────────────────────────────────────────────────────

  addEquipment(): void {
    if (!this.equipmentOwnershipType) {
      this.utilityService.showWarn('Please select an Ownership Type first.'); return;
    }
    if (!this.isLastEquipmentRowValid()) {
      this.utilityService.showWarn('Please complete the current equipment row before adding a new one.');
      if (this.equipments.length > 0) {
        const lastGroup = this.equipments.at(this.equipments.length - 1) as FormGroup;
        Object.keys(lastGroup.controls).forEach((key) => lastGroup.get(key)?.markAsTouched());
      }
      return;
    }
    if (this.equipmentOwnershipType === 'Own' || this.equipmentOwnershipType === 'Dedicated') {
      this.equipments.push(this.fb.group({
        equipmentId: ['', Validators.required],
        equipmentData: [null],
        equipmentCode: ['', Validators.required],
        // For Dedicated, avoid pre-filling quantity before vendor/equipment selection to prevent premature warnings.
        quantity: [this.equipmentOwnershipType === 'Dedicated' ? null : 1, [Validators.required, Validators.min(1)]],
        askingPrice: [null],
        timeFrom: [null, Validators.required],
        timeTo: [null, Validators.required],
        location: ['', Validators.required],
        equipmentDetails: this.fb.array([]),
      }));
    } else {
      this.equipments.push(this.fb.group({
        equipmentId: ['', Validators.required],
        equipmentData: [null],
        equipmentCode: ['', Validators.required],
        quantity: [1, [Validators.required, Validators.min(1)]],
        askingPrice: [null],
        timeFrom: [null, Validators.required],
        timeTo: [null, Validators.required],
        location: ['', Validators.required],
      }));
    }
  }

  removeEquipment(index: number): void {
    if (this.equipments.length > 0) this.equipments.removeAt(index);
  }

  // ─── Vendor Form Array Removals ───────────────────────────────────────────────

  removeVendor(index: number): void {
    const vendor = this.vendors.at(index);
    if (vendor.get('hasResponses')?.value) {
      this.utilityService.showWarn('Cannot remove vendor: Bids have already been received.'); return;
    }
    this.vendors.removeAt(index);
  }

  removeHandlerVendor(index: number): void {
    const vendor = this.handlerVendors.at(index);
    if (vendor.get('hasResponses')?.value) {
      this.utilityService.showWarn('Cannot remove vendor: Bids have already been received.'); return;
    }
    this.handlerVendors.removeAt(index);
  }

  removeEquipmentVendor(index: number): void {
    const vendor = this.equipmentVendors.at(index);
    if (vendor.get('hasResponses')?.value) {
      this.utilityService.showWarn('Cannot remove vendor: Bids have already been received.'); return;
    }
    this.equipmentVendors.removeAt(index);
  }

  // ─── Ownership Lookup Helper ──────────────────────────────────────────────────

  private resetAllocationState(): void {
    this.vehicleOwnershipType = '';
    this.handlerOwnershipType = '';
    this.equipmentOwnershipType = '';
    this.isEditableV = false;
    this.isEditableH = false;
    this.isEditableE = false;
    this.selectedVehicleData = null;
    this.selectedContractedVehicleVendor = null;
    this.selectedContractedHandlerVendor = null;
    this.selectedContractedEquipmentVendor = null;
    this.handlerOptionsMap = {};
    this.equipmentSerialOptions = {};
    this.vehicleOptions = [];
    this.driverOptions = [];
    this.handlerOptions = [];
    this.equipmentOptions = [];
    this.ContractedVendorOptions = [];
    this.locationOptions = [];
    this.ownershipOptions = [];
    this.roleOptions = [];
    this.showHandlerDetailPopup = false;
    this.showEquipmentDetailPopup = false;
    this.handlerDetailRowIndex = -1;
    this.equipmentDetailRowIndex = -1;
    if (this.resourceAllocationForm) {
      while ((this.resourceAllocationForm.get('handlers') as FormArray)?.length > 0)
        (this.resourceAllocationForm.get('handlers') as FormArray).removeAt(0);
      while ((this.resourceAllocationForm.get('equipments') as FormArray)?.length > 0)
        (this.resourceAllocationForm.get('equipments') as FormArray).removeAt(0);
      while ((this.resourceAllocationForm.get('vendors') as FormArray)?.length > 0)
        (this.resourceAllocationForm.get('vendors') as FormArray).removeAt(0);
      while ((this.resourceAllocationForm.get('handlerVendors') as FormArray)?.length > 0)
        (this.resourceAllocationForm.get('handlerVendors') as FormArray).removeAt(0);
      while ((this.resourceAllocationForm.get('equipmentVendors') as FormArray)?.length > 0)
        (this.resourceAllocationForm.get('equipmentVendors') as FormArray).removeAt(0);
      this.resourceAllocationForm.reset();
    }
  }

  private resolveOwnershipOption(apiType: string): { value: any; label: string } | null {
    if (!apiType) return null;
    const normalised = apiType;
    const option = this.ownershipOptions.find((o) => o.label === normalised);
    return option || null;
  }

  private getOwnershipValueByString(apiType: string): any {
    return this.resolveOwnershipOption(apiType)?.value ?? null;
  }

  // ─── Resource Allocation Dialog ───────────────────────────────────────────────

  openAllocateResourceDialog(row: any): void {
    if (!this.canExecuteTripAction(row, 'allocate resources')) {
      return;
    }
    this.resetAllocationState();
    this.selectedTrip = row;
    if (this.selectedTrip?.status?.codeValue === 'Quotation Received' || this.selectedTrip?.status?.codeValue === 'Quotation Confirmed') {
      this.readOnly = true;
    } else {
      this.readOnly = false;
    }
    this.isEditableV = false;
    this.isEditableH = false;
    this.isEditableE = false;
    this.initResourceAllocation(row);
  }

  initResourceAllocation(existingData?: any): void {
    this.resourceAllocationForm = this.fb.group({
      // Vehicle fields
      ownershipType: [''],
      vehicleId: [''],
      vendorId: [''],
      driverId: [''],
      settlementId: [''],
      vehicleAskingPrice: [null],
      lastResponseDate: [null],
      vehicleRemarks: [''],
      vendors: this.fb.array([]),

      // Handler fields
      handlerOwnershipType: [''],
      handlerVendorId: [''],
      handlerLastResponseDate: [null],
      handlerRemarks: [''],
      handlers: this.fb.array([]),
      handlerVendors: this.fb.array([]),

      // Equipment fields
      equipmentOwnershipType: [''],
      equipmentVendorId: [''],
      equipmentLastResponseDate: [null],
      equipmentRemarks: [''],
      equipments: this.fb.array([]),
      equipmentVendors: this.fb.array([]),
    });

    this.openResourceAllocationDialog = true;

    this.loadownershipType('', () => {
      if (existingData) this.patchExistingData(existingData);
    });

    this.buildLocationOptions();
  }

  // ─── Prefill (Edit Mode) ──────────────────────────────────────────────────────

  patchExistingData(data: any): void {
    if (!data) return;

    // ══════════════════════════════════════════════════════════════════════════
    // Vehicle Tab
    // ══════════════════════════════════════════════════════════════════════════
    if (data.ownershipType) {
      this.vehicleOwnershipType = data.ownershipType;
      const rootOption = this.ownershipOptions.find((o) => o.label === data.ownershipType);
      this.resourceAllocationForm.get('ownershipType')?.setValue(rootOption?.value);

      if (this.vehicleOwnershipType === 'Own' && data.tripSheet) {
        data.tripSheet.vehicleId = data?.tripSheet?.vehicleId || data?.tripSheet?.vehicle?.id;
        this.vehicleOptions = [{
          label: data.tripSheet.vehicle?.vehicleNumber || 'N/A',
          value: data?.tripSheet?.vehicleId,
          data: data.tripSheet,
        }];
        this.driverOptions = [{
          label: data.tripSheet.driver?.nameCode || 'N/A',
          value: data.tripSheet.driverId,
        }];
        this.selectedVehicleData = data.tripSheet;
        this.resourceAllocationForm.patchValue({
          vehicleId: data.tripSheet.vehicleId,
          driverId: data.tripSheet.driverId,
          settlementId: data.tripSheet.id,
        });

      } else if (this.vehicleOwnershipType === 'Dedicated') {
        const vehicleObj = data.vehicle;
        const vehicleId = data.vehicleId || vehicleObj?.id;
        const vehicleNumber = vehicleObj?.vehicleNumber || data.vehicleNumber || 'N/A';
        if (vehicleId) {
          this.vehicleOptions = [{
            label: vehicleNumber,
            value: vehicleId,
            data: vehicleObj,
          }];
          this.selectedVehicleData = vehicleObj || { id: vehicleId, vehicleNumber: vehicleNumber };
          this.resourceAllocationForm.patchValue({
            vehicleId: vehicleId,
          });
        }

        const vendorObj = vehicleObj?.vendor || data.vendor;
        const vendorId = data.vendorId || vendorObj?.id;
        const vendorNameCode = vendorObj?.nameCode || vendorObj?.name || 'N/A';
        if (vendorId) {
          this.ContractedVendorOptions = [{
            label: vendorNameCode,
            value: vendorId,
            data: vendorObj,
          }];
          this.resourceAllocationForm.patchValue({
            vendorId: vendorId,
          });
        }

        const driverId = data.driverId || data.driver?.id;
        const driverNameCode = data.driver?.nameCode || data.driverName || 'N/A';
        if (driverId) {
          this.driverOptions = [{
            label: driverNameCode,
            value: driverId,
          }];
          this.resourceAllocationForm.patchValue({
            driverId: driverId,
          });
        }

      } else if (this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted') {
        const vehicleBid = data.bid || data.vehicleSuppliers?.bid;
        if (vehicleBid) {
          this.resourceAllocationForm.patchValue({
            vehicleAskingPrice: this.vehicleOwnershipType === 'Contracted' ? null : (vehicleBid.askingPrice ?? null),
            lastResponseDate: vehicleBid.lastResponseDate ? new Date(vehicleBid.lastResponseDate) : null,
            vehicleRemarks: vehicleBid.remark ?? data.vehicleSuppliers?.remarks ?? data.vehicleSuppliers?.remark ?? '',
          });
          this.fillVendorArray(this.vendors, vehicleBid.bidSuppliers || data.vehicleSuppliers?.suppliers || []);
        } else if (data.vehicleSuppliers) {
          this.resourceAllocationForm.patchValue({
            vehicleAskingPrice: null,
            vehicleRemarks: data.vehicleSuppliers.remarks ?? data.vehicleSuppliers.remark ?? '',
          });
          this.fillVendorArray(this.vendors, data.vehicleSuppliers.suppliers || data.vehicleSuppliers.bidSuppliers || []);
        }
      }
      if (this.vehicleOptions.length === 0 || this.ContractedVendorOptions.length === 0) {
        if (this.vehicleOwnershipType === 'Own') this.loadVehicle();
        if (this.vehicleOwnershipType === 'Dedicated') this.loadAllContractedVendors();
      }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // Handler Tab
    // ══════════════════════════════════════════════════════════════════════════
    if (data.tripHandlers?.length > 0) {
      const handlerHeader = data.tripHandlers[0];
      const handlerOwnership = handlerHeader.ownershipType || data.ownershipType;
      if (handlerOwnership) {
        this.handlerOwnershipType = handlerOwnership;
        const hOption = this.ownershipOptions.find((o) => o.label === handlerOwnership);
        this.resourceAllocationForm.get('handlerOwnershipType')?.setValue(hOption?.value);
      }

      // API response uses `details`, not `tripHandlerDetails`
      const rawHandlerDetails: any[] = handlerHeader.details || [];

      if (rawHandlerDetails.length > 0) {
        this.handlers.clear();

        if (this.handlerOwnershipType === 'Own') {
          // Each item in `details` is already one table row.
          // `handlerInfo[]` inside each detail holds the individual employee entries.
          this.handlerOptionsMap = {};

          rawHandlerDetails.forEach((det: any, rowIndex: number) => {
            const handlerInfoList: any[] = det.handlerInfo || [];

            // Seed roleOptions with data already in the response so the label shows immediately
            if (det.role && !this.roleOptions.find((o: any) => o.value === det.roleId)) {
              this.roleOptions.push({ label: det.role.roleName, value: det.roleId, data: det.role });
            }

            // Seed per-row handler options from handlerInfo so the dropdown shows names
            this.handlerOptionsMap[rowIndex] = handlerInfoList
              .filter((info: any) => info.employeeId)
              .map((info: any) => ({
                label: info.employeeName || '',
                value: info.employeeId,
                data: { employeeCode: info.empCode, phoneNumber: info.employeeContact },
              }));

            const handlerDetailsArray = this.fb.array(
              handlerInfoList.map((info: any) => this.fb.group({
                handlerId: [info.employeeId || '', Validators.required],
                employeeName: [info.employeeName || ''],
                employeeCode: [info.empCode || ''],
                contact: [info.employeeContact || '', [Validators.pattern('^[0-9]{10}$')]],
              }))
            );

            this.handlers.push(this.fb.group({
              handlerCount: [det.handlerCount ?? handlerInfoList.length, [Validators.required, Validators.min(1)]],
              id: [det.id || ''],
              roleId: [det.roleId || '', Validators.required],
              roleData: [det.role || (det.roleId ? { id: det.roleId, roleName: det.role?.roleName || '' } : null)],
              askingPrice: [det.askingPrice ?? null],
              timeFrom: [this.parseDate(det.timeFrom), Validators.required],
              timeTo: [this.parseDate(det.timeTo), Validators.required],
              location: [det.location || '', Validators.required],
              handlerDetails: handlerDetailsArray,
            }));
          });

        } else if (this.handlerOwnershipType === 'Dedicated') {
          // Vendor ID lives on header, vendor obj, or root trip data
          const handlerVendorId = handlerHeader.vendorId || handlerHeader.vendor?.id || data.vendorId || data.vendor?.id;
          const handlerVendorObj = handlerHeader.vendor || (handlerHeader.bid?.bidSuppliers?.find((s: any) => s.vendorId === handlerVendorId)?.vendor) || data.vendor;
          if (handlerVendorId) {
            this.selectedContractedHandlerVendor = handlerVendorId;
            this.selectedHandlerVendorOption = handlerVendorObj || {
              id: handlerVendorId,
              nameCode: handlerHeader.vendor?.nameCode || handlerHeader.vendor?.name || data.vendor?.nameCode || data.vendor?.name || 'N/A'
            };
            this.resourceAllocationForm.get('handlerVendorId')?.setValue(handlerVendorId);

            if (handlerVendorObj && !this.ContractedVendorOptions.find((o: any) => o.value === handlerVendorId)) {
              this.ContractedVendorOptions.push({
                label: handlerVendorObj.nameCode || handlerVendorObj.name || 'N/A',
                value: handlerVendorId,
                data: handlerVendorObj,
              });
            }
          }

          const setupDedicatedHandlers = (vendorTeams: any[]) => {
            this.handlers.clear();
            this.handlerOptionsMap = {};

            rawHandlerDetails.forEach((det: any, rowIndex: number) => {
              const roleId = det.roleId;
              const handlerInfoList: any[] = det.handlerInfo || [];

              // Seed roleOptions
              if (det.role && !this.roleOptions.find((o: any) => o.value === roleId)) {
                this.roleOptions.push({ label: det.role.roleName, value: roleId, data: det.role });
              }

              // Per-row options: vendor teams filtered by this row's roleId
              const rowOptions = vendorTeams
                .filter((t: any) => t.roleId === roleId)
                .map((t: any) => ({
                  data: t,
                  label: `${t.firstName || ''} ${t.lastName || ''} (${t.teamMember || t.employeeCode || ''})`.trim(),
                  value: t.id,
                }));
              this.handlerOptionsMap[rowIndex] = rowOptions;

              // handlerInfo entries use `vendorEmployeeId` as the team member reference
              const handlerDetailsArray = this.fb.array(
                handlerInfoList.map((info: any) => {
                  const tm = rowOptions.find((o: any) =>
                    (info.vendorEmployeeId && o.value === info.vendorEmployeeId) ||
                    (info.empCode && (o.data?.employeeCode === info.empCode || o.data?.teamMember === info.empCode))
                  );
                  return this.fb.group({
                    handlerId: [info.vendorEmployeeId || info.employeeId || tm?.value || '', Validators.required],
                    employeeName: [info.employeeName || (tm ? `${tm.data.firstName || ''} ${tm.data.lastName || ''}`.trim() : '')],
                    employeeCode: [info.empCode || tm?.data?.employeeCode || tm?.data?.teamMember || ''],
                    contact: [info.employeeContact || tm?.data?.phoneNumber || tm?.data?.mobile || '', [Validators.pattern('^[0-9]{10}$')]],
                  });
                })
              );

              this.handlers.push(this.fb.group({
                handlerCount: [det.handlerCount ?? handlerInfoList.length, [Validators.required, Validators.min(1)]],
                id: [det.id || ''],
                roleId: [roleId || '', Validators.required],
                roleData: [det.role || (roleId ? { id: roleId, roleName: det.role?.roleName || '' } : null)],
                askingPrice: [det.askingPrice ?? null],
                timeFrom: [this.parseDate(det.timeFrom), Validators.required],
                timeTo: [this.parseDate(det.timeTo), Validators.required],
                location: [det.location || '', Validators.required],
                handlerDetails: handlerDetailsArray,
              }));
            });

            this.cdr.detectChanges();
          };

          const existingVendorTeams = handlerVendorObj?.vendorTeams;
          if (handlerVendorId && (!existingVendorTeams || existingVendorTeams.length === 0)) {
            const endpoint = environment.baseUrls.api + VENDOR_ENDPOINTS.GET_ALL;
            const payload = {
              filters: { id: { equals: handlerVendorId } },
              include: {
                vendorTeams: {
                  select: {
                    firstName: true,
                    lastName: true,
                    id: true,
                    roleId: true,
                    mobile: true,
                    teamMember: true,
                    employeeCode: true,
                    phoneNumber: true,
                  }
                },
                vendorEquipments: { select: { serials: true, equipment: { select: { nameCode: true, id: true } } } },
              }
            };
            this.commonFunctionService.postApi(endpoint, payload).subscribe(
              (res: any) => {
                const vendorData = res?.data?.data?.[0];
                if (vendorData) {
                  this.selectedHandlerVendorOption = vendorData;
                  setupDedicatedHandlers(vendorData.vendorTeams || []);
                } else {
                  setupDedicatedHandlers([]);
                }
              },
              () => setupDedicatedHandlers([])
            );
          } else {
            setupDedicatedHandlers(existingVendorTeams || []);
          }

        } else {
          // Market or Contracted — each detail is one row, no handlerInfo nesting
          rawHandlerDetails.forEach((det: any) => {
            this.handlers.push(this.fb.group({
              handlerCount: [det.handlerCount ?? null, [Validators.required, Validators.min(1)]],
              id: [det.id || ''],
              roleId: [det.roleId || '', Validators.required],
              roleData: [det.role || (det.roleId ? { id: det.roleId, roleName: det.role?.roleName || '' } : null)],
              askingPrice: [this.handlerOwnershipType === 'Contracted' ? null : (det.askingPrice ?? null)],
              timeFrom: [this.parseDate(det.timeFrom), Validators.required],
              timeTo: [this.parseDate(det.timeTo), Validators.required],
              location: [det.location || '', Validators.required],
            }));
          });
        }
      }

      // Market or Contracted bid / suppliers prefill
      if (this.handlerOwnershipType === 'Market' || this.handlerOwnershipType === 'Contracted') {
        const bid = handlerHeader.bid;
        this.resourceAllocationForm.patchValue({
          handlerRemarks: bid?.remark ?? handlerHeader.remarks ?? handlerHeader.remark ?? '',
          handlerLastResponseDate: bid?.lastResponseDate ? new Date(bid.lastResponseDate) : (handlerHeader.lastResponseDate ? new Date(handlerHeader.lastResponseDate) : null),
        });
        const suppliersList = bid?.bidSuppliers || handlerHeader.suppliers || handlerHeader.bidSuppliers || handlerHeader.handlerSuppliers || [];
        if (suppliersList.length > 0) {
          this.fillVendorArray(this.handlerVendors, suppliersList);
        }
      }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // Equipment Tab
    // ══════════════════════════════════════════════════════════════════════════
    if (data.tripEquipments?.length > 0) {
      const equipHeader = data.tripEquipments[0];
      const equipOwnership = equipHeader.ownershipType || data.ownershipType;
      if (equipOwnership) {
        this.equipmentOwnershipType = equipOwnership;
        const eOption = this.ownershipOptions.find((o) => o.label === equipOwnership);
        this.resourceAllocationForm.get('equipmentOwnershipType')?.setValue(eOption?.value);
      }

      // API response uses `details`, not `tripEquipmentDetails`
      const rawEquipDetails: any[] = equipHeader.details || [];

      if (rawEquipDetails.length > 0) {
        this.equipments.clear();

        if (this.equipmentOwnershipType === 'Own') {
          rawEquipDetails.forEach((det: any, eqIndex: number) => {
            const equipInfoList: any[] = det.equipmentInfo || [];

            // Seed equipment dropdown options so the selected name renders immediately
            if (det.equipment && !this.equipmentOptions.find((o) => o.value === det.equipmentId)) {
              this.equipmentOptions.push({
                label: det.equipment.nameCode || '',
                value: det.equipmentId,
                data: det.equipment,
              });
            }

            // Pre-seed serial options from existing equipmentInfo
            if (equipInfoList.length > 0) {
              this.equipmentSerialOptions[eqIndex] = equipInfoList
                .filter((info: any) => info.equipmentSrNo)
                .map((info: any) => ({
                  label: info.equipmentSrNo,
                  value: info.equipmentSrNo,
                  data: { serialNumber: info.equipmentSrNo, itemId: det.equipmentId },
                }));
            }
            // Also reload full serial list from API
            if (det.equipmentId) this.loadEquipmentSerials(det.equipmentId, eqIndex);

            const equipDetailsArray = this.fb.array(
              equipInfoList.map((info: any) => this.fb.group({
                serialId: [info.equipmentSrNo || ''],
                equipmentSrNo: [info.equipmentSrNo || '', Validators.required],
                operatorName: [info.operatorName || ''],
                operatorContact: [info.operatorContact?.toString() || '', [Validators.pattern('^[0-9]{10}$')]],
              }))
            );

            this.equipments.push(this.fb.group({
              equipmentId: [det.equipmentId || '', Validators.required],
              equipmentData: [det.equipment || (det.equipmentId ? { id: det.equipmentId, nameCode: det.equipment?.nameCode || '' } : null)],
              id: [det.id || ''],
              equipmentCode: [det.equipment?.itemId || ''],
              quantity: [det.quantity ?? 1, [Validators.required, Validators.min(1)]],
              askingPrice: [det.askingPrice ?? null],
              timeFrom: [this.parseDate(det.timeFrom), Validators.required],
              timeTo: [this.parseDate(det.timeTo), Validators.required],
              location: [det.location || '', Validators.required],
              equipmentDetails: equipDetailsArray,
            }));
          });

        } else if (this.equipmentOwnershipType === 'Dedicated') {
          // Vendor ID lives on header, vendor obj, or root trip data
          const equipVendorId = equipHeader.vendorId || equipHeader.vendor?.id || data.vendorId || data.vendor?.id;
          const equipVendorObj = equipHeader.vendor || (equipHeader.bid?.bidSuppliers?.find((s: any) => s.vendorId === equipVendorId)?.vendor) || data.vendor;
          if (equipVendorId) {
            this.selectedContractedEquipmentVendor = equipVendorId;
            this.selectedEquipmentVendorOption = equipVendorObj || {
              id: equipVendorId,
              nameCode: equipHeader.vendor?.nameCode || equipHeader.vendor?.name || data.vendor?.nameCode || data.vendor?.name || 'N/A'
            };
            this.resourceAllocationForm.get('equipmentVendorId')?.setValue(equipVendorId);

            if (equipVendorObj && !this.ContractedVendorOptions.find((o: any) => o.value === equipVendorId)) {
              this.ContractedVendorOptions.push({
                label: equipVendorObj.nameCode || equipVendorObj.name || 'N/A',
                value: equipVendorId,
                data: equipVendorObj,
              });
            }
          }

          rawEquipDetails.forEach((det: any, eqIndex: number) => {
            const equipInfoList: any[] = det.equipmentInfo || [];

            // Seed equipment dropdown options so the selected name renders immediately
            if (det.equipment && !this.equipmentOptions.find((o: any) => o.value === det.equipmentId)) {
              this.equipmentOptions.push({
                label: det.equipment.nameCode || '',
                value: det.equipmentId,
                data: det.equipment,
              });
            }

            // Pre-seed serial options from existing equipmentInfo (shown immediately)
            if (equipInfoList.length > 0) {
              this.equipmentSerialOptions[eqIndex] = equipInfoList
                .filter((info: any) => info.equipmentSrNo)
                .map((info: any) => ({
                  label: info.equipmentSrNo,
                  value: info.equipmentSrNo,
                  data: { serialNumber: info.equipmentSrNo, itemId: det.equipmentId },
                }));
            }

            const equipDetailsArray = this.fb.array(
              equipInfoList.map((info: any) => this.fb.group({
                serialId: [info.equipmentSrNo || ''],
                equipmentSrNo: [info.equipmentSrNo || '', Validators.required],
                operatorName: [info.operatorName || ''],
                operatorContact: [info.operatorContact?.toString() || '', [Validators.pattern('^[0-9]{10}$')]],
              }))
            );

            this.equipments.push(this.fb.group({
              equipmentId: [det.equipmentId || '', Validators.required],
              equipmentData: [det.equipment || (det.equipmentId ? { id: det.equipmentId, nameCode: det.equipment?.nameCode || '' } : null)],
              id: [det.id || ''],
              equipmentCode: [det.equipment?.itemId || ''],
              quantity: [det.quantity ?? 1, [Validators.required, Validators.min(1)]],
              askingPrice: [det.askingPrice ?? null],
              timeFrom: [this.parseDate(det.timeFrom), Validators.required],
              timeTo: [this.parseDate(det.timeTo), Validators.required],
              location: [det.location || '', Validators.required],
              equipmentDetails: equipDetailsArray,
            }));
          });

          // Populate vendor equipment — serials are embedded in response, no extra API needed
          if (equipVendorId) {
            this.populateDedicatedVendorEquipments(equipVendorObj, () => {
              rawEquipDetails.forEach((det: any, eqIndex: number) => {
                const opt = this.equipmentOptions.find((o: any) => o.value === det.equipmentId);
                if (opt?.data?.serials?.length) {
                  this.equipmentSerialOptions = {
                    ...this.equipmentSerialOptions,
                    [eqIndex]: opt.data.serials.map((s: any) => ({
                      label: s.serialNumber,
                      value: s.serialNumber,
                      data: { serialNumber: s.serialNumber, itemId: det.equipmentId },
                    })),
                  };
                }
              });
              this.cdr.detectChanges();
            });
          } else {
            this.cdr.detectChanges();
          }
        } else {
          // Market or Contracted — no equipmentInfo nesting, no serial details
          rawEquipDetails.forEach((det: any) => {
            // Seed equipment options
            if (det.equipment && !this.equipmentOptions.find((o) => o.value === det.equipmentId)) {
              this.equipmentOptions.push({
                label: det.equipment.nameCode || '',
                value: det.equipmentId,
                data: det.equipment,
              });
            }
            this.equipments.push(this.fb.group({
              equipmentId: [det.equipmentId || '', Validators.required],
              equipmentData: [det.equipment || (det.equipmentId ? { id: det.equipmentId, nameCode: det.equipment?.nameCode || '' } : null)],
              id: [det.id || ''],
              equipmentCode: [det.equipment?.itemId || ''],
              quantity: [det.quantity ?? 1, [Validators.required, Validators.min(1)]],
              askingPrice: [this.equipmentOwnershipType === 'Contracted' ? null : (det.askingPrice ?? null)],
              timeFrom: [this.parseDate(det.timeFrom), Validators.required],
              timeTo: [this.parseDate(det.timeTo), Validators.required],
              location: [det.location || '', Validators.required],
            }));
          });
        }
      }

      // Market or Contracted bid / suppliers prefill
      if (this.equipmentOwnershipType === 'Market' || this.equipmentOwnershipType === 'Contracted') {
        const bid = equipHeader.bid;
        this.resourceAllocationForm.patchValue({
          equipmentRemarks: bid?.remark ?? equipHeader.remarks ?? equipHeader.remark ?? '',
          equipmentLastResponseDate: bid?.lastResponseDate ? new Date(bid.lastResponseDate) : (equipHeader.lastResponseDate ? new Date(equipHeader.lastResponseDate) : null),
        });
        const suppliersList = bid?.bidSuppliers || equipHeader.suppliers || equipHeader.bidSuppliers || equipHeader.equipmentSuppliers || [];
        if (suppliersList.length > 0) {
          this.fillVendorArray(this.equipmentVendors, suppliersList);
        }
      }
    }
  }

  getSelectedRoleData(index: number): any {
    const row = this.handlers?.at(index);
    if (!row) return null;
    return row.get('roleData')?.value || null;
  }

  getSelectedEquipmentData(index: number): any {
    const row = this.equipments?.at(index);
    if (!row) return null;
    return row.get('equipmentData')?.value || null;
  }

  syncBlankDatesFromExisting(): void {
    const formVal = this.resourceAllocationForm?.value;
    if (!formVal) return;

    const isVehicleVisible = this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted';
    const isHandlerVisible = this.handlerOwnershipType === 'Market' || this.handlerOwnershipType === 'Contracted';
    const isEquipmentVisible = this.equipmentOwnershipType === 'Market' || this.equipmentOwnershipType === 'Contracted';

    const existingDate = (isVehicleVisible && formVal.lastResponseDate)
      || (isHandlerVisible && formVal.handlerLastResponseDate)
      || (isEquipmentVisible && formVal.equipmentLastResponseDate);

    if (!existingDate) return;

    if (isVehicleVisible && !this.resourceAllocationForm.get('lastResponseDate')?.value) {
      this.resourceAllocationForm.get('lastResponseDate')?.setValue(existingDate);
    }
    if (isHandlerVisible && !this.resourceAllocationForm.get('handlerLastResponseDate')?.value) {
      this.resourceAllocationForm.get('handlerLastResponseDate')?.setValue(existingDate);
    }
    if (isEquipmentVisible && !this.resourceAllocationForm.get('equipmentLastResponseDate')?.value) {
      this.resourceAllocationForm.get('equipmentLastResponseDate')?.setValue(existingDate);
    }
  }

  private deduplicateDetails<T extends { createdAt?: string }>(details: T[], keyFn: (item: T) => string): T[] {
    if (!details?.length) return [];
    const sorted = [...details].sort((a, b) => {
      const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tB - tA;
    });
    const seen = new Set<string>();
    const unique: T[] = [];
    for (const item of sorted) {
      const key = keyFn(item);
      if (!seen.has(key)) { seen.add(key); unique.push(item); }
    }
    return unique.reverse();
  }

  private fillVendorArray(formArray: FormArray, suppliers: any[]): void {
    formArray.clear();
    suppliers.forEach((s) => {
      formArray.push(this.fb.group({
        vendorId: [s.vendorId],
        vendorName: [s.vendorName || s.vendor?.nameCode || 'N/A'],
        contactPersonName: [s.bidSupplierName || 'N/A'],
        contactPersonPhone: [s.bidSupplierPhone || 'N/A'],
        contactPersonEmail: [s.bidSupplierEmail || 'N/A'],
        hasResponses: [!!(s.bidSupplierResponses && s.bidSupplierResponses.length > 0)],
      }));
    });
  }

  private loadAllVendorsInto(targetArray: FormArray): void {
    const endpoint = environment.baseUrls.api + VENDOR_ENDPOINTS.GET_ALL;
    const selectedBranchId = localStorage.getItem('selectBranchId');
    const payload: any = {
      page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc',
      include: { status: { select: { codeValue: true } }, associatedBranches: { select: { branchId: true } } },
      filters: {
        associatedBranches: { some: { branchId: { equals: selectedBranchId } } },
        vendorTypes: { some: { type: { codeValue: { in: ['Market Vehicle', 'Transporter', 'Contracted', 'Dedicated'] } } } },
        status: { codeValue: 'Approved' },
      },
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe(
      (response: any) => {
        const apiVendorsList = response?.data?.data || [];
        const existingVendorIds = new Set(targetArray.controls.map((c) => c.get('vendorId')?.value));
        apiVendorsList.forEach((vendor: any) => {
          const vendorName = vendor.nameCode || vendor.name || '';
          if (existingVendorIds.has(vendor.id)) {
            // Patch vendorName for rows pre-filled by fillVendorArray (no name in bidSuppliers response)
            const existingCtrl = targetArray.controls.find(
              (c) => c.get('vendorId')?.value === vendor.id
            );
            if (existingCtrl && !existingCtrl.get('vendorName')?.value) {
              existingCtrl.patchValue({ vendorName });
            }
          } else {
            targetArray.push(this.fb.group({
              vendorId: [vendor.id],
              vendorName: [vendorName],
              contactPersonName: [vendor.contactPerson || 'N/A'],
              contactPersonPhone: [vendor.mobile || 'N/A'],
              contactPersonEmail: [vendor.email || 'N/A'],
              askingPrice: [null],
              remarks: [''],
              hasResponses: [false],
            }));
          }
        });
      },
      () => { this.utilityService.showError('Error loading additional vendors.'); },
    );
  }

  closeAllocateResourceDialog(): void {
    this.resetAllocationState();
    this.openResourceAllocationDialog = false;
    this.selectedTrip = null;
    this.readOnly = false;
  }

  // ─── Form Array Getters ───────────────────────────────────────────────────────

  get handlers(): FormArray { return this.resourceAllocationForm.get('handlers') as FormArray; }
  get equipments(): FormArray { return this.resourceAllocationForm.get('equipments') as FormArray; }
  get vendors(): FormArray { return this.resourceAllocationForm.get('vendors') as FormArray; }
  get handlerVendors(): FormArray { return this.resourceAllocationForm.get('handlerVendors') as FormArray; }
  get equipmentVendors(): FormArray { return this.resourceAllocationForm.get('equipmentVendors') as FormArray; }

  // ─── Handler Detail helpers ───────────────────────────────────────────────────

  get currentHandlerDetailMax(): number {
    if (this.handlerDetailRowIndex < 0 || this.handlerDetailRowIndex >= this.handlers.length) return 0;
    return this.handlers.at(this.handlerDetailRowIndex)?.get('handlerCount')?.value || 0;
  }

  getHandlerGroupAt(rowIndex: number): FormGroup {
    return this.handlers.at(rowIndex) as FormGroup;
  }

  getHandlerDetails(rowIndex: number): FormArray {
    return this.getHandlerGroupAt(rowIndex).get('handlerDetails') as FormArray;
  }

  getHandlerDetailGroupAt(rowIndex: number, detailIndex: number): FormGroup {
    return this.getHandlerDetails(rowIndex).at(detailIndex) as FormGroup;
  }

  onEquipmentContactInput(event: Event, group: any): void {
    const input = event.target as HTMLInputElement;
    const numeric = input.value.replace(/\D/g, '').slice(0, 10);
    input.value = numeric;
    if (group && group.get('operatorContact')) {
      group.get('operatorContact').setValue(numeric, { emitEvent: false });
    }
  }

  // ─── Ownership Type Changes ───────────────────────────────────────────────────

  private getExistingLastResponseDate(): any {
    return this.resourceAllocationForm?.get('lastResponseDate')?.value ||
      this.resourceAllocationForm?.get('handlerLastResponseDate')?.value ||
      this.resourceAllocationForm?.get('equipmentLastResponseDate')?.value ||
      null;
  }

  onOwnershipTypeChange(event: any): void {
    const selectedOption = this.ownershipOptions.find((o) => o.value === event?.value);
    this.vehicleOwnershipType = selectedOption?.label || '';
    this.vehicleOptions = [];
    this.driverOptions = [];
    this.ContractedVendorOptions = [];
    this.selectedContractedVehicleVendor = null;
    const existingDate = this.getExistingLastResponseDate();
    this.resourceAllocationForm.patchValue({
      vendorId: null,
      vehicleId: null,
      driverId: null,
      settlementId: null,
      vehicleAskingPrice: null,
      lastResponseDate: (this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted') ? existingDate : null,
      vehicleRemarks: ''
    });
    while (this.vendors.length > 0) this.vendors.removeAt(0);
    if (this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted') {
      this.loadAllVendorsInto(this.vendors);
      if (existingDate) this.onLastResponseDateChange('vehicle', existingDate);
    }
  }

  onHandlerOwnershipTypeChange(event: any): void {
    const selectedOption = this.ownershipOptions.find((o) => o.value === event?.value);
    this.handlerOwnershipType = selectedOption?.label || '';
    this.handlerOptions = [];
    this.handlerOptionsMap = {};
    this.selectedContractedHandlerVendor = null;
    const existingDate = this.getExistingLastResponseDate();
    this.resourceAllocationForm.patchValue({
      handlerVendorId: null,
      handlerRemarks: '',
      handlerLastResponseDate: (this.handlerOwnershipType === 'Market' || this.handlerOwnershipType === 'Contracted') ? existingDate : null
    });
    while (this.handlers.length > 0) this.handlers.removeAt(0);
    while (this.handlerVendors.length > 0) this.handlerVendors.removeAt(0);
    if (this.handlerOwnershipType === 'Market' || this.handlerOwnershipType === 'Contracted') {
      this.loadAllVendorsInto(this.handlerVendors);
      if (existingDate) this.onLastResponseDateChange('handler', existingDate);
    }
    if (this.handlers.length === 0) {
      this.addHandler();
    }
  }

  onEquipmentOwnershipTypeChange(event: any): void {
    const selectedOption = this.ownershipOptions.find((o) => o.value === event?.value);
    this.equipmentOwnershipType = selectedOption?.label || '';
    this.equipmentOptions = [];
    this.equipmentSerialOptions = {};
    this.selectedContractedEquipmentVendor = null;
    this.selectedEquipmentVendorOption = null;
    const existingDate = this.getExistingLastResponseDate();
    this.resourceAllocationForm.patchValue({
      equipmentVendorId: null,
      equipmentRemarks: '',
      equipmentLastResponseDate: (this.equipmentOwnershipType === 'Market' || this.equipmentOwnershipType === 'Contracted') ? existingDate : null
    });
    while (this.equipments.length > 0) this.equipments.removeAt(0);
    while (this.equipmentVendors.length > 0) this.equipmentVendors.removeAt(0);
    if (this.equipmentOwnershipType === 'Market' || this.equipmentOwnershipType === 'Contracted') {
      this.loadAllVendorsInto(this.equipmentVendors);
      if (existingDate) this.onLastResponseDateChange('equipment', existingDate);
    } else if (this.equipmentOwnershipType === 'Dedicated') {
      this.equipmentOptions = [];
    }
    if (this.equipments.length === 0) {
      this.addEquipment();
    }
  }

  // ─── Vehicle / Driver Loading ─────────────────────────────────────────────────

  onVehicleFilter(event: any): void { this.loadVehicle(event?.filter ?? ''); }

  private loadDedicatedVehicles(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + VEHICLE_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1, limit: 100, sortBy: 'vehicleNumber', sortOrder: 'asc',
      filters: {
        ownershipType: 'Dedicated',
        vehicleStatus: { codeValue: "Available" },
      },
      select: {
        vendor: { select: { id: true, nameCode: true, name: true } },
        ownershipType: true,
        vehicleNumber: true,
        id: true,
        drivers: { select: { id: true, nameCode: true } },
        vehicleStatus: { select: { codeValue: true } }
      },
    };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) {
      payload.filters = {
        ...payload.filters,
        vehicleNumber: { contains: searchTerm },
      };
    }
    this.commonFunctionService.postApi(endpoint, payload).subscribe(
      (response: any) => {
        this.vehicleOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.vehicleNumber || item.nameCode || 'N/A',
          value: item.id,
          data: item,
        }));
      },
      () => { this.vehicleOptions = []; }
    );
  }

  private loadVehicle(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + TRIPSHEET_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1, limit: 25, sortBy: 'vehicle.vehicleNumber', sortOrder: 'asc',
      filters: { vehicle: { ownershipType: 'Own' }, status: { codeValue: 'Created' } },
      include: {
        vehicle: { select: { vehicleNumber: true, vendorId: true, vendor: { select: { nameCode: true, name: true } } } },
        driver: { select: { nameCode: true } },
        vendor: { select: { nameCode: true, name: true } },
        status: { select: { codeValue: true } },
        branch: { select: { nameCode: true } },
      },
    };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) {
      payload.filters = {
        ...payload.filters,
        vehicle: {
          ...payload.filters.vehicle,
          vehicleNumber: { contains: searchTerm },
        },
      };
    }
    this.commonFunctionService.searchDropdown(endpoint, payload).subscribe(
      (response: any) => {
        this.vehicleOptions = (response?.data?.data || []).map((item: any) => ({
          label: item?.vehicle?.vehicleNumber, value: item.vehicleId, data: item,
        }));
      },
      () => { this.vehicleOptions = []; },
    );
  }

  selectedVehicleData: any = null;

  onVehicleOptionSelect(event: any): void {
    if (!event) {
      this.selectedVehicleData = null;
      this.resourceAllocationForm.get('driverId')?.reset();
      this.resourceAllocationForm.get('vendorId')?.reset();
      this.driverOptions = [];
      this.ContractedVendorOptions = [];
      return;
    }

    const selectedVehicleData = event?.data || event;
    this.selectedVehicleData = selectedVehicleData;
    if (!selectedVehicleData || typeof selectedVehicleData !== 'object') return;

    this.resourceAllocationForm.get('driverId')?.reset();
    this.resourceAllocationForm.get('vendorId')?.reset();

    if (this.vehicleOwnershipType === 'Own') {
      const driverObj = selectedVehicleData?.drivers?.length && selectedVehicleData?.drivers[0] || selectedVehicleData?.driver || {};
      const driverId = selectedVehicleData?.driverId || driverObj?.id || '';
      const driverNameCode = selectedVehicleData?.driver?.nameCode || driverObj?.nameCode || '';
      if (driverId) {
        this.driverOptions = [{ label: driverNameCode, value: driverId }];
        this.resourceAllocationForm.controls['driverId']?.setValue(driverId);
      }
      const settlementId = selectedVehicleData?.id || '';
      if (settlementId) {
        this.resourceAllocationForm.controls['settlementId']?.setValue(settlementId);
      }
    } else if (this.vehicleOwnershipType === 'Dedicated') {
      // Driver auto-prefill for Dedicated:
      const driverObj = selectedVehicleData?.driver || (selectedVehicleData?.drivers?.length && selectedVehicleData?.drivers[0]) || {};
      const driverId = selectedVehicleData?.driverId || driverObj?.id || '';
      const driverNameCode = driverObj?.nameCode || selectedVehicleData?.driverName || '';
      if (driverId) {
        this.driverOptions = [{ label: driverNameCode, value: driverId }];
        this.resourceAllocationForm.controls['driverId']?.setValue(driverId);
      }
      // Vendor auto-prefill for Dedicated:
      const vendorObj = selectedVehicleData?.vendor;
      const vendorId = selectedVehicleData?.vendorId || vendorObj?.id || '';
      const vendorNameCode = vendorObj?.nameCode || vendorObj?.name || '';
      if (vendorId) {
        this.ContractedVendorOptions = [{ label: vendorNameCode, value: vendorId, data: vendorObj }];
        this.resourceAllocationForm.controls['vendorId']?.setValue(vendorId);
      }
    }
  }

  onVehicleChange(event: any): void {
    if (!event || !event.value) {
      this.resourceAllocationForm.get('driverId')?.reset();
      this.resourceAllocationForm.get('vendorId')?.reset();
      this.driverOptions = [];
      this.ContractedVendorOptions = [];
      return;
    }
    this.resourceAllocationForm.get('driverId')?.reset();
    this.resourceAllocationForm.get('vendorId')?.reset();
    const selectedVehicleData = this.vehicleOptions.find((o) => o.value === event?.value)?.data;
    if (!selectedVehicleData) return;

    if (this.vehicleOwnershipType === 'Own') {
      const driverObj = selectedVehicleData?.drivers?.length && selectedVehicleData?.drivers[0] || selectedVehicleData?.driver || {};
      const driverId = selectedVehicleData?.driverId || driverObj?.id || '';
      const driverNameCode = selectedVehicleData?.driver?.nameCode || driverObj?.nameCode || '';
      if (driverId) {
        this.driverOptions = [{ label: driverNameCode, value: driverId }];
        this.resourceAllocationForm.controls['driverId']?.setValue(driverId);
      }
      this.resourceAllocationForm.controls['settlementId']?.setValue(selectedVehicleData?.id);
    } else if (this.vehicleOwnershipType === 'Dedicated') {
      // Driver auto-prefill for Dedicated:
      const driverObj = selectedVehicleData?.driver || (selectedVehicleData?.drivers?.length && selectedVehicleData?.drivers[0]) || {};
      const driverId = selectedVehicleData?.driverId || driverObj?.id || '';
      const driverNameCode = driverObj?.nameCode || selectedVehicleData?.driverName || '';
      if (driverId) {
        this.driverOptions = [{ label: driverNameCode, value: driverId }];
        this.resourceAllocationForm.controls['driverId']?.setValue(driverId);
      }
      // Vendor auto-prefill for Dedicated:
      const vendorObj = selectedVehicleData?.vendor;
      const vendorId = selectedVehicleData?.vendorId || vendorObj?.id || '';
      const vendorNameCode = vendorObj?.nameCode || vendorObj?.name || '';
      if (vendorId) {
        this.ContractedVendorOptions = [{ label: vendorNameCode, value: vendorId, data: vendorObj }];
        this.resourceAllocationForm.controls['vendorId']?.setValue(vendorId);
      }
    }
  }

  onDriverFilter(event: any): void { this.loadDriver(event?.filter ?? ''); }

  private loadDriver(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + DRIVER_MASTER_ENDPOINTS.GET_ALL;
    const payload: any = { page: 1, limit: 25, sortBy: 'nameCode', sortOrder: 'asc' };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) payload.filters = { ...payload.filters, nameCode: { contains: searchTerm } };
    this.commonFunctionService.searchDropdown(endpoint, payload).subscribe(
      (response: any) => {
        this.driverOptions = (response?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id, data: item }));
      },
      () => { this.driverOptions = []; },
    );
  }

  onOwnershipTypeFilter(event: any): void { this.loadownershipType(event?.filter ?? ''); }

  private loadownershipType(searchTerm: string = '', callback?: () => void): void {
    const endpoint = environment.baseUrls.api + QUICK_CODE_ENDPOINTS.GET_ALL;
    const payload: any = { page: 1, limit: 25, sortBy: 'codeValue', sortOrder: 'asc', filters: { codeType: 'OwnershipType' } };
    if (searchTerm && searchTerm.length < 2) { if (callback) callback(); return; }
    if (searchTerm) payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    this.commonFunctionService.searchDropdown(endpoint, payload).subscribe(
      (response: any) => {
        this.ownershipOptions = (response?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id, data: item }));
        if (callback) callback();
      },
      () => { this.ownershipOptions = []; if (callback) callback(); },
    );
  }

  // ─── Validation ───────────────────────────────────────────────────────────────

  getFormErrors(form: FormGroup): { [key: string]: any } {
    const errors: { [key: string]: any } = {};
    Object.keys(form.controls).forEach((field) => {
      const control = form.get(field);
      if (control instanceof FormGroup) {
        const nestedErrors = this.getFormErrors(control);
        if (Object.keys(nestedErrors).length > 0) errors[field] = nestedErrors;
      } else if (control && control.invalid && (control.dirty || control.touched)) {
        errors[field] = control.errors;
      }
    });
    return errors;
  }

  private toISOString(dateValue: any): string {
    if (!dateValue) return '';
    if (dateValue instanceof Date) return dateValue.toISOString();
    return new Date(dateValue).toISOString();
  }

  private markAllRowsTouched(): void {
    [
      'ownershipType', 'vehicleId', 'vendorId', 'driverId', 'lastResponseDate',
      'handlerOwnershipType', 'handlerVendorId',
      'equipmentOwnershipType', 'equipmentVendorId',
    ].forEach(field => this.resourceAllocationForm.get(field)?.markAsTouched());

    this.handlers.controls.forEach((c) =>
      Object.keys((c as FormGroup).controls).forEach((k) => c.get(k)?.markAsTouched())
    );
    this.equipments.controls.forEach((c) =>
      Object.keys((c as FormGroup).controls).forEach((k) => c.get(k)?.markAsTouched())
    );
    // Also mark handler/equipment ownership type fields
    this.resourceAllocationForm.get('handlerOwnershipType')?.markAsTouched();
    this.resourceAllocationForm.get('equipmentOwnershipType')?.markAsTouched();
  }

  private validateHandlerMandatoryFields(): string | null {
    for (let i = 0; i < this.handlers.length; i++) {
      const group = this.handlers.at(i) as FormGroup;
      if (this.handlerOwnershipType === 'Own') {
        if (!group.get('handlerCount')?.value || group.get('handlerCount')?.value < 1)
          return `Handler row ${i + 1}: Handler Count is required and must be at least 1.`;
        if (!group.get('roleId')?.value)
          return `Handler row ${i + 1}: Role is required.`;
        if (!group.get('timeFrom')?.value)
          return `Handler row ${i + 1}: Time From is required.`;
        if (!group.get('timeTo')?.value)
          return `Handler row ${i + 1}: Time To is required.`;
        if (!group.get('location')?.value)
          return `Handler row ${i + 1}: Location is required.`;
        const details = group.get('handlerDetails') as FormArray;
        if (!details || details.length === 0)
          return `Handler row ${i + 1}: At least one handler detail is required. Click the details button to add handlers.`;
        for (let j = 0; j < details.length; j++) {
          if (!details.at(j).get('handlerId')?.value)
            return `Handler row ${i + 1}, Detail ${j + 1}: Handler Name is required.`;
        }
        if (this.hasDuplicateHandlerDetail(i))
          return `Handler row ${i + 1}: Duplicate handlers are not allowed. Each handler must be unique within a row.`;
      } else {
        if (!group.get('handlerCount')?.value || group.get('handlerCount')?.value < 1)
          return `Handler row ${i + 1}: Handler Count is required and must be at least 1.`;
        if (!group.get('roleId')?.value)
          return `Handler row ${i + 1}: Role is required.`;
        if (this.handlerOwnershipType === 'Market') {
          const hAskingPrice = group.get('askingPrice')?.value;
          if (hAskingPrice === null || hAskingPrice === '' || hAskingPrice === undefined)
            return `Handler row ${i + 1}: Asking Price is required.`;
        }
        if (!group.get('timeFrom')?.value)
          return `Handler row ${i + 1}: Time From is required.`;
        if (!group.get('timeTo')?.value)
          return `Handler row ${i + 1}: Time To is required.`;
        if (!group.get('location')?.value)
          return `Handler row ${i + 1}: Location is required.`;
      }
    }
    return null;
  }

  private validateEquipmentMandatoryFields(): string | null {
    for (let i = 0; i < this.equipments.length; i++) {
      const group = this.equipments.at(i) as FormGroup;
      if (!group.get('equipmentId')?.value)
        return `Equipment row ${i + 1}: Equipment Name is required.`;
      if (!group.get('quantity')?.value || group.get('quantity')?.value < 1)
        return `Equipment row ${i + 1}: Quantity is required and must be at least 1.`;
      if (this.equipmentOwnershipType === 'Market') {
        const eAskingPrice = group.get('askingPrice')?.value;
        if (eAskingPrice === null || eAskingPrice === '' || eAskingPrice === undefined)
          return `Equipment row ${i + 1}: Asking Price is required.`;
      }
      if (!group.get('timeFrom')?.value)
        return `Equipment row ${i + 1}: Time From is required.`;
      if (!group.get('timeTo')?.value)
        return `Equipment row ${i + 1}: Time To is required.`;
      if (!group.get('location')?.value)
        return `Equipment row ${i + 1}: Location is required.`;
      if (this.equipmentOwnershipType === 'Own') {
        const details = group.get('equipmentDetails') as FormArray;
        if (!details || details.length === 0)
          return `Equipment row ${i + 1}: At least one equipment detail is required. Click the details button to add entries.`;
        for (let j = 0; j < details.length; j++) {
          if (!details.at(j).get('equipmentSrNo')?.value)
            return `Equipment row ${i + 1}, Detail ${j + 1}: Serial Number is required.`;
        }
        if (this.hasEquipmentDetailDuplicateSerial(i))
          return `Equipment row ${i + 1}: Duplicate serial numbers are not allowed. Each serial must be unique within a row.`;
      }
    }
    return null;
  }

  validateResourceAllocation(): boolean {
    this.markAllRowsTouched();

    // ── Vehicle tab: Ownership Type is always mandatory ───────────────────────
    if (!this.vehicleOwnershipType) {
      this.resourceAllocationForm.get('ownershipType')?.markAsTouched();
      this.utilityService.showWarn('Vehicle/Driver tab: Ownership Type is required. Please select an ownership type in the first tab.');
      return false;
    }

    // ── Vehicle Tab Validation ────────────────────────────────────────────────
    if (this.vehicleOwnershipType === 'Own') {
      if (!this.resourceAllocationForm.get('vehicleId')?.value) {
        this.resourceAllocationForm.get('vehicleId')?.markAsTouched();
        this.utilityService.showWarn('Vehicle tab: Vehicle is required.');
        return false;
      }
      if (!this.resourceAllocationForm.get('driverId')?.value) {
        this.resourceAllocationForm.get('driverId')?.markAsTouched();
        this.utilityService.showWarn('Vehicle tab: Driver is required. Please select a vehicle with an assigned driver.');
        return false;
      }
      if (!this.resourceAllocationForm.get('settlementId')?.value) {
        this.utilityService.showWarn('Vehicle tab: Please select a valid vehicle to auto-assign the settlement.');
        return false;
      }
    }

    if (this.vehicleOwnershipType === 'Dedicated') {
      if (!this.resourceAllocationForm.get('vendorId')?.value) {
        this.resourceAllocationForm.get('vendorId')?.markAsTouched();
        this.utilityService.showWarn('Vehicle tab: Vendor is required for Dedicated ownership.');
        return false;
      }
      if (!this.resourceAllocationForm.get('vehicleId')?.value) {
        this.resourceAllocationForm.get('vehicleId')?.markAsTouched();
        this.utilityService.showWarn('Vehicle tab: Vehicle is required.');
        return false;
      }
    }

    if (this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted') {
      if (!this.resourceAllocationForm.get('lastResponseDate')?.value) {
        this.resourceAllocationForm.get('lastResponseDate')?.markAsTouched();
        this.utilityService.showWarn('Vehicle tab: Last Response Date & Time is required.');
        return false;
      }
      if (this.vehicleOwnershipType === 'Market') {
        if (this.resourceAllocationForm.get('vehicleAskingPrice')?.value === null
          || this.resourceAllocationForm.get('vehicleAskingPrice')?.value === ''
          || this.resourceAllocationForm.get('vehicleAskingPrice')?.value === undefined) {
          this.resourceAllocationForm.get('vehicleAskingPrice')?.markAsTouched();
          this.utilityService.showWarn('Vehicle tab: Asking Price is required.');
          return false;
        }
      }
      if (this.vendors.length === 0) {
        this.utilityService.showWarn('Vehicle tab: At least one vendor is required.');
        return false;
      }
    }

    // ── Handler Tab Validation ────────────────────────────────────────────────
    if (this.handlerOwnershipType) {
      if (this.handlerOwnershipType === 'Dedicated' && !this.resourceAllocationForm.get('handlerVendorId')?.value) {
        this.resourceAllocationForm.get('handlerVendorId')?.markAsTouched();
        this.utilityService.showWarn('Handler tab: Vendor is required for Dedicated ownership.');
        return false;
      }
      if (this.handlerOwnershipType === 'Market' || this.handlerOwnershipType === 'Contracted') {
        if (!this.resourceAllocationForm.get('handlerLastResponseDate')?.value) {
          this.resourceAllocationForm.get('handlerLastResponseDate')?.markAsTouched();
          this.utilityService.showWarn('Handler tab: Last Response Date & Time is required.');
          return false;
        }
        if (this.handlerVendors.length === 0) {
          this.utilityService.showWarn('Handler tab: At least one supplier vendor is required.');
          return false;
        }
      }
      if (this.handlers.length === 0) {
        this.utilityService.showWarn('Handler tab: Please add at least one handler row.');
        return false;
      }
    }

    // ── Equipment Tab Validation ──────────────────────────────────────────────
    if (this.equipmentOwnershipType) {
      if (this.equipmentOwnershipType === 'Dedicated' && !this.resourceAllocationForm.get('equipmentVendorId')?.value) {
        this.resourceAllocationForm.get('equipmentVendorId')?.markAsTouched();
        this.utilityService.showWarn('Equipment tab: Vendor is required for Dedicated ownership.');
        return false;
      }
      if (this.equipmentOwnershipType === 'Market' || this.equipmentOwnershipType === 'Contracted') {
        if (!this.resourceAllocationForm.get('equipmentLastResponseDate')?.value) {
          this.resourceAllocationForm.get('equipmentLastResponseDate')?.markAsTouched();
          this.utilityService.showWarn('Equipment tab: Last Response Date & Time is required.');
          return false;
        }
        if (this.equipmentVendors.length === 0) {
          this.utilityService.showWarn('Equipment tab: At least one supplier vendor is required.');
          return false;
        }
      }
      if (this.equipments.length === 0) {
        this.utilityService.showWarn('Equipment tab: Please add at least one equipment row.');
        return false;
      }
    }

    // ── Row-level Mandatory Fields ────────────────────────────────────────────
    const handlerErr = this.validateHandlerMandatoryFields();
    if (handlerErr) { this.utilityService.showWarn(handlerErr); return false; }

    const equipErr = this.validateEquipmentMandatoryFields();
    if (equipErr) { this.utilityService.showWarn(equipErr); return false; }

    // ── Duplicate Row Checks ──────────────────────────────────────────────────
    if (this.handlerOwnershipType && this.hasDuplicateHandlers()) {
      this.utilityService.showWarn('Duplicate handler rows are not allowed (same Role, Time From, Time To, and Location).');
      return false;
    }

    if (this.equipmentOwnershipType && this.hasDuplicateEquipment()) {
      this.utilityService.showWarn('Duplicate equipment rows are not allowed (same Equipment, Time From, Time To, and Location).');
      return false;
    }

    // ── Time Range Validation ─────────────────────────────────────────────────
    if (!this.validateAllRowTimes()) return false;

    return true;
  }

  // ─── Payload Builders ─────────────────────────────────────────────────────────

  private buildHandlersPayload(): any {
    const formValue = this.resourceAllocationForm.value;

    if (this.handlerOwnershipType === 'Own' || this.handlerOwnershipType === 'Dedicated') {
      const vendorId = formValue.handlerVendorId || this.selectedContractedHandlerVendor;
      let obj: any = {
        ownershipType: this.handlerOwnershipType,
        details: (formValue.handlers || []).map((h: any) => ({
          handlerCount: h.handlerCount,
          roleId: h.roleId,
          askingPrice: h.askingPrice || 0,
          location: h.location,
          timeFrom: this.toISOString(h.timeFrom),
          timeTo: this.toISOString(h.timeTo),
          handlerInfo: (h.handlerDetails || []).map((d: any) => ({
            employeeName: d.employeeName || '',
            employeeContact: d.contact || '',
            empCode: d.employeeCode || '',
            ...(this.handlerOwnershipType === 'Dedicated'
              ? { vendorEmployeeId: d.handlerId }
              : { employeeId: d.handlerId }
            ),
          })),
        })),
      };
      if (this.handlerOwnershipType === 'Dedicated' && vendorId) {
        obj.vendorId = vendorId;
      }
      return obj;
    } else if (this.handlerOwnershipType === 'Market' || this.handlerOwnershipType === 'Contracted') {
      return {
        ownershipType: this.handlerOwnershipType,
        remarks: formValue.handlerRemarks || '',
        details: (formValue.handlers || []).map((h: any) => ({
          handlerCount: h.handlerCount,
          roleId: h.roleId,
          ...(this.handlerOwnershipType === 'Market' ? { askingPrice: h.askingPrice || 0 } : {}),
          location: h.location,
          timeFrom: this.toISOString(h.timeFrom),
          timeTo: this.toISOString(h.timeTo),
        })),
        suppliers: (formValue.handlerVendors || []).map((v: any) => ({
          vendorId: v.vendorId,
          bidSupplierName: v.contactPersonName,
          bidSupplierEmail: v.contactPersonEmail,
          bidSupplierPhone: v.contactPersonPhone,
        })),
      };
    }
    return null;
  }

  private buildEquipmentsPayload(): any {
    const formValue = this.resourceAllocationForm.value;

    if (this.equipmentOwnershipType === 'Own' || this.equipmentOwnershipType === 'Dedicated') {
      const vendorId = formValue.equipmentVendorId || this.selectedContractedEquipmentVendor;
      let obj: any = {
        ownershipType: this.equipmentOwnershipType,
        details: (formValue.equipments || []).map((e: any) => ({
          equipmentId: e.equipmentId,
          equipmentCode: e.equipmentCode,
          quantity: e.quantity,
          askingPrice: e.askingPrice || 0,
          location: e.location,
          timeFrom: this.toISOString(e.timeFrom),
          timeTo: this.toISOString(e.timeTo),
          equipmentInfo: (e.equipmentDetails || []).map((d: any) => ({
            operatorName: d.operatorName || '',
            operatorContact: d.operatorContact || '',
            equipmentSrNo: d.equipmentSrNo || d.serialId || '',
          })),
        })),
      };
      if (this.equipmentOwnershipType === 'Dedicated' && vendorId) {
        obj.vendorId = vendorId;
      }
      return obj;
    } else if (this.equipmentOwnershipType === 'Market' || this.equipmentOwnershipType === 'Contracted') {
      return {
        ownershipType: this.equipmentOwnershipType,
        remarks: formValue.equipmentRemarks || '',
        details: (formValue.equipments || []).map((e: any) => ({
          equipmentId: e.equipmentId,
          equipmentCode: e.equipmentCode,
          quantity: e.quantity,
          ...(this.equipmentOwnershipType === 'Market' ? { askingPrice: e.askingPrice || 0 } : {}),
          location: e.location,
          timeFrom: this.toISOString(e.timeFrom),
          timeTo: this.toISOString(e.timeTo),
        })),
        suppliers: (formValue.equipmentVendors || []).map((v: any) => ({
          vendorId: v.vendorId,
          bidSupplierName: v.contactPersonName,
          bidSupplierEmail: v.contactPersonEmail,
          bidSupplierPhone: v.contactPersonPhone,
        })),
      };
    }
    return null;
  }

  onLastResponseDateChange(sourceTab: 'vehicle' | 'handler' | 'equipment', event: any): void {
    const selectedDate = event;
    if (!selectedDate) return;

    const isVehicleVisible = this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted';
    const isHandlerVisible = this.handlerOwnershipType === 'Market' || this.handlerOwnershipType === 'Contracted';
    const isEquipmentVisible = this.equipmentOwnershipType === 'Market' || this.equipmentOwnershipType === 'Contracted';

    if (isVehicleVisible) {
      this.resourceAllocationForm.get('lastResponseDate')?.setValue(selectedDate, { emitEvent: false });
    }
    if (isHandlerVisible) {
      this.resourceAllocationForm.get('handlerLastResponseDate')?.setValue(selectedDate, { emitEvent: false });
    }
    if (isEquipmentVisible) {
      this.resourceAllocationForm.get('equipmentLastResponseDate')?.setValue(selectedDate, { emitEvent: false });
    }
    this.cdr.detectChanges();
  }

  onLasteResponseDateChange(event: any): void {
    this.onLastResponseDateChange('vehicle', event);
  }

  prepareAllocationPayload(): any {
    const formValue = this.resourceAllocationForm.value;
    const vehicleDate = formValue.lastResponseDate;
    const handlerDate = formValue.handlerLastResponseDate;
    const equipmentDate = formValue.equipmentLastResponseDate;
    const topLastResponseDate = vehicleDate || handlerDate || equipmentDate;

    const payload: any = {
      tripId: this.selectedTrip?.id,
      lastResponseDate: this.toISOString(topLastResponseDate),
      handlers: this.buildHandlersPayload() || {},
      equipments: this.buildEquipmentsPayload() || {},
    };
    if (this.vehicleOwnershipType === 'Own') payload.tripSheetId = formValue.settlementId;
    if (this.vehicleOwnershipType === 'Dedicated') {
      payload.vehicleSuppliers = {
        driverId: formValue.driverId,
        vendorId: formValue.vendorId,
        vehicleId: formValue.vehicleId,
        ownershipType: this.vehicleOwnershipType,
      };
    }
    if (this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted') {
      payload.vehicleSuppliers = {
        ownershipType: this.vehicleOwnershipType,
        ...(this.vehicleOwnershipType === 'Market' ? { askingPrice: formValue.vehicleAskingPrice || 0 } : {}),
        remarks: formValue.vehicleRemarks || '',
        suppliers: formValue.vendors.map((v: any) => ({
          vendorId: v.vendorId,
          bidSupplierName: v.contactPersonName,
          bidSupplierEmail: v.contactPersonEmail,
          bidSupplierPhone: v.contactPersonPhone,
        })),
      };
    }
    return payload;
  }

  prepareBiddingPayload(): any {
    const formValue = this.resourceAllocationForm.value;
    const payload: any = {
      tripId: this.selectedTrip?.id,
      lastResponseDate: this.toISOString(formValue.lastResponseDate),
      handlers: this.buildHandlersPayload(),
      equipments: this.buildEquipmentsPayload(),
    };
    if (this.vehicleOwnershipType === 'Market' || this.vehicleOwnershipType === 'Contracted') {
      payload.vehicleSuppliers = {
        ownershipType: this.vehicleOwnershipType,
        ...(this.vehicleOwnershipType === 'Market' ? { askingPrice: formValue.vehicleAskingPrice || 0 } : {}),
        remarks: formValue.vehicleRemarks || '',
        suppliers: formValue.vendors.map((v: any) => ({
          vendorId: v.vendorId,
          bidSupplierName: v.contactPersonName,
          bidSupplierEmail: v.contactPersonEmail,
          bidSupplierPhone: v.contactPersonPhone,
        })),
      };
    }
    return payload;
  }

  cleanPayload<T>(input: T): T {
    if (Array.isArray(input)) {
      const cleanedArray = input
        .map(item => this.cleanPayload(item))
        .filter(item =>
          item !== undefined &&
          item !== null &&
          !(Array.isArray(item) && item.length === 0) &&
          !(typeof item === 'object' && !Array.isArray(item) && Object.keys(item).length === 0)
        );
      return cleanedArray as unknown as T;
    }

    if (typeof input === 'object' && input !== null) {
      const cleanedObject: any = {};

      Object.keys(input).forEach((key) => {
        const value = this.cleanPayload((input as any)[key]);

        const isEmptyObject =
          typeof value === 'object' &&
          !Array.isArray(value) &&
          value !== null &&
          Object.keys(value).length === 0;

        const isEmptyArray = Array.isArray(value) && value.length === 0;

        if (
          value !== undefined &&
          value !== null &&
          value !== '' &&
          !isEmptyObject &&
          !isEmptyArray
        ) {
          cleanedObject[key] = value;
        }
      });

      return cleanedObject;
    }

    return input;
  }

  // ─── Submit ───────────────────────────────────────────────────────────────────

  submitResourceAllocation(): void {
    if (!this.validateResourceAllocation()) return;
    const payload = this.cleanPayload(this.prepareAllocationPayload());
    if (!payload.tripId) { this.utilityService.showWarn('Please fill all mandatory fields.'); return; }
    this.tripService.allocateResources(payload).subscribe({
      next: () => {
        this.utilityService.showSuccess('Resources allocated successfully!');
        this.closeAllocateResourceDialog();
        this.getData(this.lastPayload);
      },
      error: (error: any) => {
        this.utilityService.showError(error?.error?.message || 'Error allocating resources. Please try again.');
      },
    });
  }


  onSelectionChange(event: any): void {
    this.selectedRow = this.normalizeSelectedRow(event);
    if (this.selectedRow?.status?.codeValue && !this.isSelectedRowCancelled) {
      this.enableReleaseButton = true;
    } else {
      this.enableReleaseButton = false;
    }
    this.cdr.detectChanges();
  }

  release(row: any) {
    if (!this.canExecuteTripAction(row, 'release')) {
      return;
    }
    const id = row?.id;

    if (!id) {
      this.utilityService.showWarn('Please select row to Release.');
      return;
    }

    this.confirmationService.confirm({
      message: `Are you sure you want to Release?`,
      header: 'Release Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.tripService.release(id).subscribe({
          next: (res: any) => {
            this.getData(this.lastPayload);
            this.utilityService.showSuccess(res.message || 'Released successfully!');
          },
          error: (err) => {
            this.utilityService.showError(err?.error?.message || 'Error releasing. Please try again');
          }
        });
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BID RESPONSE DIALOG METHODS
  // ═══════════════════════════════════════════════════════════════════════════

  openViewBidResponseDialog(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.canExecuteTripAction(selected, 'view response')) {
      return;
    }
    this.selectedTrip = selected;
    this.readOnly = false;
    // if (this.selectedTrip?.status?.codeValue === 'Quotation Confirmed' || this.selectedTrip?.status?.codeValue === 'Quotation Received') {
    //   this.readOnly = false;
    // } else {
    //   this.readOnly = true;
    // }

    if (this.readOnly) {
      this.utilityService.showInfo('Quotation not received.');
      return;
    }

    this.selectedVehicleVendor = null;
    this.selectedHandlerVendors = {};
    this.selectedEquipmentVendors = {};
    this.bidSummaryData = null;
    this.bidSummaryError = null;

    this.showBidResponseDialog = true;
    this.loadBidSummary(selected?.id);
  }

  closeBidResponseDialog(): void {
    this.showBidResponseDialog = false;
    this.bidSummaryData = null;
    this.bidSummaryError = null;
    this.bidSummaryLoading = false;
    this.selectedVehicleVendor = null;
    this.selectedHandlerVendors = {};
    this.selectedEquipmentVendors = {};
  }

  loadBidSummary(tripId: string): void {
    if (!tripId) { this.bidSummaryError = 'Trip ID not found.'; return; }
    this.bidSummaryLoading = true;
    this.bidSummaryError = null;

    const endpoint = `${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS.GET_BID_SUMMARY}/${tripId}`;
    this.commonFunctionService.putApi(endpoint, {}).subscribe({
      next: (res: any) => {
        this.bidSummaryLoading = false;
        this.bidSummaryData = res?.data || null;
        if (!this.bidSummaryData) {
          this.bidSummaryError = 'No bid data returned.';
        } else {
          // ── Pre-populate confirmed selections from API ──────────────────────

          // Vehicle: match selectedVendorId → bidSupplierId
          // ── Pre-populate confirmed selections from API ──────────────────────

          // Vehicle: use selectedBidSupplierId directly
          if (this.bidSummaryData.vehicle?.selectedBidSupplierId) {
            this.selectedVehicleVendor = this.bidSummaryData.vehicle.selectedBidSupplierId;
          }

          // Handler details: per-row selectedBidSupplierId
          (this.bidSummaryData.handler?.details || []).forEach((detail: any) => {
            if (detail.selectedBidSupplierId) {
              this.selectedHandlerVendors = {
                ...this.selectedHandlerVendors,
                [detail.detailId]: detail.selectedBidSupplierId,
              };
            }
          });

          // Equipment details: per-row selectedBidSupplierId
          (this.bidSummaryData.equipment?.details || []).forEach((detail: any) => {
            if (detail.selectedBidSupplierId) {
              this.selectedEquipmentVendors = {
                ...this.selectedEquipmentVendors,
                [detail.detailId]: detail.selectedBidSupplierId,
              };
            }
          });
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.bidSummaryLoading = false;
        this.bidSummaryError = err?.error?.message || 'Failed to load bid summary.';
        this.cdr.detectChanges();
      },
    });
  }

  // ─── Bid Confirmation Lock Helpers ────────────────────────────────────────────

  isVehicleConfirmed(): boolean {
    return !!this.bidSummaryData?.vehicle?.selectedBidSupplierId;
  }

  isHandlerConfirmed(): boolean {
    return (this.bidSummaryData?.handler?.details || []).some((d: any) => !!d.selectedBidSupplierId);
  }

  isEquipmentConfirmed(): boolean {
    return (this.bidSummaryData?.equipment?.details || []).some((d: any) => !!d.selectedBidSupplierId);
  }

  // ─── Bid Deadline Helpers ─────────────────────────────────────────────────────

  /**
   * Returns true when the current time is at or past the given deadline.
   * If no deadline is set, we do NOT restrict (returns true = open).
   */
  isBidDeadlinePassed(lastResponseDate: any): boolean {
    if (!lastResponseDate) return true;
    return new Date() >= new Date(lastResponseDate);
  }

  /** Vehicle tab: deadline passed AND not already vendor-confirmed */
  isVehicleBidSelectable(): boolean {
    return this.isBidDeadlinePassed(this.bidSummaryData?.vehicle?.lastResponseDate)
      && !this.isVehicleConfirmed();
  }

  /** Handler tab: deadline passed (per-row confirmed lock is handled separately) */
  isHandlerBidSelectable(): boolean {
    return this.isBidDeadlinePassed(this.bidSummaryData?.handler?.lastResponseDate);
  }

  /** Equipment tab: deadline passed (per-row confirmed lock is handled separately) */
  isEquipmentBidSelectable(): boolean {
    return this.isBidDeadlinePassed(this.bidSummaryData?.equipment?.lastResponseDate);
  }

  /**
   * True only when there is at least one selection AND every selected
   * section's deadline has already passed.
   */
  canConfirmBidSelection(): boolean {
    if (!this.hasAnyBidSelection()) return false;

    if (this.selectedVehicleVendor
      && !this.isBidDeadlinePassed(this.bidSummaryData?.vehicle?.lastResponseDate)) {
      return false;
    }
    if (this.getSelectedCount(this.selectedHandlerVendors) > 0
      && !this.isHandlerBidSelectable()) {
      return false;
    }
    if (this.getSelectedCount(this.selectedEquipmentVendors) > 0
      && !this.isEquipmentBidSelectable()) {
      return false;
    }
    return true;
  }

  // ─── Bid Selection Helpers ────────────────────────────────────────────────────

  selectVendorForDetail(type: string, detailId: string, bidSupplierId: string): void {
    // Guard: only allow selection after deadline has passed
    if (type === 'handler' && !this.isHandlerBidSelectable()) return;
    if (type === 'equipment' && !this.isEquipmentBidSelectable()) return;

    if (type === 'handler') {
      this.selectedHandlerVendors = { ...this.selectedHandlerVendors, [detailId]: bidSupplierId };
    } else if (type === 'equipment') {
      this.selectedEquipmentVendors = { ...this.selectedEquipmentVendors, [detailId]: bidSupplierId };
    }
  }

  isVendorSelectedForDetail(selectionMap: { [detailId: string]: string }, detailId: string, bidSupplierId: string): boolean {
    return selectionMap?.[detailId] === bidSupplierId;
  }

  hasDetailSelection(selectionMap: { [detailId: string]: string }, detailId: string): boolean {
    return !!selectionMap?.[detailId];
  }

  getSelectedCount(selectionMap: { [detailId: string]: string }): number {
    return Object.keys(selectionMap || {}).length;
  }

  hasAnyBidSelection(): boolean {
    return !!this.selectedVehicleVendor
      || this.getSelectedCount(this.selectedHandlerVendors) > 0
      || this.getSelectedCount(this.selectedEquipmentVendors) > 0;
  }

  getRespondingVendors(details: any[]): any[] {
    const vendorMap = new Map<string, any>();
    (details || []).forEach((detail) => {
      (detail.suppliers || []).forEach((v: any) => {
        if (v.response !== null && v.interested && !vendorMap.has(v.vendorId)) {
          vendorMap.set(v.vendorId, v);
        }
      });
    });
    return Array.from(vendorMap.values());
  }

  getDeclinedVendorsForDetails(details: any[]): any[] {
    const invitedVendors = new Map<string, any>();
    const activeVendorIds = new Set<string>();
    (details || []).forEach((detail) => {
      (detail.suppliers || []).forEach((v: any) => {
        if (!invitedVendors.has(v.vendorId)) {
          invitedVendors.set(v.vendorId, v);
        }
        if (v.response !== null && v.interested !== false) {
          activeVendorIds.add(v.vendorId);
        }
      });
    });
    return Array.from(invitedVendors.values()).filter((v) => !activeVendorIds.has(v.vendorId));
  }

  getVendorForDetail(detail: any, vendorId: string): any {
    return (detail.suppliers || []).find((v: any) => v.vendorId === vendorId) || null;
  }

  getRespondedCount(vendors: any[]): number {
    return (vendors || []).filter((v) => v.response !== null && v.interested).length;
  }

  getDeclinedCount(vendors: any[]): number {
    return (vendors || []).filter((v) => !v.interested || v.response === null).length;
  }

  getRankClass(ranking: string): string {
    if (!ranking) return 'brd-rank--default';
    if (ranking === 'L1') return 'brd-rank--gold';
    if (ranking === 'L2') return 'brd-rank--silver';
    return 'brd-rank--bronze';
  }

  confirmBidSelection(): void {
    if (!this.canConfirmBidSelection()) {
      this.utilityService.showWarn(
        !this.hasAnyBidSelection()
          ? 'Please select at least one vendor before confirming.'
          : 'Cannot confirm — response deadline has not yet passed for the selected section(s).'
      );
      return;
    }

    const payload: any = { tripId: this.selectedTrip?.id };

    if (this.selectedVehicleVendor) {
      payload.vehicle = { bidSupplierId: this.selectedVehicleVendor };
    }

    if (this.getSelectedCount(this.selectedHandlerVendors) > 0) {
      payload.handler = this.groupBySupplier(this.selectedHandlerVendors);
    }

    if (this.getSelectedCount(this.selectedEquipmentVendors) > 0) {
      payload.equipment = this.groupBySupplier(this.selectedEquipmentVendors);
    }

    const confirmEndpoint = `${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS.SELECT_SUPPLIER}/${payload?.tripId}`;
    this.commonFunctionService.putApi(confirmEndpoint, payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || 'Bid selection confirmed successfully!');
        this.closeBidResponseDialog();
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || 'Failed to confirm bid selection.');
      },
    });
  }

  private groupBySupplier(vendors: Record<string, string>): { bidSupplierId: string; detailIds: string[] }[] {
    const grouped = Object.entries(vendors).reduce((acc, [detailId, bidSupplierId]) => {
      if (!acc[bidSupplierId]) acc[bidSupplierId] = [];
      acc[bidSupplierId].push(detailId);
      return acc;
    }, {} as Record<string, string[]>);

    return Object.entries(grouped).map(([bidSupplierId, detailIds]) => ({
      bidSupplierId,
      detailIds,
    }));
  }
}



