import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  inject,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { CardModule } from 'primeng/card';
import { PanelModule } from 'primeng/panel';
import { DividerModule } from 'primeng/divider';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { SelectModule } from 'primeng/select';

import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { FileUploadComponent } from '@/shared/components/file-upload/file-upload.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { ChatComponent, ChatMessage, ChatMessageType, ChatSendEvent, ChatUser } from '@/shared/components/chat';
import { TranslationService } from '@/core/i18n/translation.service';
import { FleetMaintenanceService } from '../../fleet-maintenance.service';
import { UtilityService } from '@/layout/service/utility.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { environment } from 'src/environment/environment';

import {
  CITY_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS,
  ITEM_ENDPOINTS,
  ITEM_GROUP_ENDPOINTS,
  ITEM_SUB_GROUP_ENDPOINTS,
  ITEM_WORK_SUB_GROUP,
  LOCATION_ENDPOINTS,
  LONGITUDE_LATITUDE_ENDPOINTS,
  PROCESS_LEVEL_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
  STORE_ENDPOINTS,
  TRIPSHEET_ENDPOINTS,
  USER_ENDPOINTS,
  VEHICLE_ENDPOINTS,
  VENDOR_ENDPOINTS,
} from '@/apiEndPoint';


/** Detail payload — strictly mirrors masterConfig['orm'] */
const DETAIL_PAYLOAD = {
  include: {
    nearestCity: { select: { id: true, nameCode: true, name: true } },
    attachments: true,
    trip: {
      include: {
        status: {
          select: {
            codeValue: true
          }
        }
      }
    },
    parts: {
      select: {
        sourceType: true,
        unitRate: true,
        taxableAmount: true,
        gstPercentage: true,
        gstAmount: true,
        totalAmount: true,
        qty: true,
        lineNo: true,
        oldPartsReturnRequired: true,
        locationId: true,
        storeId: true,
        stockStatusId: true,
        inventoryStatusId: true,
        location: {
          select: {
            id: true,
            nameCode: true,
            locationName: true
          }
        },
        store: {
          select: {
            id: true,
            storeName: true
          }
        },
        stockStatus: {
          select: {
            nameCode: true
          }
        },
        inventoryStatus: {
          select: {
            nameCode: true
          }
        },
        "availableQty": true,
        "issueQty": true,
        itemSubGroup: { select: { nameCode: true, id: true } },
        itemGroup: { select: { nameCode: true, id: true } },
        item: { select: { nameCode: true, id: true } },
      },
    },
    ormNature: { select: { codeValue: true } },
    ormType: { select: { codeValue: true } },
    status: { select: { codeValue: true } },
    vehicle: {
      select: {
        vehicleNumber: true,
        fleetTraffic: {
          select: {
            fleetTrafficName: true,
            fleetSupervisor: true,
            email: true,
          },
        },
      },
    },
    driver: { select: { id: true, name: true, code: true, nameCode: true, mobile: true } },
    workGroup: {
      select: {
        id: true,
        itemWorkSubGroup: { select: { id: true, codeValue: true, codeType: true } },
      },
    },
    workItem: {
      select: { id: true, nameCode: true, itemName: true, itemCode: true }
    },
    maintenanceSupervisor: {
      select: { id: true, nameCode: true, name: true }
    }
  },
};

@Component({
  selector: 'app-orm-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    DatePickerModule,
    CheckboxModule,
    CardModule,
    PanelModule,
    DividerModule,
    TableModule,
    TooltipModule,
    AutoCompleteModule,
    SelectModule,
    LazyDropdownComponent,
    FileUploadComponent,
    SortableFilterTableComponent,
    ChatComponent,
  ],
  templateUrl: './orm-form.component.html',
  styleUrl: './orm-form.component.scss',
})
export class OrmFormComponent implements OnInit, OnChanges {
  @Input() ormId: string | null = null;
  @Input() viewOnly = false;
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private fleetService = inject(FleetMaintenanceService);
  private utilityService = inject(UtilityService);
  private apiClient = inject(ApiClientService);
  ORM_TRIPSHEET_REQUIRED: boolean = false;
  isConfigLoading: boolean = true;
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  // ─── Mode flags ───────────────────────────────────────────────────────────
  isViewMode = false;
  isEditMode = false;
  isCreateMode = true;
  isLoading = false;
  isSubmitting = false;

  recordId: string | null = null;
  isDetailLoaded = false;
  returnUrl = '/fleet-maintenance/orm';

  // ─── Form ─────────────────────────────────────────────────────────────────
  form!: FormGroup;

  // ─── Existing files for edit/view ─────────────────────────────────────────
  existingFiles: any[] = [];

  // ─── Uploaded new files ───────────────────────────────────────────────────
  uploadedFiles: any[] = [];

  // ─── Supervisor role (loaded once from processLevel) ──────────────────────
  supervisorRoleName = '';
  itemGroupName = '';

  // ─── Prefilled selected-option data for lazy-dropdowns ────────────────────
  tripSheetSelectedData: any = null;
  vehicleSelectedData: any = null;
  supervisorSelectedData: any = null;
  ormTypeSelectedData: any = null;
  workGroupSelectedData: any = null;
  workItemSelectedData: any = null;
  nearestCitySelectedData: any = null;
  ormNatureSelectedData: any = null;

  readonly ENDPOINTS = {
    tripSheet: TRIPSHEET_ENDPOINTS.GET_ALL,
    vehicle: VEHICLE_ENDPOINTS.GET_ALL,
    supervisor: USER_ENDPOINTS.GET_ALL,
    ormType: QUICK_CODE_ENDPOINTS.GET_ALL,
    workGroup: ITEM_WORK_SUB_GROUP.GET_ALL,
    workItem: ITEM_ENDPOINTS.GET_ALL,
    nearestCity: CITY_ENDPOINTS.GET_ALL,
    ormNature: QUICK_CODE_ENDPOINTS.GET_ALL,
    itemGroup: ITEM_GROUP_ENDPOINTS.GET_ALL,
    itemSubGroup: ITEM_SUB_GROUP_ENDPOINTS.GET_ALL,
    item: ITEM_ENDPOINTS.GET_ALL,
    vendor: VENDOR_ENDPOINTS.GET_ALL,
    location: LOCATION_ENDPOINTS.GET_ALL,
    store: STORE_ENDPOINTS.GET_ALL,
    stockStatus: STOCK_STATUS_ENDPOINTS.GET_ALL,
    inventoryStatus: INVENTORY_STATUS_ENDPOINTS.GET_ALL,
  };

  paidToVendorSelectedData: any = null;

  // ─── Chat Subsystem ───────────────────────────────────────────────────────
  chatMessages: ChatMessage[] = [];
  isChatOpen = false;
  chatUnreadCount = 0;
  isChatTyping = false;
  isChatLoading = false;
  hasLoadedChatHistory = false;
  chatCurrentUser: ChatUser = {
    id: 'current_user',
    name: 'You',
    role: 'Operator'
  };
  chatRecipient: ChatUser = {
    id: 'fleet_support',
    name: 'ORM Fleet Support',
    role: 'Fleet Operations',
    status: 'online'
  };

  readonly yesNoOptions = [
    { label: this.t('common.yes', 'Yes'), value: true },
    { label: this.t('common.no', 'No'), value: false },
  ];

  readonly vendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, name: true },
  };

  // ─── Payload builders ─────────────────────────────────────────────────────
  readonly activeBranchId = localStorage.getItem('selectBranchId') || '';

  readonly tripSheetPayload = {
    sortBy: 'vehicle.vehicleNumber',
    sortOrder: 'asc',
    filters: { toDate: null },
    include: {
      vehicle: {
        select: {
          currentGPSStatus: { select: { address: true } },
          id: true,
          vehicleNumber: true,
          vehicleTypeId: true,
          fleetTraffic: {
            select: {
              fleetSupervisor: { select: { nameCode: true } },
              fleetTrafficName: true,
            },
          },
          gpsLastLocation: true,
          gpsLastLocationTime: true,
        },
      },
      driver: { select: { nameCode: true, id: true, mobile: true } },
      status: { select: { codeValue: true } },
      trips: {
        select: {
          id: true, endDate: true, startDate: true, tripNumber: true,

          "status": {
            "select": {
              "codeValue": true
            }
          }
        }
      },
    },
  };

  readonly vehiclePayload = {
    page: 1,
    limit: 25,
    sortBy: 'vehicleNumber',
    sortOrder: 'asc',
    select: {
      vehicleNumber: true,
      id: true,
      currentDriverId: true,
      currentDriverName: true,
      currentDriverCode: true,
      currentDriverMobile: true,
      fleetTraffic: {
        select: {
          fleetTrafficName: true,
        },
      },
      fleetSupervisor: true,
      gpsLastLocation: true,
    },
  };

  readonly ormTypePayload = {
    filters: { codeType: 'ORMType' },
    sortBy: 'codeValue',
    sortOrder: 'asc',
  };

  readonly ormNaturePayload = {
    filters: { codeType: 'ORMNature' },
    sortBy: 'codeValue',
    sortOrder: 'asc',
  };

  workGroupPayload: any = {};

  readonly nearestCityPayload = {
    sortBy: 'name',
    sortOrder: 'asc',

    include: {
      clientWiseCity: {
        include: {
          hub: {
            select: {
              nameCode: true
            }
          }
        }
      }
    }
  };

  readonly itemGroupPayload = { sortBy: 'nameCode', sortOrder: 'asc' };

  readonly locationPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, locationName: true },
  };

  partStorePayload: any = {
    sortBy: 'storeName',
    sortOrder: 'asc',
    select: { id: true, storeName: true },
    filters: { locationId: '__NONE__' },
  };

  readonly stockStatusPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, status: true, code: true },
  };

  readonly inventoryStatusPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, usable: true },
  };

  get sourceTypeOptions(): Array<{ label: string; value: 'STORE' | 'MARKET' }> {
    return [
      { label: this.t('label.store', 'Store'), value: 'STORE' },
      { label: this.t('label.market', 'Market'), value: 'MARKET' },
    ];
  }

  isNonStoreType(type: string | null | undefined): boolean {
    return type === 'MARKET';
  }

  partItemSubGroupPayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
  partItemPayload: any = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true },
    filters: {
      goodsService: {
        codeValue: {
          contains: 'Goods',
          mode: 'insensitive',
        },
      },
    },
  };

  partsTableData: any[] = [];
  partsTableColumns: SortableFilterColumn[] = [];
  editingPartIndex: number | null = null;
  isPartFormCollapsed: boolean = true; // collapsed by default; expands when user clicks header or edits a row
  partForm!: FormGroup;

  // ─── Dynamic payloads (rebuilt when parent changes) ───────────────────────
  supervisorPayload: any = {};
  workItemPayload: any = {};

  // ─── Response transforms ─────────────────────────────────────────────────
  readonly tripSheetTransform = (res: any): any[] => {
    const data = res?.data?.data || res?.data || res || [];
    const hasActiveTripStr = this.t('label.hasActiveTrip', ' (Has Active Trip)');
    const noActiveTripStr = this.t('label.noActiveTrip', ' (No Active Trip)');
    return data.map((item: any) => {
      const activeTrip = item.trips?.find(
        (tr: any) => tr.endDate === null || tr.endDate === undefined
      );
      const baseVehicleNum =
        item.vehicle?.vehicleNumber || item.vehicleNumber || 'Unknown Vehicle';
      return {
        ...item,
        vehicleNumber:
          baseVehicleNum + (activeTrip ? hasActiveTripStr : noActiveTripStr),
        tripId: activeTrip ? activeTrip.id : null,
        tripNumber: activeTrip ? activeTrip.tripNumber : null,
        tripStatus: activeTrip ? activeTrip.status?.codeValue : null,
        fleetSupervisor: {
          nameCode: item.vehicle?.fleetTraffic?.fleetSupervisor?.nameCode,
        },
      };
    });
  };

  readonly workGroupTransform = (res: any): any[] => {
    const data = res?.data?.data || res?.data || res || [];
    if (Array.isArray(data)) {
      data.forEach((item: any) => {
        item.codeValue =
          item.itemWorkSubGroup?.codeValue || item.codeValue || '';
      });
    }
    return data;
  };

  readonly fileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.jpg', '.jpeg', '.png'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both' as const,
    groupByDocumentType: true,
  };

  readonly docTypeOptionsConfig = {
    apiUrl: `documentType/search-documentType`,
    payload: {
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { documentType: { codeValue: { equals: 'ORM' } } },
    },
  };

  // Location Search State
  locationSuggestions: any[] = [];
  isLocationSearching = false;
  private locationSearchSubject = new Subject<string>();

  // Default Item Group state
  private defaultItemGroupId: string | null = null;

  ngOnInit(): void {
    this.initForm();
    this.initPartForm();
    this.initPartsTableColumns();
    this.loadORMNature();
    this.readNavigationState();
    this.rebuildWorkGroupPayload();
    this.loadSupervisorRole();
    this.loadItemGroupParam();
    this.initChatSession();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['viewOnly']) {
      this.isViewMode = this.viewOnly;
      this.isEditMode = !!(this.recordId && !this.isViewMode);
      this.applyModeRestrictions();
    }

    if (changes['ormId'] && !changes['ormId'].firstChange) {
      const newId = changes['ormId'].currentValue;
      this.recordId = newId;
      this.isEditMode = !!(this.recordId && !this.isViewMode);
      this.isCreateMode = !this.recordId;
      if (newId) {
        this.hasLoadedChatHistory = false;
        this.loadDetail(newId);
      } else {
        this.isDetailLoaded = false;
        this.form.reset();
        this.partsArray.clear();
        this.resetPartForm();
        this.syncPartsTableData();
        this.cdr.markForCheck();
      }
    }
  }

  // ─── Init ─────────────────────────────────────────────────────────────────
  private initForm(): void {
    this.form = this.fb.group({
      // Basic Information
      tripSheetId: [null],
      vehicleId: [null],
      maintenanceSupervisorId: [null, Validators.required],
      tripsheetNo: [{ value: '', disabled: true }],
      vehicleNumber: [{ value: '', disabled: true }],
      tripId: [null],
      tripNumber: [{ value: '', disabled: true }],
      driverId: [null],
      driverName: [{ value: '', disabled: true }],
      driverMobile: [{ value: '', disabled: true }],
      tripStatus: [{ value: '', disabled: true }],
      fleetTrafficName: [{ value: '', disabled: true }],
      fleetSupervisorName: [{ value: '', disabled: true }],
      maintenanceSupervisorName: [{ value: '', disabled: true }],
      currentGPSLocation: [{ value: '', disabled: true }],

      // ORM Details
      ormDate: [null, Validators.required],
      ormTypeId: [null, Validators.required],
      workGroupId: [null, Validators.required],
      workItemId: [null],
      nearestCityId: [null],
      nearestBranch: [{ value: '', disabled: true }],
      ormNatureId: [null, Validators.required],
      ormPlace: [null, Validators.required],
      lat: [null],
      lng: [null],
      approxAmount: [null, Validators.required],
      approvedAmount: [{ value: 0, disabled: true }],
      driverComments: [''],
      fleetSupervisorRemarks: [''],
      maintenanceSupervisorRemarks: [''],
      remark: [''],

      // Payment & Vendor Details
      paidByDriver: [false, Validators.required],
      tripAdvRequestNo: [{ value: '', disabled: true }],
      tripAdvStatus: [{ value: '', disabled: true }],
      registeredVendor: [true],
      paidToVendorId: [null],
      vendorName: [''],
      vendorAddress: [''],
      vendorContactNo: [''],
      vendorEmail: [''],
      paidAmount: [null],

      // Attachments (managed via file-upload component)
      attachments: [[]],

      // Parts
      parts: this.fb.array([]),
    });

    this.updatePaymentValidators();

    // Setup location search debouncing
    this.locationSearchSubject
      .pipe(debounceTime(400), distinctUntilChanged())
      .subscribe((query: string) => {
        if (!query || query.trim().length < 2) {
          this.locationSuggestions = [];
          this.isLocationSearching = false;
          this.cdr.markForCheck();
          return;
        }

        this.isLocationSearching = true;
        this.cdr.markForCheck();

        this.apiClient.post<any>(LONGITUDE_LATITUDE_ENDPOINTS.LOCATION, { address: query }).subscribe({
          next: (res: any) => {
            this.locationSuggestions = res?.data ? [res.data] : [];
            this.isLocationSearching = false;
            this.cdr.markForCheck();
          },
          error: () => {
            this.locationSuggestions = [];
            this.isLocationSearching = false;
            this.cdr.markForCheck();
          }
        });
      });
  }

  private navigationInfo: any = null;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo = (nav?.extras as any)?.info || null;
  }

  private readNavigationState(): void {
    const info = this.navigationInfo;
    if (info) {
      this.returnUrl = info.returnUrl || this.returnUrl;
      this.isViewMode = !!info.viewOnly;
      const initialValue = info.initialValue || {};
      this.recordId = initialValue.id || null;
      const initialStatus = (
        initialValue?.status?.codeValue ||
        initialValue?.status?.nameCode ||
        (typeof initialValue?.status === 'string' ? initialValue?.status : '') ||
        ''
      )
        .toString()
        .trim()
        .toLowerCase();
      const blockedStatuses = ['submitted', 'submited', 'approved', 'complete', 'completed', 'settled'];
      if (blockedStatuses.includes(initialStatus)) {
        this.isViewMode = true;
      }
      this.isEditMode = !!(this.recordId && !this.isViewMode);
      this.isCreateMode = !this.recordId;
    } else {
      this.isViewMode = this.viewOnly;
      this.recordId = this.ormId;
      this.isEditMode = !!(this.recordId && !this.isViewMode);
      this.isCreateMode = !this.recordId;
    }

    if (this.recordId) {
      this.loadDetail(this.recordId);
    } else {
      this.isDetailLoaded = false;
      this.applyModeRestrictions();
    }
    this.cdr.markForCheck();
  }

  private applyModeRestrictions(): void {
    if (this.isViewMode) {
      this.form.disable();
    }
  }

  // ─── Load supervisor role ─────────────────────────────────────────────────
  private loadSupervisorRole(): void {
    const payload = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { parameterName: 'Fleet-Maintenance-Supervisor-Role' },
    };
    this.apiClient.post<any>(PROCESS_LEVEL_ENDPOINTS.GET_ALL, payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || [];
        this.supervisorRoleName = data[0]?.parameterValue || '';
        this.rebuildSupervisorPayload();
        this.cdr.markForCheck();
      },
      error: () => {
        this.rebuildSupervisorPayload();
        this.cdr.markForCheck();
      }
    });
  }

  /**
   * Loads the ORM nature from the process level configuration.
   * @param OrmParameterName The parameter name to search for in the process level configuration.
   * Default value is "ORM-TripSheet-Required".
   * after loading this then only ORM form will render to a UI coz its very much dependent 
   */
  private loadORMNature(OrmParameterName: string = "ORM-TripSheet-Required") {
    this.isConfigLoading = true;
    const payload = {
      "page": 1,
      "limit": 1,
      "select": {
        "id": true,
        "parameterName": true,
        "parameterValue": true
      },
      "filters": {
        "parameterName": OrmParameterName
      }
    };
    this.apiClient.post<any>(PROCESS_LEVEL_ENDPOINTS.GET_ALL, payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || [];
        this.ORM_TRIPSHEET_REQUIRED = this.checkORMStatus(data[0]?.parameterValue ?? false);
        this.updateTripSheetValidators();
        this.isConfigLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.ORM_TRIPSHEET_REQUIRED = false;
        this.updateTripSheetValidators();
        this.isConfigLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private updateTripSheetValidators(): void {
    const tripSheetCtrl = this.form?.get('tripSheetId');
    const vehicleCtrl = this.form?.get('vehicleId');
    if (this.ORM_TRIPSHEET_REQUIRED) {
      tripSheetCtrl?.setValidators([Validators.required]);
      vehicleCtrl?.clearValidators();
    } else {
      tripSheetCtrl?.clearValidators();
      vehicleCtrl?.setValidators([Validators.required]);
    }
    tripSheetCtrl?.updateValueAndValidity({ emitEvent: false });
    vehicleCtrl?.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * Checks if the given value represents an ORM status.
   * @param value The value to check.
   * @returns True if the value represents an ORM status, false otherwise.
   */
  private checkORMStatus(value: string | boolean | number | undefined): boolean {
    if (value === undefined) return false;

    if (typeof value === "boolean") {
      return value;
    }

    if (typeof value === "number") {
      return value === 1;
    }

    switch (value.toLowerCase()) {
      case "true":
      case "yes":
      case "1":
        return true;

      case "false":
      case "no":
      case "0":
        return false;

      default:
        return false;
    }
  }

  private loadDefaultItemGroup(): void {
    const igUrl = this.ENDPOINTS.itemGroup;
    const igPayload = {
      page: 1,
      limit: 1,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: { nameCode: { contains: this.itemGroupName } }
    };
    this.apiClient.post<any>(igUrl, igPayload).subscribe({
      next: (igRes: any) => {
        const itemGroupId = igRes?.data?.data?.[0]?.id || igRes?.data?.[0]?.id;
        if (itemGroupId) {
          this.defaultItemGroupId = itemGroupId;
          this.rebuildPartItemSubGroupPayload(this.defaultItemGroupId);
          if (this.partForm && !this.partForm.get('itemGroupId')?.value) {
            this.partForm.patchValue({ itemGroupId: this.defaultItemGroupId });
          }
          this.cdr.markForCheck();
        }
      }
    });
  }

  private rebuildSupervisorPayload(): void {
    const userCompanySome: any = {};
    if (this.activeBranchId) {
      userCompanySome.userBranch = { some: { branchId: this.activeBranchId } };
    }
    if (this.supervisorRoleName) {
      userCompanySome.userRole = { some: { role: { roleName: this.supervisorRoleName } } };
    }

    this.supervisorPayload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, name: true, nameCode: true },
      filters: Object.keys(userCompanySome).length > 0
        ? { userCompany: { some: userCompanySome } }
        : {}
    };
    this.cdr.markForCheck();

    const val = this.form?.get('maintenanceSupervisorId')?.value;
    if (val) {
      this.form.get('maintenanceSupervisorId')?.setValue(null, { emitEvent: false });
      setTimeout(() => {
        this.form.get('maintenanceSupervisorId')?.setValue(val, { emitEvent: false });
        this.cdr.markForCheck();
      });
    }
  }

  // ─── Load item group parameter ─────────────────────────────────────────────
  private loadItemGroupParam(): void {
    const payload = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { parameterName: 'Fleet-Maintenance-Item-Group' },
    };
    this.apiClient.post<any>(PROCESS_LEVEL_ENDPOINTS.GET_ALL, payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || [];
        this.itemGroupName = data[0]?.parameterValue || 'Fleet Maintenance';
        this.rebuildWorkGroupPayload();
        this.loadDefaultItemGroup();
      },
      error: () => {
        this.itemGroupName = 'Fleet Maintenance';
        this.rebuildWorkGroupPayload();
        this.loadDefaultItemGroup();
      }
    });
  }

  private rebuildWorkGroupPayload(): void {
    this.workGroupPayload = {
      page: 0,
      limit: 25,
      sortOrder: 'asc',
      sortBy: "itemWorkSubGroup.codeValue",
      select: {
        id: true,
        itemWorkGroupMasterId: true,
        itemWorkSubGroup: { select: { id: true, codeType: true, codeValue: true } },
      },
      filters: {
        itemWorkGroupMaster: {
          itemWorkGroup: { codeValue: this.itemGroupName },
        },
      },
    };
    this.cdr.markForCheck();

    const val = this.form?.get('workGroupId')?.value;
    if (val) {
      this.form.get('workGroupId')?.setValue(null, { emitEvent: false });
      setTimeout(() => {
        this.form.get('workGroupId')?.setValue(val, { emitEvent: false });
        this.cdr.markForCheck();
      });
    }
  }

  // ─── Load detail for edit/view ────────────────────────────────────────────
  private loadDetail(id: string): void {
    this.isLoading = true;
    this.isDetailLoaded = false;
    this.cdr.markForCheck();

    this.fleetService.getOrmDetail(id, DETAIL_PAYLOAD).subscribe({
      next: (res: any) => {
        const raw = res?.data?.data || res?.data || {};
        this.patchFormFromDetail(raw);
        this.loadChatHistory(id);
        this.isLoading = false;
        this.isDetailLoaded = !!(id || raw?.id);

        // If the backend returns submit: true, or status is Submitted / Approved, lock the form to view mode
        const statusCode = (
          raw?.status?.codeValue ||
          raw?.status?.nameCode ||
          (typeof raw?.status === 'string' ? raw?.status : '') ||
          ''
        )
          .toString()
          .trim()
          .toLowerCase();
        const blockedStatuses = ['submitted', 'submited', 'approved', 'complete', 'completed', 'settled'];
        if (raw.submit || blockedStatuses.includes(statusCode)) {
          this.isViewMode = true;
          this.isEditMode = false;
        }

        this.applyModeRestrictions();
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.isDetailLoaded = false;
        this.utilityService.showError(
          this.t('errorMessages.invalidForm', 'Failed to load ORM details.')
        );
        this.cdr.markForCheck();
      },
    });
  }

  private patchFormFromDetail(data: any): void {
    console.log('ORM Detail loaded:', data);
    console.log('ORM Detail driver:', data?.driver);
    console.log('ORM Detail trip:', data?.trip);
    if (!data) return;

    // Map IDs from nested objects (mirrors responseTransform in masterConfig)
    if (data.workGroup) {
      data.workGroupId = data.workGroup.id;
    }
    if (data.workItem) {
      data.workItemId = data.workItem.id;
    }
    if (data.nearestCity) {
      data.nearestCityId = data.nearestCity.id;
    }

    // Set selected-option data for lazy-dropdowns to show the label
    if (data.tripSheetId) {
      this.tripSheetSelectedData = {
        id: data.tripSheetId,
        vehicleNumber: data.vehicleNumber || data.vehicle?.vehicleNumber || data.tripSheet?.vehicle?.vehicleNumber || '',
      };
    }
    const vehId = data.vehicleId || data.vehicle?.id || data.tripSheet?.vehicleId || data.tripSheet?.vehicle?.id;
    if (vehId) {
      this.vehicleSelectedData = {
        id: vehId,
        vehicleNumber: data.vehicleNumber || data.vehicle?.vehicleNumber || data.tripSheet?.vehicle?.vehicleNumber || '',
      };
    }
    const supId = data.maintenanceSupervisorId || data.supervisorId || data.maintenanceSupervisor?.id || data.supervisor?.id;
    if (supId) {
      this.supervisorSelectedData = {
        id: supId,
        nameCode: data.maintenanceSupervisorName || data.supervisor?.nameCode || data.supervisor?.name || data.maintenanceSupervisor?.nameCode || data.maintenanceSupervisor?.name || '',
      };
    }
    if (data.ormTypeId || data.ormType) {
      this.ormTypeSelectedData = data.ormType
        ? { id: data.ormTypeId, codeValue: data.ormType.codeValue }
        : null;
    }
    if (data.workGroupId || data.workGroup || data.jobGroup) {
      const wgId = data.workGroup?.id || data.jobGroup?.id || data.workGroupId;
      this.workGroupSelectedData = {
        id: wgId,
        codeValue: data.workGroup?.itemWorkSubGroup?.codeValue || data.jobGroup?.codeValue || '',
      };
      data.workGroupId = wgId; // ensure it's patched correctly later
      // Build workItem payload based on workGroup
      this.rebuildWorkItemPayload(wgId);
    }
    if (data.workItemId || data.workItem) {
      this.workItemSelectedData = data.workItem
        ? { id: data.workItem.id, nameCode: data.workItem.nameCode || data.workItem.itemName || data.workItem.itemCode || '' }
        : null;
    }
    if (data.nearestCityId || data.nearestCity) {
      const cityId = data.nearestCityId || data.nearestCity.id;
      this.nearestCitySelectedData = data.nearestCity
        ? { id: cityId, name: data.nearestCity.name || '' }
        : { id: cityId, name: '' };
      // Do NOT trigger onNearestCitySelect to avoid overwriting saved nearestBranch on edit load
    }
    if (data.ormNatureId || data.ormNature) {
      this.ormNatureSelectedData = data.ormNature
        ? { id: data.ormNatureId, codeValue: data.ormNature.codeValue }
        : null;
    }

    // Patch scalar fields
    this.form.patchValue({
      tripSheetId: data.tripSheetId || null,
      vehicleId: vehId || null,
      maintenanceSupervisorId: data.maintenanceSupervisorId || data.supervisorId || data.maintenanceSupervisor?.id || data.supervisor?.id || null,
      tripsheetNo: data.tripsheetNo || data.tripSheet?.tripSheetNumber || '',
      vehicleNumber:
        data.vehicleNumber ||
        data.vehicle?.vehicleNumber ||
        data.tripSheet?.vehicle?.vehicleNumber ||
        '',
      tripId: data.tripId || data.trip?.id || null,
      tripNumber: data.tripNumber || data.trip?.tripNumber || '',
      driverId:
        data.driverId || data.driver?.id || data.tripSheet?.driver?.id || null,
      driverName:
        data.driverName ||
        data.driver?.nameCode ||
        data.tripSheet?.driver?.nameCode ||
        '',
      driverMobile:
        data.driverMobile ||
        data.driver?.mobile ||
        data.tripSheet?.driver?.mobile ||
        '',
      tripStatus:
        data.tripStatus ||
        data.trip?.status?.codeValue ||
        data.tripSheet?.trips?.find((tr: any) => tr.id === data.tripId || tr.id === data.trip?.id)?.status?.codeValue ||
        '',
      fleetTrafficName:
        data.fleetTrafficName ||
        data.vehicle?.fleetTraffic?.fleetTrafficName ||
        '',
      fleetSupervisorName:
        data.fleetSupervisorName ||
        data.vehicle?.fleetTraffic?.fleetSupervisor?.nameCode ||
        '',
      maintenanceSupervisorName:
        data.maintenanceSupervisorName ||
        data.maintenanceSupervisor?.nameCode ||
        '',
      currentGPSLocation:
        data.currentGPSLocation ||
        data.tripSheet?.vehicle?.gpsLastLocation ||
        '',

      ormDate: data.ormDate ? new Date(data.ormDate) : null,
      ormTypeId: data.ormTypeId || data.ormType?.id || null,
      workGroupId: data.workGroupId || null,
      workItemId: data.workItemId || data.workItem?.id || null,
      nearestCityId: data.nearestCityId || data.nearestCity?.id || null,
      nearestBranch: data.nearestBranch || '',
      ormNatureId: data.ormNatureId || data.ormNature?.id || null,
      ormPlace: data.ormPlace || '',
      lat: data.lat ?? null,
      lng: data.lng ?? null,
      approxAmount: data.approxAmount ?? null,
      approvedAmount: data.approvedAmount ?? 0,
      driverComments: data.driverComments || '',
      fleetSupervisorRemarks: data.fleetSupervisorRemarks || '',
      maintenanceSupervisorRemarks: data.maintenanceSupervisorRemarks || '',
      remark: data.remark || '',

      paidByDriver: typeof data.paidByDriver === 'boolean' ? data.paidByDriver : false,
      registeredVendor: data.paidByDriver === true
        ? false
        : (typeof data.registeredVendor === 'boolean'
            ? data.registeredVendor
            : (typeof data.isVendorRegister === 'boolean' ? data.isVendorRegister : (data.paidToVendorId ? true : false))),
      paidToVendorId: data.paidToVendorId || data.paidToVendor?.id || null,
      vendorName: data.vendorName || '',
      vendorAddress: data.vendorAddress || '',
      vendorContactNo: data.vendorContactNo || data.vendorPhone || '',
      vendorEmail: data.vendorEmail || '',
      paidAmount: data.paidAmount ?? null,
      tripAdvRequestNo: data.tripAdvRequestNo || data.advanceRequestNo || data.tripAdvanceRequest?.advanceRequestNo || data.tripAdvance?.advanceRequestNo || '',
      tripAdvStatus: data.tripAdvStatus || data.tripAdvanceStatus || data.tripAdvanceRequest?.status?.codeValue || data.tripAdvance?.status?.codeValue || data.tripAdvanceRequest?.status || '',
    });

    const vId = data.paidToVendorId || data.paidToVendor?.id;
    if (vId) {
      this.paidToVendorSelectedData = data.paidToVendor
        ? { id: vId, nameCode: data.paidToVendor.nameCode || data.paidToVendor.name || '' }
        : { id: vId, nameCode: '' };

      if (!this.paidToVendorSelectedData?.nameCode) {
        this.apiClient.post<any>(VENDOR_ENDPOINTS.GET_ALL, {
          filters: { id: vId },
          limit: 1,
          select: { id: true, nameCode: true, name: true }
        }).subscribe({
          next: (res: any) => {
            const v = res?.data?.data?.[0] || res?.data?.[0];
            if (v) {
              this.paidToVendorSelectedData = { id: v.id, nameCode: v.nameCode || v.name || '' };
              this.cdr.markForCheck();
            }
          }
        });
      }
    } else {
      this.paidToVendorSelectedData = null;
    }

    this.updatePaymentValidators();

    // Patch parts array
    const partsArray = this.form.get('parts') as FormArray;
    partsArray.clear();
    this.editingPartIndex = null;
    this.resetPartForm();
    if (Array.isArray(data.parts)) {
      data.parts.forEach((p: any) => {
        const itemGroupId = p.itemGroup?.id || p.itemGroupId || null;
        const itemSubGroupId = p.itemSubGroup?.id || p.itemSubGroupId || null;
        const itemId = p.item?.id || p.itemId || null;
        const locationId = p.location?.id || p.locationId || null;
        const storeId = p.store?.id || p.storeId || null;
        const stockStatusId = p.stockStatus?.id || p.stockStatusId || null;
        const inventoryStatusId = p.inventoryStatus?.id || p.inventoryStatusId || null;
        const stockStatusNameCode = p.stockStatus?.nameCode || p.stockStatusName || '';
        const inventoryStatusNameCode = p.inventoryStatus?.nameCode || p.inventoryStatusName || '';

        const sourceType = p.sourceType || 'STORE';
        const qtyNum = p.qty != null ? Number(p.qty) : null;
        const unitRate = p.unitRate != null ? Number(p.unitRate) : 0;
        const gstPercentage = p.gstPercentage != null ? Number(p.gstPercentage) : 0;
        const taxableAmount = p.taxableAmount != null
          ? Number(p.taxableAmount)
          : Math.round(((qtyNum || 0) * unitRate) * 100) / 100;
        const gstAmount = p.gstAmount != null
          ? Number(p.gstAmount)
          : Math.round((taxableAmount * (gstPercentage / 100)) * 100) / 100;
        const totalAmount = p.totalAmount != null
          ? Number(p.totalAmount)
          : Math.round((taxableAmount + gstAmount) * 100) / 100;

        partsArray.push(
          this.buildPartRow({
            sourceType,
            unitRate,
            taxableAmount,
            gstPercentage,
            gstAmount,
            totalAmount,
            itemGroupId,
            itemSubGroupId,
            itemId,
            locationId,
            storeId,
            stockStatusId,
            inventoryStatusId,
            qty: p.qty,
            availableQty: p.availableQty ?? 0,
            issueQty: p.issueQty ?? 0,
            oldPartsReturnRequired: p.oldPartsReturnRequired !== undefined ? p.oldPartsReturnRequired : true,
            itemGroupOption: p.itemGroup ? { id: p.itemGroup.id, nameCode: p.itemGroup.nameCode } : null,
            itemSubGroupOption: p.itemSubGroup ? { id: p.itemSubGroup.id, nameCode: p.itemSubGroup.nameCode } : null,
            itemOption: p.item ? { id: p.item.id, nameCode: p.item.nameCode || p.item.itemName } : null,
            locationOption: p.location ? { id: p.location.id, nameCode: p.location.nameCode || p.location.locationName } : (locationId ? { id: locationId, nameCode: p.locationName || locationId } : null),
            storeOption: p.store ? { id: p.store.id, storeName: p.store.storeName } : (storeId ? { id: storeId, storeName: p.storeName || storeId } : null),
            stockStatusOption: p.stockStatus ? { id: stockStatusId, nameCode: stockStatusNameCode } : (stockStatusId ? { id: stockStatusId, nameCode: stockStatusNameCode || stockStatusId } : null),
            inventoryStatusOption: p.inventoryStatus ? { id: inventoryStatusId, nameCode: inventoryStatusNameCode } : (inventoryStatusId ? { id: inventoryStatusId, nameCode: inventoryStatusNameCode || inventoryStatusId } : null),
            stockStatus: p.stockStatus ? { nameCode: stockStatusNameCode } : (stockStatusNameCode ? { nameCode: stockStatusNameCode } : null),
            inventoryStatus: p.inventoryStatus ? { nameCode: inventoryStatusNameCode } : (inventoryStatusNameCode ? { nameCode: inventoryStatusNameCode } : null),
          })
        );
      });
    }
    this.syncPartsTableData();

    // Existing attachments
    if (Array.isArray(data.attachments)) {
      this.existingFiles = data.attachments;
      this.form.get('attachments')?.setValue(data.attachments);
    }
  }

  onSupervisorSelect(option: any): void {
    if (option) {
      this.form.patchValue({
        maintenanceSupervisorName: option.nameCode || option.name || '',
      });
    } else {
      this.form.patchValue({
        maintenanceSupervisorName: '',
      });
    }
  }

  onPaidByDriverChange(val: boolean): void {
    if (val === true) {
      this.form.patchValue({
        registeredVendor: false,
        paidToVendorId: null,
        vendorName: '',
        vendorAddress: '',
        vendorContactNo: '',
        vendorEmail: '',
        paidAmount: null,
      });
      this.paidToVendorSelectedData = null;
    } else if (val === false) {
      this.form.patchValue({
        tripAdvRequestNo: '',
        tripAdvStatus: '',
      });
      if (this.form.get('registeredVendor')?.value === null || this.form.get('registeredVendor')?.value === undefined || this.form.get('registeredVendor')?.value === false) {
        this.form.patchValue({ registeredVendor: true });
      }
    }
    this.updatePaymentValidators();
    this.cdr.markForCheck();
  }

  onVendorRegisterChange(val: boolean): void {
    if (val === true) {
      this.form.patchValue({
        vendorName: '',
        vendorAddress: '',
        vendorContactNo: '',
        vendorEmail: '',
      });
    } else if (val === false) {
      this.form.patchValue({
        paidToVendorId: null,
      });
      this.paidToVendorSelectedData = null;
    }
    this.updatePaymentValidators();
    this.cdr.markForCheck();
  }

  onVendorSelect(option: any): void {
    this.paidToVendorSelectedData = option;
    this.form.patchValue({
      paidToVendorId: option?.id ?? null,
    });
    this.cdr.markForCheck();
  }

  private updatePaymentValidators(): void {
    const paidByDriver = this.form?.get('paidByDriver')?.value;
    const registeredVendor = this.form?.get('registeredVendor')?.value;

    const paidToVendorIdCtrl = this.form?.get('paidToVendorId');
    const vendorNameCtrl = this.form?.get('vendorName');
    const vendorAddressCtrl = this.form?.get('vendorAddress');
    const vendorContactNoCtrl = this.form?.get('vendorContactNo');
    const vendorEmailCtrl = this.form?.get('vendorEmail');
    const paidAmountCtrl = this.form?.get('paidAmount');

    if (paidByDriver === true) {
      paidToVendorIdCtrl?.clearValidators();
      vendorNameCtrl?.clearValidators();
      vendorAddressCtrl?.clearValidators();
      vendorContactNoCtrl?.clearValidators();
      vendorEmailCtrl?.clearValidators();
      paidAmountCtrl?.clearValidators();
    } else if (paidByDriver === false) {
      paidAmountCtrl?.setValidators([Validators.required, Validators.min(0)]);
      if (registeredVendor === true) {
        paidToVendorIdCtrl?.setValidators([Validators.required]);
        vendorNameCtrl?.clearValidators();
        vendorAddressCtrl?.clearValidators();
        vendorContactNoCtrl?.clearValidators();
        vendorEmailCtrl?.clearValidators();
      } else if (registeredVendor === false) {
        paidToVendorIdCtrl?.clearValidators();
        vendorNameCtrl?.setValidators([Validators.required]);
        vendorAddressCtrl?.setValidators([Validators.required]);
        vendorContactNoCtrl?.setValidators([Validators.required]);
        vendorEmailCtrl?.clearValidators();
      } else {
        paidToVendorIdCtrl?.clearValidators();
        vendorNameCtrl?.clearValidators();
        vendorAddressCtrl?.clearValidators();
        vendorContactNoCtrl?.clearValidators();
        vendorEmailCtrl?.clearValidators();
      }
    } else {
      paidToVendorIdCtrl?.clearValidators();
      vendorNameCtrl?.clearValidators();
      vendorAddressCtrl?.clearValidators();
      vendorContactNoCtrl?.clearValidators();
      vendorEmailCtrl?.clearValidators();
      paidAmountCtrl?.clearValidators();
    }

    paidToVendorIdCtrl?.updateValueAndValidity({ emitEvent: false });
    vendorNameCtrl?.updateValueAndValidity({ emitEvent: false });
    vendorAddressCtrl?.updateValueAndValidity({ emitEvent: false });
    vendorContactNoCtrl?.updateValueAndValidity({ emitEvent: false });
    vendorEmailCtrl?.updateValueAndValidity({ emitEvent: false });
    paidAmountCtrl?.updateValueAndValidity({ emitEvent: false });
  }

  // ─── Line Items & Parts Table Management ────────────────────────────────────
  get partsArray(): FormArray {
    return this.form.get('parts') as FormArray;
  }

  private buildPartRow(data: any = {}): FormGroup {
    const stockStatusObj = data.stockStatus ?? (data.stockStatusOption ? { nameCode: data.stockStatusOption.nameCode } : null);
    const inventoryStatusObj = data.inventoryStatus ?? (data.inventoryStatusOption ? { nameCode: data.inventoryStatusOption.nameCode } : null);
    const qtyNum = data.qty != null ? Number(data.qty) : null;
    const unitRateNum = data.unitRate != null ? Number(data.unitRate) : 0;
    const gstPercentageNum = data.gstPercentage != null ? Number(data.gstPercentage) : 0;
    const taxableAmountNum = data.taxableAmount != null
      ? Number(data.taxableAmount)
      : Math.round(((qtyNum || 0) * unitRateNum) * 100) / 100;
    const gstAmountNum = data.gstAmount != null
      ? Number(data.gstAmount)
      : Math.round((taxableAmountNum * (gstPercentageNum / 100)) * 100) / 100;
    const totalAmountNum = data.totalAmount != null
      ? Number(data.totalAmount)
      : Math.round((taxableAmountNum + gstAmountNum) * 100) / 100;

    const isStore = (data.sourceType || 'STORE') === 'STORE';

    return this.fb.group({
      sourceType: [data.sourceType || 'STORE', Validators.required],
      unitRate: [unitRateNum],
      taxableAmount: [taxableAmountNum],
      gstPercentage: [gstPercentageNum],
      gstAmount: [gstAmountNum],
      totalAmount: [totalAmountNum],
      itemGroupId: [data.itemGroupId ?? this.defaultItemGroupId],
      itemSubGroupId: [data.itemSubGroupId ?? null],
      itemId: [data.itemId ?? null, Validators.required],
      locationId: [data.locationId ?? null, isStore ? [Validators.required] : []],
      storeId: [data.storeId ?? null, isStore ? [Validators.required] : []],
      stockStatusId: [data.stockStatusId ?? null, isStore ? [Validators.required] : []],
      inventoryStatusId: [data.inventoryStatusId ?? null, isStore ? [Validators.required] : []],
      availableQty: [data.availableQty != null ? Number(data.availableQty) : 0],
      issueQty: [data.issueQty != null ? Number(data.issueQty) : 0],
      qty: [qtyNum, [Validators.required, Validators.min(1)]],
      oldPartsReturnRequired: [data.oldPartsReturnRequired !== undefined ? data.oldPartsReturnRequired : true],
      itemGroupOption: [data.itemGroupOption ?? null],
      itemSubGroupOption: [data.itemSubGroupOption ?? null],
      itemOption: [data.itemOption ?? null],
      locationOption: [data.locationOption ?? null],
      storeOption: [data.storeOption ?? null],
      stockStatusOption: [data.stockStatusOption ?? null],
      inventoryStatusOption: [data.inventoryStatusOption ?? null],
      stockStatus: [stockStatusObj],
      inventoryStatus: [inventoryStatusObj],
    });
  }

  initPartForm(): void {
    this.partForm = this.fb.group({
      sourceType: ['STORE', Validators.required],
      unitRate: [0],
      taxableAmount: [{ value: 0, disabled: true }],
      gstPercentage: [0],
      gstAmount: [{ value: 0, disabled: true }],
      totalAmount: [{ value: 0, disabled: true }],
      itemGroupId: [this.defaultItemGroupId],
      itemSubGroupId: [null],
      itemId: [null, Validators.required],
      locationId: [null, Validators.required],
      storeId: [{ value: null, disabled: true }, Validators.required],
      stockStatusId: [{ value: null, disabled: true }, Validators.required],
      inventoryStatusId: [{ value: null, disabled: true }, Validators.required],
      availableQty: [{ value: 0, disabled: true }],
      issueQty: [0],
      qty: [null, [Validators.required, Validators.min(1)]],
      oldPartsReturnRequired: [true],
      itemGroupOption: [null],
      itemSubGroupOption: [null],
      itemOption: [null],
      locationOption: [null],
      storeOption: [null],
      stockStatusOption: [null],
      inventoryStatusOption: [null],
      stockStatus: [null],
      inventoryStatus: [null],
    });

    this.partForm.get('qty')?.valueChanges.subscribe(() => this.updatePartTotalAmount());
    this.partForm.get('unitRate')?.valueChanges.subscribe(() => this.updatePartTotalAmount());
    this.partForm.get('gstPercentage')?.valueChanges.subscribe(() => this.updatePartTotalAmount());
  }

  updatePartTotalAmount(): void {
    const qtyRaw = this.partForm?.get('qty')?.value;
    const unitRateRaw = this.partForm?.get('unitRate')?.value;
    const gstPercentageRaw = this.partForm?.get('gstPercentage')?.value;

    const qty = (qtyRaw != null && !isNaN(Number(qtyRaw))) ? Math.max(0, Number(qtyRaw)) : 0;
    const unitRate = (unitRateRaw != null && !isNaN(Number(unitRateRaw))) ? Math.max(0, Number(unitRateRaw)) : 0;
    const gstPercentage = (gstPercentageRaw != null && !isNaN(Number(gstPercentageRaw))) ? Math.max(0, Number(gstPercentageRaw)) : 0;

    // 1. Taxable Amount = qty * unitRate
    const taxableAmount = Math.round(qty * unitRate * 100) / 100;

    // 2. GST Amount = taxableAmount * (gstPercentage / 100)
    const gstAmount = Math.round(taxableAmount * (gstPercentage / 100) * 100) / 100;

    // 3. Total Amount = taxableAmount + gstAmount
    const totalAmount = Math.round((taxableAmount + gstAmount) * 100) / 100;

    this.partForm?.patchValue(
      {
        taxableAmount: isNaN(taxableAmount) ? 0 : taxableAmount,
        gstAmount: isNaN(gstAmount) ? 0 : gstAmount,
        totalAmount: isNaN(totalAmount) ? 0 : totalAmount,
      },
      { emitEvent: false }
    );
    this.cdr.markForCheck();
  }

  onSourceTypeChange(type: 'MARKET' | 'STORE'): void {
    if (this.isNonStoreType(type)) {
      this.partForm.get('locationId')?.clearValidators();
      this.partForm.get('storeId')?.clearValidators();
      this.partForm.get('stockStatusId')?.clearValidators();
      this.partForm.get('inventoryStatusId')?.clearValidators();
      this.partForm.get('locationId')?.updateValueAndValidity();
      this.partForm.get('storeId')?.updateValueAndValidity();
      this.partForm.get('stockStatusId')?.updateValueAndValidity();
      this.partForm.get('inventoryStatusId')?.updateValueAndValidity();

      this.partForm.patchValue({
        locationId: null,
        locationOption: null,
        storeId: null,
        storeOption: null,
        stockStatusId: null,
        stockStatusOption: null,
        stockStatus: null,
        inventoryStatusId: null,
        inventoryStatusOption: null,
        inventoryStatus: null,
        availableQty: 0,
        oldPartsReturnRequired: true,
      });
      this.partForm.get('storeId')?.disable();
      this.partForm.get('stockStatusId')?.disable();
      this.partForm.get('inventoryStatusId')?.disable();
      this.updatePartTotalAmount();
    } else {
      this.partForm.get('locationId')?.setValidators(Validators.required);
      this.partForm.get('storeId')?.setValidators(Validators.required);
      this.partForm.get('stockStatusId')?.setValidators(Validators.required);
      this.partForm.get('inventoryStatusId')?.setValidators(Validators.required);
      this.partForm.get('locationId')?.updateValueAndValidity();
      this.partForm.get('storeId')?.updateValueAndValidity();
      this.partForm.get('stockStatusId')?.updateValueAndValidity();
      this.partForm.get('inventoryStatusId')?.updateValueAndValidity();

      this.partForm.patchValue({
        unitRate: 0,
        taxableAmount: 0,
        gstPercentage: 0,
        gstAmount: 0,
        totalAmount: 0,
        oldPartsReturnRequired: true,
      });
      this.fetchOnHandAvailableQty();
    }
    this.cdr.markForCheck();
  }

  fetchOnHandAvailableQty(): void {
    if (this.partForm?.get('sourceType')?.value !== 'STORE') {
      return;
    }
    const itemId = this.partForm?.get('itemId')?.value;
    const storeId = this.partForm?.get('storeId')?.value;
    const stockStatusId = this.partForm?.get('stockStatusId')?.value;
    const inventoryStatusId = this.partForm?.get('inventoryStatusId')?.value;
    const locationId = this.partForm?.get('locationId')?.value;

    // Do not call onHandInventory API until all dependent filter fields (item, store, stock status, inventory status) are selected
    if (!itemId || !storeId || !stockStatusId || !inventoryStatusId) {
      this.partForm?.patchValue({ availableQty: 0 });
      this.cdr.markForCheck();
      return;
    }

    const payload: any = {
      filters: {
        itemId,
        storeId,
        stockStatusId,
        inventoryStatusId,
        ...(locationId ? { locationId } : {}),
      }
    };

    this.fleetService.getOnHandInventory(payload).subscribe({
      next: (res: any) => {
        const records = res?.data?.data;
        let qty = 0;
        if (Array.isArray(records) && records.length > 0) {
          qty = records.reduce((sum: number, r: any) => sum + (r.stockQty ?? r.availableQty ?? 0), 0);
        } else if (res?.data && typeof res.data.stockQty === 'number') {
          qty = res.data.stockQty;
        }
        this.partForm?.patchValue({ availableQty: qty });
        this.cdr.markForCheck();
      },
      error: () => {
        this.partForm?.patchValue({ availableQty: 0 });
        this.cdr.markForCheck();
      }
    });
  }

  initPartsTableColumns(): void {
    this.partsTableColumns = [
      {
        key: 'sourceType',
        header: this.t('label.sourceType', 'Source Type'),
        minWidth: '120px',
        align: 'center',
        getValue: (row: any) => {
          const val = row?.get ? row.get('sourceType')?.value : row?.sourceType;
          return val === 'MARKET'
            ? this.t('label.market', 'Market')
            : this.t('label.store', 'Store');
        },
      },
      {
        key: 'itemSubGroup',
        header: this.t('label.itemSubGroup', 'Item Sub Group'),
        minWidth: '160px',
        getValue: (row: any) => {
          const opt = row?.get ? row.get('itemSubGroupOption')?.value : row?.itemSubGroupOption;
          return opt?.nameCode || opt?.name || '';
        },
      },
      {
        key: 'item',
        header: this.t('label.item', 'Item'),
        minWidth: '180px',
        getValue: (row: any) => {
          const opt = row?.get ? row.get('itemOption')?.value : row?.itemOption;
          return opt?.nameCode || opt?.itemName || opt?.name || '';
        },
      },
      {
        key: 'location',
        header: this.t('label.location', 'Location'),
        minWidth: '150px',
        getValue: (row: any) => {
          const isMarket = (row?.get ? row.get('sourceType')?.value : row?.sourceType) === 'MARKET';
          if (isMarket) return '-';
          const opt = row?.get ? row.get('locationOption')?.value : row?.locationOption;
          return opt?.nameCode || opt?.locationName || opt?.name || '-';
        },
      },
      {
        key: 'store',
        header: this.t('label.store', 'Store'),
        minWidth: '150px',
        getValue: (row: any) => {
          const isMarket = (row?.get ? row.get('sourceType')?.value : row?.sourceType) === 'MARKET';
          if (isMarket) return '-';
          const opt = row?.get ? row.get('storeOption')?.value : row?.storeOption;
          return opt?.storeName || opt?.nameCode || opt?.name || '-';
        },
      },
      {
        key: 'stockStatus',
        header: this.t('label.stockStatus', 'Stock Status'),
        minWidth: '140px',
        getValue: (row: any) => {
          const isMarket = (row?.get ? row.get('sourceType')?.value : row?.sourceType) === 'MARKET';
          if (isMarket) return '-';
          const direct = row?.get ? row.get('stockStatus')?.value : row?.stockStatus;
          const opt = row?.get ? row.get('stockStatusOption')?.value : row?.stockStatusOption;
          return direct?.nameCode || direct?.name || opt?.nameCode || opt?.name || '-';
        },
      },
      {
        key: 'inventoryStatus',
        header: this.t('label.inventoryStatus', 'Inventory Status'),
        minWidth: '150px',
        getValue: (row: any) => {
          const isMarket = (row?.get ? row.get('sourceType')?.value : row?.sourceType) === 'MARKET';
          if (isMarket) return '-';
          const direct = row?.get ? row.get('inventoryStatus')?.value : row?.inventoryStatus;
          const opt = row?.get ? row.get('inventoryStatusOption')?.value : row?.inventoryStatusOption;
          return direct?.nameCode || direct?.name || opt?.nameCode || opt?.name || '-';
        },
      },
      {
        key: 'availableQty',
        header: this.t('label.availableQty', 'Available Qty'),
        minWidth: '110px',
        align: 'center',
        getValue: (row: any) => {
          const isMarket = (row?.get ? row.get('sourceType')?.value : row?.sourceType) === 'MARKET';
          if (isMarket) return '-';
          const val = row?.get ? row.get('availableQty')?.value : row?.availableQty;
          return val != null ? String(val) : '0';
        },
      },
      {
        key: 'qty',
        header: this.t('label.quantity', 'Qty'),
        minWidth: '90px',
        align: 'center',
        getValue: (row: any) => {
          const val = row?.get ? row.get('qty')?.value : row?.qty;
          return val != null ? String(val) : '';
        },
      },
      {
        key: 'unitRate',
        header: this.t('label.unitRate', 'Unit Rate'),
        minWidth: '100px',
        align: 'right',
        getValue: (row: any) => {
          const type = row?.get ? row.get('sourceType')?.value : row?.sourceType;
          if (!this.isNonStoreType(type)) return '-';
          const val = row?.get ? row.get('unitRate')?.value : row?.unitRate;
          return val != null ? Number(val).toFixed(2) : '0.00';
        },
      },
      {
        key: 'taxableAmount',
        header: this.t('label.taxableAmount', 'Taxable Amount'),
        minWidth: '110px',
        align: 'right',
        getValue: (row: any) => {
          const type = row?.get ? row.get('sourceType')?.value : row?.sourceType;
          if (!this.isNonStoreType(type)) return '-';
          const val = row?.get ? row.get('taxableAmount')?.value : row?.taxableAmount;
          return val != null ? Number(val).toFixed(2) : '0.00';
        },
      },
      {
        key: 'gstPercentage',
        header: this.t('label.gstPercentage', 'GST (%)'),
        minWidth: '90px',
        align: 'center',
        getValue: (row: any) => {
          const type = row?.get ? row.get('sourceType')?.value : row?.sourceType;
          if (!this.isNonStoreType(type)) return '-';
          const val = row?.get ? row.get('gstPercentage')?.value : row?.gstPercentage;
          return val != null ? `${val}%` : '0%';
        },
      },
      {
        key: 'gstAmount',
        header: this.t('label.gstAmount', 'GST Amount'),
        minWidth: '100px',
        align: 'right',
        getValue: (row: any) => {
          const type = row?.get ? row.get('sourceType')?.value : row?.sourceType;
          if (!this.isNonStoreType(type)) return '-';
          const val = row?.get ? row.get('gstAmount')?.value : row?.gstAmount;
          return val != null ? Number(val).toFixed(2) : '0.00';
        },
      },
      {
        key: 'totalAmount',
        header: this.t('label.totalAmount', 'Total Amount'),
        minWidth: '110px',
        align: 'right',
        getValue: (row: any) => {
          const type = row?.get ? row.get('sourceType')?.value : row?.sourceType;
          if (!this.isNonStoreType(type)) return '-';
          const val = row?.get ? row.get('totalAmount')?.value : row?.totalAmount;
          return val != null ? Number(val).toFixed(2) : '0.00';
        },
      },
      {
        key: 'issueQty',
        header: this.t('label.issueQty', 'Issue Qty'),
        minWidth: '100px',
        align: 'center',
        getValue: (row: any) => {
          const val = row?.get ? row.get('issueQty')?.value : row?.issueQty;
          return val != null ? String(val) : '0';
        },
      },
      {
        key: 'oldPartsReturnRequired',
        header: this.t('label.oldPartsRequired', 'Old Parts Required'),
        minWidth: '140px',
        align: 'center',
        getValue: (row: any) => {
          const val = row?.get ? row.get('oldPartsReturnRequired')?.value : row?.oldPartsReturnRequired;
          return val ? this.t('common.yes', 'Yes') : this.t('common.no', 'No');
        },
      },
    ];
  }

  syncPartsTableData(): void {
    this.partsTableData = [...this.partsArray.controls];
    this.cdr.markForCheck();
  }

  rebuildPartItemSubGroupPayload(itemGroupId: any): void {
    this.partItemSubGroupPayload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      ...(itemGroupId ? { filters: { itemGroupId } } : {}),
    };
    this.cdr.markForCheck();
  }

  rebuildPartItemPayload(itemSubGroupId: any): void {
    this.partItemPayload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, nameCode: true },
      filters: {
        ...(itemSubGroupId ? { itemSubGroupId } : { itemSubGroupId: '__NONE__' }),
        goodsService: {
          codeValue: {
            contains: 'Goods',
            mode: 'insensitive',
          },
        },
      },
    };
    this.cdr.markForCheck();
  }

  rebuildPartStorePayload(locationId: string | null): void {
    this.partStorePayload = {
      sortBy: 'storeName',
      sortOrder: 'asc',
      select: { id: true, storeName: true },
      filters: locationId ? { locationId } : { locationId: '__NONE__' },
    };
    this.cdr.markForCheck();
  }

  onPartItemGroupSelect(option: any): void {
    const groupId = option?.id ?? null;
    this.partForm.patchValue({
      itemGroupId: groupId,
      itemGroupOption: option ? { id: option.id, nameCode: option.nameCode || option.name || '' } : null,
      itemSubGroupId: null,
      itemSubGroupOption: null,
      itemId: null,
      itemOption: null,
    });
    this.rebuildPartItemSubGroupPayload(groupId);
    this.rebuildPartItemPayload(null);
    this.cdr.markForCheck();
  }

  onPartItemSubGroupSelect(option: any): void {
    const subGroupId = option?.id ?? null;
    this.partForm.patchValue({
      itemSubGroupId: subGroupId,
      itemSubGroupOption: option ? { id: option.id, nameCode: option.nameCode || option.name || '' } : null,
      itemId: null,
      itemOption: null,
    });
    this.rebuildPartItemPayload(subGroupId);
    this.cdr.markForCheck();
  }

  onPartItemSelect(option: any): void {
    if (!option) {
      this.partForm.patchValue({ itemId: null, itemOption: null, availableQty: 0 });
      this.cdr.markForCheck();
      return;
    }
    const selectedId = option.id;
    const selectedName = option.nameCode || option.itemName || option.name || 'Item';
    this.partForm.patchValue({
      itemId: selectedId,
      itemOption: { id: selectedId, nameCode: selectedName },
    });

    const isDuplicate = this.partsArray.controls.some((ctrl, idx) => {
      return idx !== this.editingPartIndex && ctrl.get('itemId')?.value === selectedId;
    });

    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t(
          'errorMessages.duplicateItemInList',
          `Duplicate item "${selectedName}" is not allowed in parts list. Each item must be unique.`
        )
      );
    }
    this.fetchOnHandAvailableQty();
    this.cdr.markForCheck();
  }

  onPartLocationSelect(option: any): void {
    const locId = option?.id ?? null;
    this.partForm.patchValue({
      locationId: locId,
      locationOption: option ? { id: option.id, nameCode: option.nameCode || option.locationName || '' } : null,
      storeId: null,
      storeOption: null,
      stockStatusId: null,
      stockStatusOption: null,
      inventoryStatusId: null,
      inventoryStatusOption: null,
    });

    if (locId) {
      this.partForm.get('storeId')?.enable();
      this.partForm.get('stockStatusId')?.enable();
      this.partForm.get('inventoryStatusId')?.enable();
      this.rebuildPartStorePayload(locId);
    } else {
      this.partForm.get('storeId')?.disable();
      this.partForm.get('stockStatusId')?.disable();
      this.partForm.get('inventoryStatusId')?.disable();
      this.rebuildPartStorePayload(null);
    }
    this.fetchOnHandAvailableQty();
    this.cdr.markForCheck();
  }

  onPartStoreSelect(option: any): void {
    this.partForm.patchValue({
      storeId: option?.id ?? null,
      storeOption: option ? { id: option.id, storeName: option.storeName || option.nameCode || '' } : null,
    });
    this.fetchOnHandAvailableQty();
    this.cdr.markForCheck();
  }

  onPartStockStatusSelect(option: any): void {
    this.partForm.patchValue({
      stockStatusId: option?.id ?? null,
      stockStatusOption: option ? { id: option.id, nameCode: option.nameCode || option.name || '' } : null,
      stockStatus: option ? { nameCode: option.nameCode || option.name || '' } : null,
    });
    this.fetchOnHandAvailableQty();
    this.cdr.markForCheck();
  }

  onPartInventoryStatusSelect(option: any): void {
    this.partForm.patchValue({
      inventoryStatusId: option?.id ?? null,
      inventoryStatusOption: option ? { id: option.id, nameCode: option.nameCode || option.name || '' } : null,
      inventoryStatus: option ? { nameCode: option.nameCode || option.name || '' } : null,
    });
    this.fetchOnHandAvailableQty();
    this.cdr.markForCheck();
  }

  savePart(): void {
    if (this.isViewMode) return;
    this.partForm.markAllAsTouched();
    if (this.partForm.get('itemId')?.invalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.itemRequired', 'Item is required in parts.')
      );
      return;
    }
    if (this.partForm.get('qty')?.invalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.qtyRequired', 'Qty is required and must be at least 1.')
      );
      return;
    }

    if (this.partForm.get('sourceType')?.value === 'STORE') {
      if (this.partForm.get('locationId')?.invalid || !this.partForm.get('locationId')?.value) {
        this.utilityService.showWarn(
          this.t('errorMessages.locationRequired', 'Location is required in parts.')
        );
        return;
      }
      if (this.partForm.get('storeId')?.invalid || !this.partForm.get('storeId')?.value) {
        this.utilityService.showWarn(
          this.t('errorMessages.storeRequired', 'Store is required in parts.')
        );
        return;
      }
      if (this.partForm.get('stockStatusId')?.invalid || !this.partForm.get('stockStatusId')?.value) {
        this.utilityService.showWarn(
          this.t('errorMessages.stockStatusRequired', 'Stock Status is required in parts.')
        );
        return;
      }
      if (this.partForm.get('inventoryStatusId')?.invalid || !this.partForm.get('inventoryStatusId')?.value) {
        this.utilityService.showWarn(
          this.t('errorMessages.inventoryStatusRequired', 'Inventory Status is required in parts.')
        );
        return;
      }
    }

    const raw = this.partForm.getRawValue();
    const itemId = raw.itemId;

    const isDuplicate = this.partsArray.controls.some((ctrl, idx) => {
      return idx !== this.editingPartIndex && ctrl.get('itemId')?.value === itemId;
    });

    if (isDuplicate) {
      const itemName = raw.itemOption?.nameCode || 'Item';
      this.utilityService.showWarn(
        this.t(
          'errorMessages.duplicateItemInList',
          `Duplicate item "${itemName}" is not allowed in parts list. Each item must be unique.`
        )
      );
      return;
    }

    const rowGroup = this.buildPartRow(raw);

    if (this.editingPartIndex !== null) {
      this.partsArray.setControl(this.editingPartIndex, rowGroup);
      this.editingPartIndex = null;
    } else {
      this.partsArray.push(rowGroup);
    }

    this.resetPartForm();
    this.syncPartsTableData();
  }

  editPart(index: number): void {
    if (this.isViewMode) return;
    const row = this.partsArray.at(index) as FormGroup;
    if (!row) return;
    this.editingPartIndex = index;
    this.isPartFormCollapsed = false;
    const raw = row.getRawValue();

    const locId = raw.locationId || null;
    if (locId) {
      this.partForm.get('storeId')?.enable();
      this.partForm.get('stockStatusId')?.enable();
      this.partForm.get('inventoryStatusId')?.enable();
      this.rebuildPartStorePayload(locId);
    } else {
      this.partForm.get('storeId')?.disable();
      this.partForm.get('stockStatusId')?.disable();
      this.partForm.get('inventoryStatusId')?.disable();
      this.rebuildPartStorePayload(null);
    }

    this.rebuildPartItemSubGroupPayload(raw.itemGroupId || this.defaultItemGroupId);
    this.rebuildPartItemPayload(raw.itemSubGroupId);

    this.partForm.patchValue({
      sourceType: raw.sourceType || 'STORE',
      unitRate: raw.unitRate ?? 0,
      taxableAmount: raw.taxableAmount ?? 0,
      gstPercentage: raw.gstPercentage ?? 0,
      gstAmount: raw.gstAmount ?? 0,
      totalAmount: raw.totalAmount ?? 0,
      itemGroupId: raw.itemGroupId || this.defaultItemGroupId,
      itemSubGroupId: raw.itemSubGroupId,
      itemId: raw.itemId,
      locationId: raw.locationId,
      storeId: raw.storeId,
      stockStatusId: raw.stockStatusId,
      inventoryStatusId: raw.inventoryStatusId,
      availableQty: raw.availableQty ?? 0,
      issueQty: raw.issueQty ?? 0,
      qty: raw.qty,
      oldPartsReturnRequired: raw.oldPartsReturnRequired ?? true,
      itemGroupOption: raw.itemGroupOption || null,
      itemSubGroupOption: raw.itemSubGroupOption || null,
      itemOption: raw.itemOption || null,
      locationOption: raw.locationOption || null,
      storeOption: raw.storeOption || null,
      stockStatusOption: raw.stockStatusOption || null,
      inventoryStatusOption: raw.inventoryStatusOption || null,
      stockStatus: raw.stockStatus || (raw.stockStatusOption ? { nameCode: raw.stockStatusOption.nameCode } : null),
      inventoryStatus: raw.inventoryStatus || (raw.inventoryStatusOption ? { nameCode: raw.inventoryStatusOption.nameCode } : null),
    });
    if (raw.sourceType === 'STORE') {
      this.partForm.get('locationId')?.setValidators(Validators.required);
      this.partForm.get('storeId')?.setValidators(Validators.required);
      this.partForm.get('stockStatusId')?.setValidators(Validators.required);
      this.partForm.get('inventoryStatusId')?.setValidators(Validators.required);
      this.fetchOnHandAvailableQty();
    } else {
      this.partForm.get('locationId')?.clearValidators();
      this.partForm.get('storeId')?.clearValidators();
      this.partForm.get('stockStatusId')?.clearValidators();
      this.partForm.get('inventoryStatusId')?.clearValidators();
      this.updatePartTotalAmount();
    }
    this.partForm.get('locationId')?.updateValueAndValidity();
    this.partForm.get('storeId')?.updateValueAndValidity();
    this.partForm.get('stockStatusId')?.updateValueAndValidity();
    this.partForm.get('inventoryStatusId')?.updateValueAndValidity();
    this.cdr.markForCheck();
  }

  cancelPartEdit(): void {
    this.editingPartIndex = null;
    this.resetPartForm();
  }

  clearPartForm(): void {
    this.editingPartIndex = null;
    this.resetPartForm();
  }

  removePart(index: number): void {
    if (this.isViewMode) return;
    this.partsArray.removeAt(index);
    if (this.editingPartIndex === index) {
      this.cancelPartEdit();
    } else if (this.editingPartIndex !== null && this.editingPartIndex > index) {
      this.editingPartIndex--;
    }
    this.syncPartsTableData();
  }

  resetPartForm(): void {
    this.partForm?.reset({
      sourceType: 'STORE',
      unitRate: 0,
      taxableAmount: 0,
      gstPercentage: 0,
      gstAmount: 0,
      totalAmount: 0,
      itemGroupId: this.defaultItemGroupId,
      itemSubGroupId: null,
      itemId: null,
      locationId: null,
      storeId: null,
      stockStatusId: null,
      inventoryStatusId: null,
      availableQty: 0,
      issueQty: 0,
      qty: null,
      oldPartsReturnRequired: true,
      itemGroupOption: null,
      itemSubGroupOption: null,
      itemOption: null,
      locationOption: null,
      storeOption: null,
      stockStatusOption: null,
      inventoryStatusOption: null,
      stockStatus: null,
      inventoryStatus: null,
    });
    this.partForm?.get('storeId')?.disable();
    this.partForm?.get('stockStatusId')?.disable();
    this.partForm?.get('inventoryStatusId')?.disable();
    this.partForm?.get('locationId')?.setValidators(Validators.required);
    this.partForm?.get('storeId')?.setValidators(Validators.required);
    this.partForm?.get('stockStatusId')?.setValidators(Validators.required);
    this.partForm?.get('inventoryStatusId')?.setValidators(Validators.required);
    this.partForm?.get('locationId')?.updateValueAndValidity();
    this.partForm?.get('storeId')?.updateValueAndValidity();
    this.partForm?.get('stockStatusId')?.updateValueAndValidity();
    this.partForm?.get('inventoryStatusId')?.updateValueAndValidity();
    this.rebuildPartStorePayload(null);
    this.rebuildPartItemPayload(null);
    this.cdr.markForCheck();
  }

  // ─── Trip sheet select → auto-fill readonly fields ────────────────────────
  onTripSheetSelect(option: any): void {
    console.log('onTripSheetSelect option:', option);
    if (!option) {
      this.form.patchValue({
        tripSheetId: null,
        tripsheetNo: '',
        vehicleNumber: '',
        vehicleId: null,
        tripId: null,
        tripNumber: '',
        tripStatus: '',
        driverId: null,
        driverName: '',
        driverMobile: '',
        fleetTrafficName: '',
        fleetSupervisorName: '',
        currentGPSLocation: '',
      });
      if (this.form.get('paidByDriver')?.value === true) {
        this.form.patchValue({ tripAdvRequestNo: '', tripAdvStatus: '' });
      }
      this.tripSheetSelectedData = null;
      this.cdr.markForCheck();
      return;
    }

    this.tripSheetSelectedData = option;

    this.form.patchValue({
      tripSheetId: option.id,
      tripsheetNo: option.tripSheetNumber || '',
      vehicleNumber: option.vehicle?.vehicleNumber || option.vehicleNumber || '',
      vehicleId: option.vehicleId || option.vehicle?.id || null,
      tripId: option.tripId || null,
      tripNumber: option.tripNumber || '',
      tripStatus: option.tripStatus || '',
      driverId: option.driver?.id || null,
      driverName: option.driver?.nameCode || '',
      driverMobile: option.driver?.mobile || '',
      fleetTrafficName: option.vehicle?.fleetTraffic?.fleetTrafficName || '',
      fleetSupervisorName: option.fleetSupervisor?.nameCode || option.vehicle?.fleetTraffic?.fleetSupervisor?.nameCode || '',
      currentGPSLocation: option.vehicle?.gpsLastLocation || '',
    });
    this.cdr.markForCheck();
  }

  // ─── Vehicle select (when tripsheet is not required) ──────────────────────
  onVehicleSelect(option: any): void {
    console.log('onVehicleSelect option:', option);
    if (!option) {
      this.form.patchValue({
        vehicleNumber: '',
        vehicleId: null,
        tripSheetId: null,
        tripsheetNo: '',
        tripId: null,
        tripNumber: '',
        tripStatus: '',
        driverId: null,
        driverName: '',
        driverMobile: '',
        fleetTrafficName: '',
        fleetSupervisorName: '',
        currentGPSLocation: '',
      });
      if (this.form.get('paidByDriver')?.value === true) {
        this.form.patchValue({ tripAdvRequestNo: '', tripAdvStatus: '' });
      }
      this.vehicleSelectedData = null;
      this.cdr.markForCheck();
      return;
    }

    const driverNameStr = option.currentDriverName || option.currentDriverCode || '';
    const supervisorNameStr =
      typeof option.fleetSupervisor === 'object'
        ? option.fleetSupervisor?.nameCode || option.fleetSupervisor?.name || ''
        : option.fleetSupervisor || '';

    this.vehicleSelectedData = option;

    this.form.patchValue({
      vehicleId: option.id,
      vehicleNumber: option.vehicleNumber || '',
      tripSheetId: null,
      tripsheetNo: '',
      tripId: null,
      tripNumber: '',
      tripStatus: '',
      driverId: option.currentDriverId || null,
      driverName: driverNameStr,
      driverMobile: option.currentDriverMobile || '',
      fleetTrafficName: option.fleetTraffic?.fleetTrafficName || '',
      fleetSupervisorName: supervisorNameStr,
      currentGPSLocation: option.gpsLastLocation || '',
    });
    this.cdr.markForCheck();
  }

  onNearestCitySelect(option: any): void {
    if (!option) {
      this.form.patchValue({ nearestBranch: '' });
      this.cdr.markForCheck();
      return;
    }
    const branchName = option.clientWiseCity?.[0]?.hub?.nameCode || '';
    this.form.patchValue({ nearestBranch: branchName });
    this.cdr.markForCheck();
  }

  // ─── WorkGroup → WorkItem dependency ─────────────────────────────────────
  onWorkGroupSelect(option: any): void {
    this.form.patchValue({ workItemId: null });
    this.workItemSelectedData = null;
    const workSubGroupId = option?.id ?? null;
    this.rebuildWorkItemPayload(workSubGroupId);
  }

  private rebuildWorkItemPayload(workSubGroupId: any): void {
    this.workItemPayload = {
      page: 0,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: { id: true, nameCode: true, itemId: true, workSubGroupId: true },
      ...(workSubGroupId ? { filters: { workSubGroupId } } : {}),
    };
    this.cdr.markForCheck();
  }

  // ─── Files change ─────────────────────────────────────────────────────────
  onFilesChange(files: any[]): void {
    this.uploadedFiles = files;
    this.form.get('attachments')?.setValue(files);
  }

  // ─── Location Search Methods ──────────────────────────────────────────────
  searchLocation(event: any): void {
    const query = event?.query ?? '';
    this.locationSearchSubject.next(query);
  }

  selectLocation(event: any): void {
    const selectedItem = event?.value || event;
    const formattedAddress = selectedItem?.formattedAddress ?? '';
    const lat = selectedItem?.location?.lat ?? null;
    const lng = selectedItem?.location?.lng ?? null;

    this.form.patchValue({
      ormPlace: formattedAddress,
      lat: lat,
      lng: lng
    });
  }

  private getFormValidationErrorMessage(): string {
    if (this.ORM_TRIPSHEET_REQUIRED && this.form.get('tripSheetId')?.invalid) {
      return this.t('errorMessages.vehicleRequired', 'Vehicle is required.');
    }
    if (!this.ORM_TRIPSHEET_REQUIRED && this.form.get('vehicleId')?.invalid) {
      return this.t('errorMessages.vehicleRequired', 'Vehicle is required.');
    }
    if (this.form.get('maintenanceSupervisorId')?.invalid) {
      return this.t('errorMessages.maintenanceSupervisorRequired', 'Maintenance Supervisor is required.');
    }
    if (this.form.get('ormDate')?.invalid) {
      return this.t('errorMessages.ormDateRequired', 'ORM Date is required.');
    }
    if (this.form.get('ormTypeId')?.invalid) {
      return this.t('errorMessages.ormTypeRequired', 'ORM Type is required.');
    }
    if (this.form.get('ormPlace')?.invalid) {
      return this.t('errorMessages.ormPlaceRequired', 'ORM Location is required.');
    }
    if (this.form.get('workGroupId')?.invalid) {
      return this.t('errorMessages.workGroupRequired', 'Work Group is required.');
    }
    if (this.form.get('ormNatureId')?.invalid) {
      return this.t('errorMessages.ormNatureRequired', 'ORM Nature is required.');
    }
    if (this.form.get('approxAmount')?.invalid) {
      return this.t('errorMessages.approxAmountRequired', 'Requested Amount is required.');
    }
    if (this.form.get('paidByDriver')?.invalid) {
      return this.t('errorMessages.paidByDriverRequired', 'Paid by Driver selection is required.');
    }
    if (this.form.get('paidByDriver')?.value === false) {
      const isVendorRegister = this.form.get('registeredVendor')?.value;
      if (isVendorRegister === true && this.form.get('paidToVendorId')?.invalid) {
        return this.t('errorMessages.vendorRequired', 'Vendor is required.');
      }
      if (isVendorRegister === false) {
        if (this.form.get('vendorName')?.invalid) {
          return this.t('errorMessages.vendorNameRequired', 'Vendor Name is required.');
        }
        if (this.form.get('vendorAddress')?.invalid) {
          return this.t('errorMessages.vendorAddressRequired', 'Vendor Address is required.');
        }
        if (this.form.get('vendorContactNo')?.invalid) {
          return this.t('errorMessages.vendorContactNoRequired', 'Vendor Contact No is required.');
        }
      }
      if (this.form.get('paidAmount')?.invalid) {
        return this.t('errorMessages.paidAmountRequired', 'Paid Amount is required.');
      }
    }
    for (let i = 0; i < this.partsArray.length; i++) {
      const partCtrl = this.partsArray.at(i) as FormGroup;
      if (partCtrl.get('itemId')?.invalid) {
        return this.t('errorMessages.itemRequired', `Item is required in parts row #${i + 1}.`);
      }
      if (partCtrl.get('qty')?.invalid) {
        return this.t('errorMessages.qtyRequired', `Qty is required in parts row #${i + 1}.`);
      }
      if (partCtrl.get('sourceType')?.value === 'STORE') {
        if (partCtrl.get('locationId')?.invalid) {
          return this.t('errorMessages.locationRequired', `Location is required in parts row #${i + 1}.`);
        }
        if (partCtrl.get('storeId')?.invalid) {
          return this.t('errorMessages.storeRequired', `Store is required in parts row #${i + 1}.`);
        }
        if (partCtrl.get('stockStatusId')?.invalid) {
          return this.t('errorMessages.stockStatusRequired', `Stock Status is required in parts row #${i + 1}.`);
        }
        if (partCtrl.get('inventoryStatusId')?.invalid) {
          return this.t('errorMessages.inventoryStatusRequired', `Inventory Status is required in parts row #${i + 1}.`);
        }
      }
    }
    return this.t('errorMessages.invalidForm', 'Please fix validation errors before submitting.');
  }

  // ─── Save / Submit ───────────────────────────────────────────────────────────────
  onSubmit(isSubmitAction = false): void {
    if (this.isViewMode || this.isSubmitting) return;

    if (this.partForm && this.partForm.get('itemId')?.value) {
      this.utilityService.showWarn(
        this.t(
          'errorMessages.unsavedPartInForm',
          'You have an unsaved part in the form. Please click Add Part/Update Part or clear the fields before submitting.'
        )
      );
      return;
    }

    // Duplicate check across all rows
    const seen = new Set<string>();
    for (let i = 0; i < this.partsArray.length; i++) {
      const itemId = this.partsArray.at(i)?.get('itemId')?.value;
      if (itemId) {
        if (seen.has(itemId)) {
          const itemOpt = this.partsArray.at(i)?.get('itemOption')?.value;
          const itemName = itemOpt?.nameCode || 'Item';
          this.utilityService.showWarn(
            this.t(
              'errorMessages.duplicateItemInList',
              `Duplicate item "${itemName}" is not allowed in parts list. Each item must be unique.`
            )
          );
          return;
        }
        seen.add(itemId);
      }
    }

    // Mark everything touched to trigger validation UI
    this.form.markAllAsTouched();
    this.partsArray.controls.forEach((g) => (g as FormGroup).markAllAsTouched());

    if (this.form.invalid) {
      const errorMsg = this.getFormValidationErrorMessage();
      this.utilityService.showWarn(errorMsg);
      return;
    }

    this.isSubmitting = true;
    const rawValue = this.form.getRawValue();
    const { attachments, ...restPayload } = rawValue;

    const isPaidByDriver = !!restPayload.paidByDriver;

    // Build final payload
    const payload: any = {
      ...restPayload,
      tripSheetId: this.ORM_TRIPSHEET_REQUIRED ? restPayload.tripSheetId : null,
      vehicleId: restPayload.vehicleId || null,
      tripId: this.ORM_TRIPSHEET_REQUIRED ? (restPayload.tripId || null) : null,
      driverMobile: restPayload.driverMobile || '',
      tripStatus: this.ORM_TRIPSHEET_REQUIRED ? (restPayload.tripStatus || '') : '',
      nearestBranch: restPayload.nearestBranch || '',
      fleetSupervisor: restPayload.fleetSupervisorName || restPayload.fleetSupervisor || '',
      gpsLocation: restPayload.currentGPSLocation || restPayload.gpsLocation || '',
      approvedAmount: restPayload.approvedAmount != null ? Number(restPayload.approvedAmount) : 0,
      paidByDriver: isPaidByDriver,
      submit: isSubmitAction,
      parts: (restPayload.parts || []).map((p: any) => {
        const isNonStore = this.isNonStoreType(p.sourceType);
        const qty = Number(p.qty || 0);
        const unitRate = Number(p.unitRate || 0);
        const gstPercentage = Number(p.gstPercentage || 0);
        const taxableAmount = p.taxableAmount != null
          ? Number(p.taxableAmount)
          : Math.round(qty * unitRate * 100) / 100;
        const gstAmount = p.gstAmount != null
          ? Number(p.gstAmount)
          : Math.round(taxableAmount * (gstPercentage / 100) * 100) / 100;
        const totalAmount = p.totalAmount != null
          ? Number(p.totalAmount)
          : Math.round((taxableAmount + gstAmount) * 100) / 100;

        return {
          sourceType: p.sourceType || 'STORE',
          itemGroupId: p.itemGroupId || null,
          itemSubGroupId: p.itemSubGroupId || null,
          itemId: p.itemId,
          qty,
          availableQty: isNonStore ? 0 : Number(p.availableQty ?? 0),
          issueQty: Number(p.issueQty ?? 0),
          unitRate: isNonStore ? unitRate : 0,
          taxableAmount: isNonStore ? taxableAmount : 0,
          gstPercentage: isNonStore ? gstPercentage : 0,
          gstAmount: isNonStore ? gstAmount : 0,
          totalAmount: isNonStore ? totalAmount : 0,
          oldPartsReturnRequired: !!p.oldPartsReturnRequired,
          locationId: isNonStore ? null : (p.locationId || null),
          storeId: isNonStore ? null : (p.storeId || null),
          stockStatusId: isNonStore ? null : (p.stockStatusId || null),
          inventoryStatusId: isNonStore ? null : (p.inventoryStatusId || null),
        };
      }),
    };

    if (isPaidByDriver) {
      payload.registeredVendor = false;
      payload.paidToVendorId = null;
      payload.vendorName = null;
      payload.vendorAddress = null;
      payload.vendorContactNo = null;
      payload.vendorEmail = null;
      payload.paidAmount = null;
    } else {
      const isRegistered = !!restPayload.registeredVendor;
      payload.registeredVendor = isRegistered;
      payload.paidAmount = restPayload.paidAmount != null ? Number(restPayload.paidAmount) : null;
      if (isRegistered) {
        payload.paidToVendorId = restPayload.paidToVendorId || null;
        payload.vendorName = null;
        payload.vendorAddress = null;
        payload.vendorContactNo = null;
        payload.vendorEmail = null;
      } else {
        payload.paidToVendorId = null;
        payload.vendorName = restPayload.vendorName || '';
        payload.vendorAddress = restPayload.vendorAddress || '';
        payload.vendorContactNo = restPayload.vendorContactNo || '';
        payload.vendorEmail = restPayload.vendorEmail || '';
      }
    }

    // Remove redundant keys so only registeredVendor and vendorContactNo are sent
    delete payload.vendorPhone;
    delete payload.isVendorRegister;

    // Check for new files with originalFile
    const newFiles = (this.uploadedFiles || []).filter(
      (f: any) => f && f.originalFile instanceof File
    );

    if (newFiles.length > 0) {
      // Build FormData
      const formData = new FormData();
      formData.append('data', JSON.stringify(payload));
      newFiles.forEach((item: any) => {
        const uniqueId = item.id;
        const fileName =
          item.originalFile instanceof File
            ? item.originalFile.name
            : (item.name || 'unnamed_blob');
        const updatedFileName = `${uniqueId}_${fileName}`;
        const meta = {
          ...item,
          uniqueId
        };
        formData.append('files', item.originalFile, updatedFileName);
        formData.append('filesMeta', JSON.stringify(meta));
      });
      this.sendRequest(formData);
    } else {
      this.sendRequest(payload);
    }
  }

  private sendRequest(payload: any): void {
    const request$ = this.isEditMode && this.recordId
      ? this.fleetService.updateOrm(this.recordId, payload)
      : this.fleetService.addOrm(payload);

    request$.subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        this.utilityService.showSuccess(
          res?.message ||
          res?.data?.message ||
          this.t('info.jobSheetSubmitted', 'ORM saved successfully.')
        );
        this.router.navigate(['/fleet-maintenance/orm']);
      },
      error: (err: any) => {
        this.isSubmitting = false;
        this.utilityService.showError(
          err?.error?.message ||
          this.t('errorMessages.invalidForm', 'Failed to save ORM.')
        );
        this.cdr.markForCheck();
      },
    });
  }

  onCancel(): void {
    this.router.navigate(['/fleet-maintenance/orm']);
  }

  // ─── Template helpers ─────────────────────────────────────────────────────
  isFieldInvalid(controlName: string): boolean {
    const ctrl = this.form.get(controlName);
    return !!(ctrl && ctrl.invalid && ctrl.touched);
  }

  // ─── Chat Subsystem Handlers ──────────────────────────────────────────────
  private initChatSession(): void {
    let userId = '';
    let userName = '';
    let userRole = '';

    try {
      const userDataRaw = sessionStorage.getItem('userData') || localStorage.getItem('userData');
      if (userDataRaw) {
        const userData = JSON.parse(userDataRaw);
        userId = userData.id || userData.userId || userData._id || '';
        userName = userData.name || userData.username || userData.fullName || '';
        userRole = userData.roleName || userData.role || '';
      }
    } catch {}

    if (!userRole) {
      try {
        const roleDataRaw = sessionStorage.getItem('selectedRole') || localStorage.getItem('selectedRole');
        if (roleDataRaw) {
          const roleData = JSON.parse(roleDataRaw);
          userRole = roleData.role || roleData.roleName || roleData.name || '';
        }
      } catch {}
    }

    if (!userId || !userName || !userRole) {
      try {
        const loginInfoRaw = localStorage.getItem('loginInfo');
        if (loginInfoRaw) {
          const loginInfo = JSON.parse(loginInfoRaw);
          if (!userId) userId = loginInfo.userId || loginInfo.userData?.id || '';
          if (!userName) userName = loginInfo.name || loginInfo.userData?.name || '';
          if (!userRole) userRole = loginInfo.role || loginInfo.roleName || loginInfo.userData?.role || '';
        }
      } catch {}
    }

    this.chatCurrentUser = {
      id: userId || 'current_user',
      name: userName || 'You',
      role: userRole || 'Operator'
    };

    // Clean initial state with no mock/default messages
    this.chatMessages = [];
  }

  loadChatHistory(id?: string | null, resetUnread = false): void {
    const targetId = id || this.recordId || this.ormId;
    if (!targetId || this.isChatLoading) return;

    this.isChatLoading = true;
    this.fleetService.getOrmRemarkHistory(targetId).subscribe({
      next: (res: any) => {
        this.isChatLoading = false;
        this.hasLoadedChatHistory = true;
        const rawList = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data?.history)
          ? res.data.history
          : Array.isArray(res?.data?.remarks)
          ? res.data.remarks
          : Array.isArray(res)
          ? res
          : [];

        const currentUserId = String(this.chatCurrentUser.id || '').trim().toLowerCase();
        const currentUserName = (this.chatCurrentUser.name || '').trim().toLowerCase();

        const historyMessages: ChatMessage[] = [];
        rawList
          .filter((item: any) =>
            item && (
              item.remark ||
              item.remarks ||
              item.message ||
              item.content ||
              (Array.isArray(item.attachments) && item.attachments.length > 0) ||
              (Array.isArray(item.files) && item.files.length > 0) ||
              (Array.isArray(item.documents) && item.documents.length > 0) ||
              item.attachment ||
              item.file ||
              item.fileMeta ||
              item.signedUrl ||
              item.mediaUrl
            )
          )
          .forEach((item: any, idx: number) => {
            const rawSenderId = item.createdById || item.userId || item.senderId || (typeof item.createdBy === 'object' ? item.createdBy?.id : null);
            const senderIdStr = rawSenderId != null ? String(rawSenderId).trim() : '';

            // Extract sender name and role from API response (createdBy, createdByRole)
            const senderName = typeof item.createdBy === 'string' && item.createdBy.trim()
              ? item.createdBy.trim()
              : (item.createdBy?.name || item.createdBy?.nameCode || item.createdByName || item.senderName || item.userName || item.user?.name || '');

            const senderRole = typeof item.createdByRole === 'string' && item.createdByRole.trim()
              ? item.createdByRole.trim()
              : (item.roleName || item.role || item.senderRole || item.createdBy?.roleName || '');

            const isOutgoing = (currentUserId && senderIdStr && currentUserId === senderIdStr.toLowerCase()) ||
                               (currentUserName && senderName && currentUserName === senderName.toLowerCase()) ||
                               Boolean(item.isOutgoing);

            const content = item.remark || item.remarks || item.message || item.content || '';
            const timestamp = item.createdAt || item.createdDate || item.timestamp || item.date || item.updatedAt || new Date();

            const rawFiles = Array.isArray(item.attachments)
              ? item.attachments
              : Array.isArray(item.files)
              ? item.files
              : Array.isArray(item.documents)
              ? item.documents
              : (item.attachment || item.file || item.fileMeta) ? [item.attachment || item.file || item.fileMeta] : [];

            if (rawFiles.length > 0) {
              rawFiles.forEach((f: any, fIdx: number) => {
                let fileName = f.fileName || f.name || f.originalName || f.documentName || undefined;
                const fileSize = f.fileSize || f.size || undefined;

                if (!fileName && f.attachmentUrl) {
                  const parts = f.attachmentUrl.split('/');
                  fileName = parts[parts.length - 1];
                } else if (!fileName && f.signedUrl) {
                  try {
                    const urlObj = new URL(f.signedUrl);
                    const pathParts = urlObj.pathname.split('/');
                    fileName = pathParts[pathParts.length - 1];
                  } catch {
                    fileName = f.signedUrl.split('?')[0].split('/').pop();
                  }
                }

                // Prefer signedUrl for viewing/previewing images and videos
                let url = f.signedUrl || f.url || f.mediaUrl || f.fileUrl || f.attachmentUrl || f.filePath || f.documentPath || (typeof f === 'string' ? f : undefined);
                if (url && !url.startsWith('http') && !url.startsWith('blob:') && !url.startsWith('data:')) {
                  url = `${environment.baseUrls.api}${url.replace(/^\//, '')}`;
                }

                // Strip query string when determining file extension from signed URL
                const cleanUrl = (url || f.attachmentUrl || '').split('?')[0];
                const ext = (fileName || cleanUrl || '').split('.').pop()?.toLowerCase() || '';
                const mime = (f.fileType || f.type || f.mimeType || '').toLowerCase();

                let messageType: ChatMessageType = 'file';
                if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext)) {
                  messageType = 'image';
                } else if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'ogg', 'm4v', 'mkv'].includes(ext)) {
                  messageType = 'video';
                } else if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'webm', 'm4a', 'aac', 'flac'].includes(ext)) {
                  messageType = 'audio';
                }

                historyMessages.push({
                  id: f.id || `${item.id || 'hist_' + idx}_att_${fIdx}`,
                  senderId: senderIdStr || (isOutgoing ? this.chatCurrentUser.id : 'support'),
                  senderName: senderName || (isOutgoing ? this.chatCurrentUser.name : 'User'),
                  senderRole: senderRole || (isOutgoing ? this.chatCurrentUser.role : ''),
                  type: messageType,
                  content: fIdx === 0 ? content : '',
                  mediaUrl: url,
                  fileName,
                  fileSize,
                  timestamp: new Date(timestamp),
                  status: 'read' as const,
                  isOutgoing
                });
              });
            } else if (item.signedUrl || item.mediaUrl || item.fileUrl || item.attachmentUrl || item.filePath || item.url) {
              let url = item.signedUrl || item.mediaUrl || item.fileUrl || item.attachmentUrl || item.filePath || item.url;
              if (url && !url.startsWith('http') && !url.startsWith('blob:') && !url.startsWith('data:')) {
                url = `${environment.baseUrls.api}${url.replace(/^\//, '')}`;
              }
              let fileName = item.fileName || item.name || undefined;
              if (!fileName && item.attachmentUrl) {
                fileName = item.attachmentUrl.split('/').pop();
              } else if (!fileName && item.signedUrl) {
                try {
                  fileName = new URL(item.signedUrl).pathname.split('/').pop();
                } catch {
                  fileName = item.signedUrl.split('?')[0].split('/').pop();
                }
              }

              const cleanUrl = (url || item.attachmentUrl || '').split('?')[0];
              const ext = (fileName || cleanUrl || '').split('.').pop()?.toLowerCase() || '';
              let messageType: ChatMessageType = 'file';
              if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext)) {
                messageType = 'image';
              } else if (['mp4', 'webm', 'mov', 'ogg', 'm4v', 'mkv'].includes(ext)) {
                messageType = 'video';
              } else if (['mp3', 'wav', 'ogg', 'webm', 'm4a', 'aac', 'flac'].includes(ext)) {
                messageType = 'audio';
              }

              historyMessages.push({
                id: item.id || item._id || `hist_${idx}_${new Date(timestamp).getTime()}`,
                senderId: senderIdStr || (isOutgoing ? this.chatCurrentUser.id : 'support'),
                senderName: senderName || (isOutgoing ? this.chatCurrentUser.name : 'User'),
                senderRole: senderRole || (isOutgoing ? this.chatCurrentUser.role : ''),
                type: messageType,
                content,
                mediaUrl: url,
                fileName,
                timestamp: new Date(timestamp),
                status: 'read' as const,
                isOutgoing
              });
            } else {
              historyMessages.push({
                id: item.id || item._id || `hist_${idx}_${new Date(timestamp).getTime()}`,
                senderId: senderIdStr || (isOutgoing ? this.chatCurrentUser.id : 'support'),
                senderName: senderName || (isOutgoing ? this.chatCurrentUser.name : 'User'),
                senderRole: senderRole || (isOutgoing ? this.chatCurrentUser.role : ''),
                type: 'text',
                content,
                timestamp: new Date(timestamp),
                status: 'read' as const,
                isOutgoing
              });
            }
          });

        // Sort chronologically ascending (oldest first, newest last) so chat history flows naturally downwards
        historyMessages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

        // Preserve any pending local messages not yet returned by backend
        const pendingMessages = this.chatMessages.filter(m => m.status === 'sending' || m.status === 'error');

        this.chatMessages = [...historyMessages, ...pendingMessages];

        if (resetUnread || this.isChatOpen) {
          this.chatUnreadCount = 0;
        } else if (historyMessages.length > 0) {
          this.chatUnreadCount = historyMessages.filter(m => !m.isOutgoing).length;
        }

        this.cdr.markForCheck();
      },
      error: () => {
        this.isChatLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  onChatSendMessage(event: ChatSendEvent): void {
    const fileObj: File | Blob | undefined = event.file || event.blob;
    const hasFile = !!fileObj;
    const remarkText = (event.content || '').trim();
    if (!remarkText && !hasFile) return;

    const targetId = this.recordId || this.ormId;
    const msgId = 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);

    let fileToUpload: File | undefined = undefined;
    let uniqueId = '';
    let updatedFileName = '';
    let rawFileName = '';

    if (hasFile && fileObj) {
      // Follow the exact file-upload common component pattern: generateId()
      uniqueId = Date.now().toString(36) + Math.random().toString(36).substr(2);
      rawFileName = event.fileName || (fileObj instanceof File ? fileObj.name : (event.type === 'audio' ? `voice_note_${Date.now()}.webm` : `file_${Date.now()}`));
      updatedFileName = `${uniqueId}_${rawFileName}`;

      fileToUpload = fileObj instanceof File
        ? fileObj
        : new File([fileObj], updatedFileName, {
            type: fileObj.type || (event.type === 'audio' ? 'audio/webm' : 'application/octet-stream')
          });
    }

    const newMsg: ChatMessage = {
      id: msgId,
      senderId: this.chatCurrentUser.id,
      senderName: this.chatCurrentUser.name,
      senderRole: this.chatCurrentUser.role,
      type: event.type || (hasFile ? 'file' : 'text'),
      content: remarkText || rawFileName,
      mediaUrl: event.mediaUrl,
      fileName: rawFileName || undefined,
      fileSize: event.fileSize || (fileToUpload ? fileToUpload.size : (fileObj ? (fileObj as any).size : undefined)),
      duration: event.duration,
      timestamp: new Date(),
      status: 'sending',
      isOutgoing: true,
      file: fileToUpload || event.file,
      blob: event.blob,
      metadata: {
        ['file']: fileToUpload || event.file,
        ['blob']: event.blob,
        ['uniqueId']: uniqueId,
        ['rawFileName']: rawFileName,
        ['fileName']: updatedFileName
      }
    };

    this.chatMessages = [...this.chatMessages, newMsg];
    this.cdr.markForCheck();

    if (!targetId) {
      this.updateChatMessageStatus(msgId, 'error');
      this.utilityService.showWarn(
        this.t('errorMessages.saveRecordFirst', 'Please save or submit the ORM record before sending remarks.')
      );
      this.cdr.markForCheck();
      return;
    }

    let payload: any;

    if (hasFile && fileToUpload) {
      // Build FormData with data, files, and filesMeta matching project pattern
      const formData = new FormData();
      const remarkContent = remarkText || rawFileName || 'Attachment';
      formData.append('data', JSON.stringify({ remark: remarkContent }));

      const objectUrl = event.mediaUrl || (typeof URL !== 'undefined' && fileObj ? URL.createObjectURL(fileObj) : '');

      const meta = {
        id: uniqueId,
        name: rawFileName,
        size: fileObj.size,
        type: fileObj.type || (event.type === 'audio' ? 'audio/webm' : 'application/octet-stream'),
        lastModified: (fileObj as any)?.lastModified || Date.now(),
        objectURL: objectUrl,
        originalFile: {},
        documentType: 'ORM',
        documentNumber: '',
        description: remarkText || '',
        uniqueId: uniqueId
      };

      formData.append('files', fileToUpload, updatedFileName);
      formData.append('filesMeta', JSON.stringify(meta));
      payload = formData;
    } else {
      payload = {
        remark: remarkText
      };
    }

    this.fleetService.updateOrmRemark(targetId, payload).subscribe({
      next: () => {
        this.updateChatMessageStatus(msgId, 'sent');
        setTimeout(() => {
          this.updateChatMessageStatus(msgId, 'delivered');
        }, 600);
        setTimeout(() => {
          this.loadChatHistory(targetId, true);
        }, 1000);
      },
      error: (err: any) => {
        this.updateChatMessageStatus(msgId, 'error');
        const errMsg = err?.error?.message || err?.message || this.t('errorMessages.failedToSendRemark', 'Failed to send remark.');
        this.utilityService.showError(errMsg);
        this.cdr.markForCheck();
      }
    });
  }

  private updateChatMessageStatus(id: string, status: 'sending' | 'sent' | 'delivered' | 'read' | 'error'): void {
    this.chatMessages = this.chatMessages.map(m => m.id === id ? { ...m, status } : m);
    this.cdr.markForCheck();
  }

  onChatDeleteMessage(msg: ChatMessage): void {
    this.chatMessages = this.chatMessages.filter(m => m.id !== msg.id);
    this.cdr.markForCheck();
  }

  onChatRetryMessage(msg: ChatMessage): void {
    const targetId = this.recordId || this.ormId;
    if (!targetId) {
      this.utilityService.showWarn(
        this.t('errorMessages.saveRecordFirst', 'Please save or submit the ORM record before sending remarks.')
      );
      return;
    }

    this.updateChatMessageStatus(msg.id, 'sending');

    const fileObj: File | Blob | undefined = msg.file || msg.blob || msg.metadata?.['file'] || msg.metadata?.['blob'];
    let payload: any;

    if (fileObj) {
      const formData = new FormData();
      const uniqueId = msg.metadata?.['uniqueId'] || (Date.now().toString(36) + Math.random().toString(36).substr(2));
      const rawFileName = msg.metadata?.['rawFileName'] || msg.fileName || (fileObj instanceof File ? fileObj.name : (msg.type === 'audio' ? `voice_note_${Date.now()}.webm` : `file_${Date.now()}`));
      const cleanRawName = rawFileName.includes('_') && rawFileName.startsWith(uniqueId)
        ? rawFileName.substring(uniqueId.length + 1)
        : rawFileName;
      const updatedFileName = `${uniqueId}_${cleanRawName}`;

      const remarkContent = (msg.content || '').trim();
      formData.append('data', JSON.stringify({ remark: remarkContent || cleanRawName || 'Attachment' }));

      const fileToUpload = fileObj instanceof File
        ? fileObj
        : new File([fileObj], updatedFileName, {
            type: fileObj.type || (msg.type === 'audio' ? 'audio/webm' : 'application/octet-stream')
          });

      const objectUrl = msg.mediaUrl || (typeof URL !== 'undefined' && fileObj ? URL.createObjectURL(fileObj) : '');

      const meta = {
        id: uniqueId,
        name: cleanRawName,
        size: fileObj.size,
        type: fileObj.type || (msg.type === 'audio' ? 'audio/webm' : 'application/octet-stream'),
        lastModified: (fileObj as any)?.lastModified || Date.now(),
        objectURL: objectUrl,
        originalFile: {},
        documentType: 'ORM',
        documentNumber: '',
        description: remarkContent || '',
        uniqueId: uniqueId
      };

      formData.append('files', fileToUpload, updatedFileName);
      formData.append('filesMeta', JSON.stringify(meta));
      payload = formData;
    } else {
      payload = {
        remark: msg.content || ''
      };
    }

    this.fleetService.updateOrmRemark(targetId, payload).subscribe({
      next: () => {
        this.updateChatMessageStatus(msg.id, 'sent');
        setTimeout(() => {
          this.updateChatMessageStatus(msg.id, 'delivered');
        }, 600);
        setTimeout(() => {
          this.loadChatHistory(targetId, true);
        }, 1000);
      },
      error: (err: any) => {
        this.updateChatMessageStatus(msg.id, 'error');
        const errMsg = err?.error?.message || err?.message || this.t('errorMessages.failedToSendRemark', 'Failed to send remark.');
        this.utilityService.showError(errMsg);
        this.cdr.markForCheck();
      }
    });
  }

  onChatOpenChange(isOpen: boolean): void {
    this.isChatOpen = isOpen;
    if (isOpen) {
      this.chatUnreadCount = 0;
      const targetId = this.recordId || this.ormId;
      if (targetId && !this.hasLoadedChatHistory) {
        this.loadChatHistory(targetId, true);
      }
    }
    this.cdr.markForCheck();
  }
}

