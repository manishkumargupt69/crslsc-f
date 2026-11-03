import { TranslationService } from '@/core/i18n/translation.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterListComponent } from '@/shared/master-list.component';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { FormArray, FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';
import { CalendarModule } from 'primeng/calendar';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { TooltipModule } from 'primeng/tooltip';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { finalize } from 'rxjs';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { FileUploadComponent, FileUploadConfig, UploadedFile } from '@/shared/components/file-upload';
import { EVENT_ENDPOINTS, SUB_EVENT_ENDPOINTS, TRIP_ENDPOINTS } from '@/apiEndPoint';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { ExecutionService } from '../execution.service';
import { TripService } from '@/pages/masterData/fleet/trip/trip.service';
import { CheckboxModule } from 'primeng/checkbox';
import { DropdownModule } from 'primeng/dropdown';
import { HubManagementService } from '@/pages/operations/hub-management/hub.service';
import { TripExecutionStatusDialogComponent } from '@/shared/components/trip-execution-status-dialog/trip-execution-status-dialog.component';

type TripExecutionActionType = 'ARRIVE' | 'LOAD' | 'UNLOAD' | 'DEPARTURE' | 'SKIP';

export interface TripExecutionGhuDetail {
  ghuId?: string;
  id?: string;
  ghuName?: string;
  ghuCode?: string;
  ghuDescription?: string;
  ghuNameCode?: string;
  quantity?: number;
  totalPackages?: number | null;
  weight?: number;
  totalWeight?: number;
  totalVolume?: number;
  serials?: string[];
  labelSerials?: string[];
}

interface TripExecutionConsignmentRecord {
  cnId?: string;
  cnNumber: string;
  totalPackages?: number;
  totalWeight?: number;
  totalVolume?: number;
  consignorName?: string;
  consigneeName?: string;
  gcStatus?: string;
  ghuName?: string;
  ghuCode?: string;
  ghuDetails?: TripExecutionGhuDetail[];
  ghus?: TripExecutionGhuDetail[] | any[];
  podDocuments?: any[];
  attachments?: any[];
}

type TripExecutionConsignment = string | TripExecutionConsignmentRecord;

interface TripRouteSegment {
  id?: string;
  routeSegmentId?: string;
  tripId?: string;
  sequence?: number;
  location?: string;
  segmentCode?: string;
  segmentName?: string;
  fromLocation?: string | { name?: string; nameCode?: string; codeValue?: string };
  toLocation?: string | { name?: string; nameCode?: string; codeValue?: string };
  pickupWeight?: number;
  deliveryWeight?: number;
  balanceWeight?: number;
  distance?: number;
  duration?: number;
  loadCns?: TripExecutionConsignment[];
  unloadCns?: TripExecutionConsignment[];
  loadStartAt?: string | null;
  loadEndAt?: string | null;
  unloadStartAt?: string | null;
  unloadEndAt?: string | null;
  vehicleArrivedAt?: string | null;
  vehicleDepartedAt?: string | null;
  lastEventType?: string | null;
  lastEventAt?: string | null;
  remarks?: string | null;
}

interface TripExecutionActionDialogInput {
  tripId: string;
  routeSegment: TripRouteSegment;
  actionType: TripExecutionActionType;
}

interface TripExecutionSubmitPayload {
  tripId: string;
  routeSegmentId: string;
  eventType: TripExecutionActionType;
  data: TripExecutionEventData | TripExecutionLoadData[] | TripExecutionUnloadData[];
}

interface TripExecutionEventData {
  eventDateTime: string;
  remarks: string;
}

interface TripExecutionLoadData {
  cnNumber: string;
  loadDateTime: string;
  loadQty: number;
  remarks: string;
}

interface TripExecutionUnloadData {
  cnNumber: string;
  unloadDateTime: string;
  unloadQty: number;
  podOk: boolean;
  podStatus: 'OK' | 'NOT_OK';
  podDocuments?: Array<{
    id?: string;
    documentType?: string;
    documentNumber?: string;
    description?: string;
    uniqueId?: string;
    cnNumber?: string;
  }>;
  remarks: string;
}

interface TripExecutionActionConfig {
  titleKey: string;
  titleFallback: string;
  sourceKey?: 'loadCns' | 'unloadCns';
  dateControlName: 'eventDateTime' | 'loadDateTime' | 'unloadDateTime';
  dateLabelKey: string;
  dateLabelFallback: string;
  qtyControlName?: 'loadQty' | 'unloadQty';
  qtyLabelKey?: string;
  qtyLabelFallback?: string;
}

interface LoadedCnState {
  loadedQty: number;
  routeSegmentSequence: number;
}

type TripExecutionItemFormGroup = FormGroup<{
  cnNumber: FormControl<string>;
  totalPackages: FormControl<number | null>;
  loadDateTime: FormControl<Date | null>;
  loadQty: FormControl<number | null>;
  unloadDateTime: FormControl<Date | null>;
  unloadQty: FormControl<number | null>;
  podOk: FormControl<boolean>;
  remarks: FormControl<string | null>;
}>;

type TripExecutionActionForm = FormGroup<{
  eventDateTime: FormControl<Date | null>;
  remarks: FormControl<string | null>;
  items: FormArray<TripExecutionItemFormGroup>;
}>;

@Component({
  selector: 'app-trip-execution',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    InputTextModule,
    ButtonModule,
    ReactiveFormsModule,
    FormsModule,
    CommonModule,
    DatePickerModule,
    CalendarModule,
    TableModule,
    TextareaModule,
    InputNumberModule,
    TooltipModule,
    ToggleSwitchModule,
    TagModule,
    LazyDropdownComponent,
    FileUploadComponent,
    TripExecutionStatusDialogComponent,
    CheckboxModule,
    DropdownModule,
  ],
  templateUrl: './trip-execution.component.html',
  styleUrl: './trip-execution.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripExecutionComponent implements OnInit {

  private roleManagementService = inject(RoleManagementService);
  private cdr = inject(ChangeDetectorRef);

  // ─── Table State ──────────────────────────────────────────────────────────────
  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = {
    page: 1, limit: 25, search: '', sortBy: '', sortOrder: '',
  };

  // ─── Module / Component ───────────────────────────────────────────────────────
  moduleName = '';
  componentName = '';

  // ─── Grid Config ──────────────────────────────────────────────────────────────
  columnDefs: any[] = [];
  defaultColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true,
  };
  gridOptions = {
    rowSelection: { mode: 'multiRow', checkboxes: true, headerCheckbox: true },
  };

  // ─── Trip Event Dialog ────────────────────────────────────────────────────────
  showTripEventDialog = false;
  showTripEventHistoryDialog = false;
  tripEventForm: FormGroup;
  selectedTrip: any = null;
  filteredEventOptions: any[] = [];
  currentLatestEventId: string | null = null;
  eventEndpoint = EVENT_ENDPOINTS.GET_ALL;
  subEventEndpoint = SUB_EVENT_ENDPOINTS.GET_ALL;

  get lastEvent(): any {
    const events = this.selectedTrip?.tripEvents || [];
    if (!events.length) return null;
    return events[events.length - 1];
  }

  get lastEventName(): string {
    const last = this.lastEvent;
    return last?.eventName || last?.event?.nameCode || last?.eventCode || '';
  }

  get lastSubEventName(): string {
    return this.selectedTrip?.lastEventSubEventName || '';
  }

  getSubEventNames(item: any): string {
    if (!item) return '-';
    
    // Handle array of subevents and map by subEventName as requested
    let subEventsList: any[] = [];
    if (Array.isArray(item.subevents)) {
      subEventsList = item.subevents;
    } else if (Array.isArray(item.subEvents)) {
      subEventsList = item.subEvents;
    }
    
    if (subEventsList.length > 0) {
      const names = subEventsList.map((x: any) => x?.subEventName).filter(Boolean);
      if (names.length > 0) {
        return names.join(', ');
      }
    }
    
    return '-';
  }

  get tripEventHistoryList(): any[] {
    const events = [...(this.selectedTrip?.tripEvents || [])];
    return events.sort((a: any, b: any) => {
      const dateA = new Date(a.createdAt || a.eventDate || 0).getTime();
      const dateB = new Date(b.createdAt || b.eventDate || 0).getTime();
      return dateB - dateA;
    });
  }

  openTripEventHistoryDialog(): void {
    this.showTripEventHistoryDialog = true;
    this.cdr.markForCheck();
  }

  closeTripEventHistoryDialog(): void {
    this.showTripEventHistoryDialog = false;
    this.cdr.markForCheck();
  }

  get eventPayload(): any {
    const payload: any = {
      include: {
        prerequisite: {
          include: {
            event: {
              select: { nameCode: true }
            }
          }
        },
        eventName: {
          select: { codeValue: true }
        },
        subEvents: {
          select: { nameCode: true, id: true }
        }
      }
    };

    if (this.currentLatestEventId) {
      payload.filters = {
        OR:[
        {prerequisite: {
          some: {
            prerequisiteId: this.currentLatestEventId
          }
        }},
        {id: this.currentLatestEventId}
      ]};
    } else {
      payload.filters = {
        prerequisite: {
          none: {}
        }
      };
    }

    return payload;
  }

  get subEventPayload(): any {
    const selectedEventId = this.tripEventForm.get('eventName')?.value;
    return {
      filters: {
        eventId: selectedEventId || ''
      }
    };
  }

  onEventChange(value: any): void {
    this.tripEventForm.get('subEventId')?.setValue(null);
    this.cdr.markForCheck();
  }

  // ─── Start / End / Cancel Dialogs ───────────────────────────────────────────
  showStartTripDialog = false;
  showEndTripDialog = false;
  showCancelTripDialog = false;
  showStartTrip = false;
  showEndTrip = false;
  showCancelTrip = false;
  showCancelTripFilter = false;
  isStartingTrip = false;
  isEndingTrip = false;
  isCancellingTrip = false;
  showTripExecution = false;
  showTripExecutionDialog = signal(false);
  showTripExecutionActionDialog = signal(false);
  showPodUploadDialog = signal(false);
  showTripEvent = false;
  showTripExecutionStatus = false;
  startTripForm: FormGroup;
  endTripForm: FormGroup;
  cancelTripForm: FormGroup;
  tripExecutionActionForm: TripExecutionActionForm;
  selectedRouteSegment = signal<TripRouteSegment | null>(null);
  currentAction = signal<TripExecutionActionType | null>(null);
  currentPodUploadCnNumber = signal<string | null>(null);
  loading = signal(false);
  loadingTrip = signal(false);
  private readonly loadedCnState = new Map<string, LoadedCnState>();
  private readonly podFilesByCn = new Map<string, UploadedFile[]>();
  private readonly podMissingUploadCns = new Set<string>();
  get maxDate(): Date {
    return new Date();
  }
  readonly podFileUploadConfig: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: true
  };
  podDocType: string | null = 'CN';

  private hubManagementService = inject(HubManagementService);

  // ─── GHU Selection & Damage Popup State ─────────────────────────────────────
  showGhuSelectionDialog = signal<boolean>(false);
  currentGhuCnNumber = signal<string>('');
  currentGhuRowIndex = signal<number>(-1);
  availableGhusForCurrentCn = signal<string[]>([]);
  selectedGhuSet = signal<Set<string>>(new Set<string>());

  readonly selectedGhusByCn = new Map<string, Set<string>>();
  readonly availableGhusByCn = new Map<string, string[]>();

  showDamageDialog = signal<boolean>(false);
  selectedGhuForDamage = signal<string>('');
  selectedCnForDamage = signal<string>('');
  isMarkingDamage = signal<boolean>(false);
  isGhuFieldDisabled = signal<boolean>(true);

  damageDialogData = {
    damageRemark: '',
    damageType: 'Package',
    damageSeverity: 'Minor'
  };

  get damageTypeOptions() {
    return [
      { label: this.t('label.package', 'Package'), value: 'Package' },
      { label: this.t('label.cn', 'CN'), value: 'CN' }
    ];
  }

  get damageSeverityOptions() {
    return [
      { label: this.t('label.minor', 'Minor'), value: 'Minor' },
      { label: this.t('label.major', 'Major'), value: 'Major' }
    ];
  }

  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly tripExecutionActionConfigs: Record<TripExecutionActionType, TripExecutionActionConfig> = {
    ARRIVE: {
      titleKey: 'dialogs.arrive',
      titleFallback: 'Arrive',
      dateControlName: 'eventDateTime',
      dateLabelKey: 'label.eventDateTime',
      dateLabelFallback: 'Event Date Time'
    },
    LOAD: {
      titleKey: 'dialogs.load',
      titleFallback: 'Load',
      sourceKey: 'loadCns',
      dateControlName: 'loadDateTime',
      dateLabelKey: 'label.loadDateTime',
      dateLabelFallback: 'Load Date Time',
      qtyControlName: 'loadQty',
      qtyLabelKey: 'label.loadQty',
      qtyLabelFallback: 'Load Qty'
    },
    UNLOAD: {
      titleKey: 'dialogs.unload',
      titleFallback: 'Unload',
      sourceKey: 'unloadCns',
      dateControlName: 'unloadDateTime',
      dateLabelKey: 'label.unloadDateTime',
      dateLabelFallback: 'Unload Date Time',
      qtyControlName: 'unloadQty',
      qtyLabelKey: 'label.unloadQty',
      qtyLabelFallback: 'Unload Qty'
    },
    DEPARTURE: {
      titleKey: 'dialogs.departure',
      titleFallback: 'Departure',
      dateControlName: 'eventDateTime',
      dateLabelKey: 'label.eventDateTime',
      dateLabelFallback: 'Event Date Time'
    },
    SKIP: {
      titleKey: 'dialogs.tripExecutionSkip',
      titleFallback: 'Skip',
      dateControlName: 'eventDateTime',
      dateLabelKey: 'label.date',
      dateLabelFallback: 'Date'
    }
  };

  printConfig = {
    endPoint: TRIP_ENDPOINTS.GET_DETAIL,
    print: true
  }
  exportFn = (payload: any) => {
    return this.executionService.getTrip(this.buildPayload(payload));
  };

  constructor(
    private route: ActivatedRoute,
    private executionService: ExecutionService,
    private tripService: TripService,
    private fleetService: FleetService,
    private utilityService: UtilityService,
    private commonFunctionService: CommonFunctionService,
    private fb: FormBuilder,
  ) {
    this.tripEventForm = this.fb.group({
      eventName: ['', Validators.required],
      subEventId: [''],
      eventDate: ['', Validators.required],
      remark: ['']
    });

    this.startTripForm = this.fb.group({
      startDate: [null, Validators.required],
      remark: ['']
    });

    this.endTripForm = this.fb.group({
      endDate: [null, Validators.required],
      remark: ['']
    });

    this.cancelTripForm = this.fb.group({
      reason: ['', Validators.required]
    });

    this.tripExecutionActionForm = this.fb.group({
      eventDateTime: this.fb.control<Date | null>(null),
      remarks: this.fb.control<string | null>(''),
      items: this.fb.array<TripExecutionItemFormGroup>([])
    });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
      this.cdr.markForCheck();
    });
    this.setToolbarPermissions();
    this.getData(this.lastPayload);
  }

  showTripStatusDialog = signal<boolean>(false);
  statusRouteSegments = signal<any[]>([]);
  statusTripNumber = signal<string>('');

  openTripExecutionStatusDialog(event: any): void {
    const selected = Array.isArray(event) ? event[0] : event;
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row first')
      );
      return;
    }

    const payloadObj = this.buildPayloadDetails({}, true) as any;
    delete payloadObj.filters;
    this.tripService.detailTrip(selected.id, payloadObj).subscribe({
      next: (res: any) => {
        const tripData = res?.data?.data || res?.data;
        const routeSegments = tripData?.routeSegment || [];
        if (routeSegments.length) {
          this.statusRouteSegments.set(routeSegments);
          this.statusTripNumber.set(tripData.tripNumber || tripData.tripNo || selected.tripNumber || '');
          this.showTripStatusDialog.set(true);
        } else {
          this.utilityService.showWarn(
            this.t('errorMessages.noRouteSegments', 'No route segments found for the selected trip')
          );
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error fetching trip detail:', err);
        this.utilityService.showError(
          this.t('errorMessages.tripDataFetchFailed', 'Error fetching trip data.')
        );
        this.cdr.markForCheck();
      }
    });
  }


  setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showStartTrip = permissions.includes('write');
    this.showEndTrip = permissions.includes('write');
    this.showCancelTrip = permissions.includes('write');
    this.showCancelTripFilter = permissions.includes('write');
    this.showTripExecution = permissions.includes('write') || permissions.includes('update');
    this.showTripEvent = permissions.includes('write') || permissions.includes('update');
    this.showTripExecutionStatus = permissions.includes('write') || permissions.includes('update');
  }


  private router = inject(ActivatedRoute);
  private navRouter = inject(Router);

  openTripExecutionDialog(event: any): void {
    const selected = Array.isArray(event) ? event[0] : event;

    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row first')
      );
      return;
    }

    this.navRouter.navigate(['/operations/execution/trip-execution', selected.id], {
      state: { selectedTrip: selected }
    });
  }

  closeTripExecutionDialog(): void {
    this.showTripExecutionDialog.set(false);
    this.selectedTrip = null;
    this.closeTripExecutionActionDialog();
    this.cdr.markForCheck();
  }

  onTripExecutionDialogVisibleChange(visible: boolean): void {
    if (!visible) {
      this.closeTripExecutionDialog();
      return;
    }

    this.showTripExecutionDialog.set(true);
  }

  get routeSegments(): TripRouteSegment[] {
    if (!Array.isArray(this.selectedTrip?.routeSegment)) {
      return [];
    }

    return [...this.selectedTrip.routeSegment].sort((a: TripRouteSegment, b: TripRouteSegment) => {
      const aSequence = typeof a.sequence === 'number' ? a.sequence : Number.MAX_SAFE_INTEGER;
      const bSequence = typeof b.sequence === 'number' ? b.sequence : Number.MAX_SAFE_INTEGER;

      if (aSequence !== bSequence) {
        return aSequence - bSequence;
      }

      return this.getRouteSegmentName(a).localeCompare(this.getRouteSegmentName(b));
    });
  }

  get executionItems(): FormArray<TripExecutionItemFormGroup> {
    return this.tripExecutionActionForm.controls.items;
  }

  get currentActionConfig(): TripExecutionActionConfig | null {
    const actionType = this.currentAction();
    return actionType ? this.tripExecutionActionConfigs[actionType] : null;
  }

  get isCurrentActionAlreadySaved(): boolean {
    const routeSegment = this.selectedRouteSegment();
    const actionType = this.currentAction();
    if (!routeSegment || !actionType) return false;
    const config = this.tripExecutionActionConfigs[actionType];
    if (!config.sourceKey) {
      const events: any[] = (routeSegment as any).operationEvents || [];
      return events.some(e => e.eventType === actionType && e.cnNumber === null);
    }
    const consignments = routeSegment[config.sourceKey] || [];
    if (!consignments.length) return false;
    const events: any[] = (routeSegment as any).operationEvents || [];
    return consignments.every(cn => {
      const cnNum = typeof cn === 'string' ? cn : cn.cnNumber;
      return events.some(e => e.eventType === actionType && e.cnNumber === cnNum);
    });
  }

  get isTripExecutionActionReadOnly(): boolean {
    const config = this.currentActionConfig;
    if (!config) return false;

    if (!config.sourceKey) {
      return this.tripExecutionActionForm.controls.eventDateTime.disabled;
    }

    return this.executionItems.length > 0 && this.executionItems.controls.every((itemForm) => itemForm.disabled);
  }

  get podUploadDialogHeader(): string {
    const title = this.t('dialogs.uploadPod', 'Upload POD');
    const cnNumber = this.currentPodUploadCnNumber();
    return cnNumber ? `${title} - ${cnNumber}` : title;
  }

  get tripExecutionActionDialogHeader(): string {
    const config = this.currentActionConfig;
    return config ? this.t(config.titleKey, config.titleFallback) : '';
  }

  get tripExecutionDialogHeader(): string {
    const title = this.t('dialogs.tripExecution', 'Trip Execution');
    return this.selectedTrip?.tripNumber ? `${title} - ${this.selectedTrip.tripNumber}` : title;
  }

  openTripExecutionActionDialog(routeSegment: TripRouteSegment, actionType: TripExecutionActionType): void {
    const tripId = this.selectedTrip?.id;

    if (!tripId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row to update.')
      );
      return;
    }

    this.selectedRouteSegment.set(routeSegment);
    this.currentAction.set(actionType);
    this.buildTripExecutionActionForm(routeSegment, actionType);
    this.showTripExecutionActionDialog.set(true);
    this.cdr.markForCheck();
  }

  closeTripExecutionActionDialog(): void {
    this.showTripExecutionActionDialog.set(false);
    this.showPodUploadDialog.set(false);
    this.currentPodUploadCnNumber.set(null);
    this.selectedRouteSegment.set(null);
    this.currentAction.set(null);
    this.loading.set(false);
    this.resetTripExecutionActionForm();
    this.cdr.markForCheck();
  }

  onTripExecutionActionDialogVisibleChange(visible: boolean): void {
    if (!visible) {
      this.closeTripExecutionActionDialog();
      return;
    }

    this.showTripExecutionActionDialog.set(true);
  }

  isSegmentActionEnabled(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, rowIndex?: number): boolean {
    const hasArrived = !!routeSegment.vehicleArrivedAt;
    const idx = (typeof rowIndex === 'number' && rowIndex >= 0)
      ? rowIndex
      : this.routeSegments.findIndex(s => s === routeSegment || ((s.id || s.routeSegmentId) && (s.id || s.routeSegmentId) === (routeSegment.id || routeSegment.routeSegmentId)));

    if (actionType === 'ARRIVE') {
      if (idx <= 0) return true;
      const previousSegment = this.routeSegments[idx - 1];
      const prevDeparted = !!previousSegment?.vehicleDepartedAt || ((previousSegment as any)?.operationEvents || []).some((e: any) => e.eventType === 'DEPARTURE');
      const prevEvents: any[] = (previousSegment as any)?.operationEvents || [];
      const prevArrived = !!previousSegment?.vehicleArrivedAt || prevEvents.some((e: any) => e.eventType === 'ARRIVE');
      const prevPreArrivalSkipped = !prevArrived && prevEvents.some((e: any) => e.eventType === 'SKIP' || e.eventType === 'RESCHEDULE');
      return prevDeparted || prevPreArrivalSkipped;
    }
    if (!hasArrived) return false;
    if (actionType === 'LOAD') return (routeSegment.loadCns?.length || 0) > 0;
    if (actionType === 'UNLOAD') return (routeSegment.unloadCns?.length || 0) > 0;
    if (actionType === 'DEPARTURE' || actionType === 'SKIP') {
      if (this.isLastSegment(routeSegment, idx)) return false;
      return true;
    }
    return true;
  }

  isLastSegment(routeSegment: TripRouteSegment | null = this.selectedRouteSegment(), rowIndex?: number): boolean {
    if (!routeSegment || !this.routeSegments?.length) return false;
    if (typeof rowIndex === 'number' && rowIndex >= 0) {
      return rowIndex >= this.routeSegments.length - 1;
    }
    const lastSeg = this.routeSegments[this.routeSegments.length - 1];
    if (routeSegment === lastSeg) return true;
    const currentId = routeSegment.id || routeSegment.routeSegmentId || '';
    const lastId = lastSeg.id || lastSeg.routeSegmentId || '';
    if (currentId && lastId && currentId === lastId) return true;
    if (routeSegment.sequence != null && lastSeg.sequence != null) {
      return routeSegment.sequence >= lastSeg.sequence;
    }
    const idx = this.routeSegments.findIndex(s => s === routeSegment || (currentId && (s.id || s.routeSegmentId) === currentId));
    return idx >= 0 && idx >= this.routeSegments.length - 1;
  }

  hasLoadOrUnloadCns(routeSegment: TripRouteSegment | null = this.selectedRouteSegment()): boolean {
    if (!routeSegment) return false;
    const loadCns = (routeSegment.loadCns || (routeSegment as any).loadCnsDetails || []);
    const unloadCns = (routeSegment.unloadCns || (routeSegment as any).unloadCnsDetails || []);
    return (loadCns.length > 0) || (unloadCns.length > 0);
  }

  isSegmentActionSaved(routeSegment: TripRouteSegment, actionType: TripExecutionActionType): boolean {
    if (!routeSegment || !actionType) return false;

    const events: any[] = (routeSegment as any).operationEvents || [];

    if (actionType === 'ARRIVE') {
      return !!routeSegment.vehicleArrivedAt || events.some(e => e.eventType === 'ARRIVE');
    }

    if (actionType === 'DEPARTURE') {
      return !!routeSegment.vehicleDepartedAt || events.some(e => e.eventType === 'DEPARTURE');
    }

    if (actionType === 'SKIP') {
      return events.some((e: any) => e.eventType === 'SKIP');
    }

    if (actionType === 'LOAD') {
      if (!!routeSegment.loadStartAt || !!routeSegment.loadEndAt) return true;
      const consignments = routeSegment.loadCns || [];
      if (!consignments.length) return false;
      return consignments.every(cn => {
        const cnNum = typeof cn === 'string' ? cn : cn.cnNumber;
        return events.some(e => e.eventType === 'LOAD' && (e.cnNumber === cnNum || e.cnNumber === null));
      }) || events.some(e => e.eventType === 'LOAD' && (e.cnNumber === null || !e.cnNumber));
    }

    if (actionType === 'UNLOAD') {
      if (!!routeSegment.unloadStartAt || !!routeSegment.unloadEndAt) return true;
      const consignments = routeSegment.unloadCns || [];
      if (!consignments.length) return false;
      return consignments.every(cn => {
        const cnNum = typeof cn === 'string' ? cn : cn.cnNumber;
        return events.some(e => e.eventType === 'UNLOAD' && (e.cnNumber === cnNum || e.cnNumber === null));
      }) || events.some(e => e.eventType === 'UNLOAD' && (e.cnNumber === null || !e.cnNumber));
    }

    return false;
  }

  hasLoadedOrUnloaded(routeSegment: TripRouteSegment | null = this.selectedRouteSegment()): boolean {
    if (!routeSegment) return false;
    const events: any[] = (routeSegment as any).operationEvents || [];
    const hasEvent = events.some((e: any) => e.eventType === 'LOAD' || e.eventType === 'UNLOAD');
    if (hasEvent) return true;
    if (!!routeSegment.loadStartAt || !!routeSegment.loadEndAt || !!routeSegment.unloadStartAt || !!routeSegment.unloadEndAt) {
      return true;
    }
    return false;
  }

  isSegmentActionVisible(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, rowIndex: number = 0): boolean {
    const hasArrived = !!routeSegment.vehicleArrivedAt || ((routeSegment as any).operationEvents || []).some((e: any) => e.eventType === 'ARRIVE');
    const isPreArrivalSkipped = !hasArrived && ((routeSegment as any).operationEvents || []).some((e: any) => e.eventType === 'SKIP' || e.eventType === 'RESCHEDULE');
    if (isPreArrivalSkipped) return false;
    
    if (!this.isSegmentActionEnabled(routeSegment, actionType, rowIndex)) {
      return false;
    }
    if (this.isSegmentActionSaved(routeSegment, actionType)) {
      return false;
    }

    if (this.isLastSegment(routeSegment, rowIndex)) {
      if (actionType === 'SKIP' || actionType === 'DEPARTURE') {
        return false;
      }
    }

    const hasPostArrivalSkipped = hasArrived && ((routeSegment as any).operationEvents || []).some((e: any) => e.eventType === 'SKIP');
    if (hasPostArrivalSkipped) {
      if (actionType === 'DEPARTURE') {
        return true;
      }
      return false;
    }

    const hasCns = this.hasLoadOrUnloadCns(routeSegment);
    const hasOperated = this.hasLoadedOrUnloaded(routeSegment);

    if (actionType === 'SKIP') {
      return hasCns && !hasOperated;
    }

    if (actionType === 'DEPARTURE') {
      return !hasCns || hasOperated;
    }

    return true;
  }

  getEventTypeSeverity(eventType: string | null | undefined): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    if (!eventType) return 'secondary';
    const upper = eventType.toUpperCase();
    if (upper.includes('ARRIVE') || upper.includes('DELIVERY') || upper.includes('COMPLETE')) return 'success';
    if (upper.includes('DEPART') || upper.includes('START') || upper.includes('LOAD')) return 'info';
    if (upper.includes('UNLOAD') || upper.includes('PENDING')) return 'warn';
    if (upper.includes('CANCEL') || upper.includes('FAIL')) return 'danger';
    return 'secondary';
  }

  getRouteSegmentId(routeSegment: TripRouteSegment): string {
    return routeSegment.id || routeSegment.routeSegmentId || '';
  }

  getRouteSegmentName(routeSegment: TripRouteSegment): string {
    if (routeSegment.sequence && routeSegment.location) return `${routeSegment.sequence}. ${routeSegment.location}`;
    return routeSegment.location || routeSegment.segmentName || routeSegment.segmentCode || this.getRouteSegmentId(routeSegment) || '-';
  }

  getLocationLabel(value: TripRouteSegment['fromLocation']): string {
    if (!value) return '-';
    if (typeof value === 'string') return value;
    return value.name || value.nameCode || value.codeValue || '-';
  }

  getDistanceKm(distance?: number): string {
    return typeof distance === 'number' ? (distance / 1000).toFixed(2) : '0.00';
  }

  getEta(duration?: number): string {
    if (!duration) return '0m';

    const totalMinutes = Math.round(duration / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (!hours) return `${minutes}m`;
    return `${hours}h ${minutes}m`;
  }

  getConsignmentList(consignments?: TripExecutionConsignment[]): string {
    if (!consignments?.length) return '-';
    return consignments.map((consignment) => this.getConsignmentNumber(consignment)).join(', ');
  }

  isRemarksRequired(): boolean {
    return this.tripExecutionActionForm.controls.remarks.hasValidator(Validators.required);
  }

  submitTripExecutionAction(): void {
    const actionInput = this.getTripExecutionActionDialogInput();

    if (!actionInput) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    const isSegmentLevelAction = actionInput.actionType === 'ARRIVE' || actionInput.actionType === 'DEPARTURE' || actionInput.actionType === 'SKIP';

    if (isSegmentLevelAction && this.tripExecutionActionForm.invalid) {
      this.tripExecutionActionForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    if (!this.validateTripExecutionAction(actionInput)) {
      this.tripExecutionActionForm.markAllAsTouched();
      return;
    }

    const payload: TripExecutionSubmitPayload = {
      tripId: actionInput.tripId,
      routeSegmentId: this.getRouteSegmentId(actionInput.routeSegment),
      eventType: actionInput.actionType,
      data: this.buildTripExecutionPayloadData(actionInput.actionType)
    };

    this.loading.set(true);
    this.submitTripExecutionPayload(payload, actionInput).pipe(
      finalize(() => {
        this.loading.set(false);
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.captureTripExecutionActionState(payload);
        this.closeTripExecutionActionDialog();
        this.refreshTripAndKeepDialog();
      },
      error: (err: { error?: { message?: string } }) => {
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.tripExecutionSaveFailed', 'Trip execution action failed')
        );
      }
    });
  }

  private submitTripExecutionPayload(payload: TripExecutionSubmitPayload, actionInput: TripExecutionActionDialogInput) {
    const requestBody = this.buildTripExecutionRequestBody(payload, actionInput);

    if (this.isTripExecutionEditAction(actionInput)) {
      return this.executionService.updateTripExecution(payload.routeSegmentId, requestBody);
    }

    return this.executionService.saveTripExecution(requestBody);
  }

  private isTripExecutionEditAction(actionInput: TripExecutionActionDialogInput): boolean {
    const routeSegment = actionInput.routeSegment;

    if (actionInput.actionType === 'ARRIVE') return !!routeSegment.vehicleArrivedAt;
    if (actionInput.actionType === 'DEPARTURE') return !!routeSegment.vehicleDepartedAt;
    if (actionInput.actionType === 'SKIP') return ((routeSegment as any).operationEvents || []).some((e: any) => e.eventType === 'SKIP');
    if (actionInput.actionType === 'LOAD') return !!routeSegment.loadStartAt || !!routeSegment.loadEndAt;
    return !!routeSegment.unloadStartAt || !!routeSegment.unloadEndAt;
  }

  private buildTripExecutionActionForm(routeSegment: TripRouteSegment, actionType: TripExecutionActionType): void {
    this.resetTripExecutionActionForm();
    const config = this.tripExecutionActionConfigs[actionType];
    // this.tripExecutionActionForm.controls.remarks.setValue(routeSegment.remarks || '');

    if (!config.sourceKey) {
      const existingEvent = ((routeSegment as any).operationEvents || []).find((e: any) => e.eventType === actionType && e.cnNumber === null);
      const alreadySaved = !!existingEvent;
      if (existingEvent?.remarks) this.tripExecutionActionForm.controls.remarks.setValue(existingEvent.remarks);
      this.tripExecutionActionForm.controls.eventDateTime.setValidators([Validators.required]);
      
      if (actionType === 'SKIP') {
        this.tripExecutionActionForm.controls.remarks.setValidators([Validators.required]);
      } else if (actionType === 'DEPARTURE') {
        const hasCns = this.hasLoadOrUnloadCns(routeSegment);
        const hasOperated = this.hasLoadedOrUnloaded(routeSegment);
        if (hasCns && !hasOperated) {
          this.tripExecutionActionForm.controls.remarks.setValidators([Validators.required]);
        } else {
          this.tripExecutionActionForm.controls.remarks.clearValidators();
        }
      }
      this.tripExecutionActionForm.controls.remarks.updateValueAndValidity();

      this.tripExecutionActionForm.controls.eventDateTime.setValue(
        this.getSegmentActionDate(routeSegment, actionType) || new Date()
      );
      this.tripExecutionActionForm.controls.eventDateTime.updateValueAndValidity();
      if (alreadySaved) {
        this.tripExecutionActionForm.controls.eventDateTime.disable();
        this.tripExecutionActionForm.controls.remarks.disable();
      }
      return;
    }

    const consignments = routeSegment[config.sourceKey] || [];
    consignments.forEach((consignment) => {
      this.executionItems.push(this.createTripExecutionItemForm(consignment, routeSegment, actionType));
    });
  }

  private createTripExecutionItemForm(
    consignment: TripExecutionConsignment,
    routeSegment: TripRouteSegment,
    actionType: TripExecutionActionType
  ): TripExecutionItemFormGroup {
    const cnNumber = this.getConsignmentNumber(consignment);
    const totalPackages = this.getConsignmentTotalPackages(consignment);
    const existingEvent = this.getExistingEventForCn(routeSegment, actionType, cnNumber);
    const alreadySaved = !!existingEvent;

    const ghus = this.getGhusForConsignment(consignment, routeSegment);
    this.availableGhusByCn.set(cnNumber, ghus);
    if (ghus.length > 0 && !this.selectedGhusByCn.has(cnNumber)) {
      this.selectedGhusByCn.set(cnNumber, new Set(ghus));
    }

    const loadQtyVal = actionType === 'LOAD'
      ? (existingEvent?.qty != null ? existingEvent.qty : (ghus.length > 0 ? ghus.length : (totalPackages ?? null)))
      : null;

    const loadedQty = this.getLoadedQtyForCn(cnNumber);

    const unloadQtyVal = actionType === 'UNLOAD'
      ? (existingEvent?.qty != null ? existingEvent.qty : (ghus.length > 0 ? ghus.length : (loadedQty ?? null)))
      : null;

    const itemForm = this.fb.group({
      cnNumber: this.fb.nonNullable.control(cnNumber),
      totalPackages: this.fb.control<number | null>(totalPackages ?? null),
      loadDateTime: this.fb.control<Date | null>(
        actionType === 'LOAD' ? (this.toOptionalDate(existingEvent?.eventDateTime) || new Date()) : null
      ),
      loadQty: this.fb.control<number | null>(loadQtyVal),
      unloadDateTime: this.fb.control<Date | null>(
        actionType === 'UNLOAD' ? (this.toOptionalDate(existingEvent?.eventDateTime) || new Date()) : null
      ),
      unloadQty: this.fb.control<number | null>(unloadQtyVal),
      podOk: this.fb.nonNullable.control(actionType === 'UNLOAD' ? existingEvent?.podOk !== false : true),
      remarks: this.fb.control<string | null>(existingEvent?.remarks || ''),
    }) as unknown as TripExecutionItemFormGroup;

    if (actionType === 'UNLOAD') {
      const podFiles = this.mapExistingPodFiles(existingEvent?.podDocuments || existingEvent?.attachments || []);
      this.podFilesByCn.set(cnNumber, podFiles);
    }

    if (alreadySaved) {
      itemForm.disable();
      return itemForm;
    }

    if (actionType === 'LOAD') {
      itemForm.controls.loadQty.disable();
      const loadValidators = [Validators.min(0.01)];
      if (totalPackages != null && totalPackages > 0) {
        loadValidators.push(Validators.max(totalPackages));
      }
      itemForm.controls.loadQty.setValidators(loadValidators);
      itemForm.controls.loadDateTime.updateValueAndValidity();
      itemForm.controls.loadQty.updateValueAndValidity();
    }

    if (actionType === 'UNLOAD') {
      itemForm.controls.unloadQty.disable();
      itemForm.controls.unloadQty.setValidators([
        Validators.min(0.01),
        ...this.getUnloadQuantityValidators(cnNumber)
      ]);
      itemForm.controls.unloadDateTime.updateValueAndValidity();
      itemForm.controls.unloadQty.updateValueAndValidity();
    }

    return itemForm;
  }

  private getExistingEventForCn(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, cnNumber: string): any {
    const events: any[] = (routeSegment as any).operationEvents || [];
    return events.find(e => e.eventType === actionType && (e.cnNumber === cnNumber || e.cnNumber === null)) || null;
  }

  getLoadedQtyForCn(cnNumber: string): number | null {
    const state = this.loadedCnState.get(cnNumber);
    return state ? state.loadedQty : null;
  }

  private getConsignmentNumber(consignment: TripExecutionConsignment): string {
    return typeof consignment === 'string' ? consignment : consignment.cnNumber;
  }

  private getConsignmentTotalPackages(consignment: TripExecutionConsignment): number | null {
    if (typeof consignment === 'object' && consignment !== null && typeof consignment.totalPackages === 'number') {
      return consignment.totalPackages;
    }
    return null;
  }

  getGhusForConsignment(consignment: TripExecutionConsignment, routeSegment?: TripRouteSegment | null): string[] {
    const cnNum = this.getConsignmentNumber(consignment);
    let ghuArray: any[] = [];

    if (typeof consignment === 'object' && consignment !== null) {
      const rec = consignment as any;
      if (Array.isArray(rec.ghuDetails) && rec.ghuDetails.length > 0) {
        ghuArray = rec.ghuDetails;
      } else if (Array.isArray(rec.ghus) && rec.ghus.length > 0) {
        ghuArray = rec.ghus;
      }
    }

    if ((!ghuArray || !ghuArray.length) && routeSegment) {
      const allCns = [
        ...((routeSegment as any).loadCns || []),
        ...((routeSegment as any).unloadCns || []),
        ...((routeSegment as any).loadCnsDetails || []),
        ...((routeSegment as any).unloadCnsDetails || [])
      ];
      const matched = allCns.find((d: any) => this.getConsignmentNumber(d) === cnNum);
      if (matched && typeof matched === 'object') {
        ghuArray = Array.isArray(matched.ghuDetails) && matched.ghuDetails.length > 0
          ? matched.ghuDetails
          : (Array.isArray(matched.ghus) && matched.ghus.length > 0 ? matched.ghus : []);
      }
    }

    const serials: string[] = [];
    if (Array.isArray(ghuArray) && ghuArray.length > 0) {
      for (const ghu of ghuArray) {
        if (!ghu) continue;
        const list: string[] = Array.isArray(ghu.labelSerials) ? ghu.labelSerials : [];
        for (const s of list) {
          if (typeof s === 'string' && s.trim() && s !== '-') {
            serials.push(s.trim());
          }
        }
      }
    }

    return serials;
  }

  getGhuButtonLabel(rowIndex: number): string {
    const itemForm = this.executionItems.at(rowIndex);
    const cnNumber = itemForm?.controls.cnNumber.value;
    if (!cnNumber) return this.t('buttons.selectGhu', 'Select GHU');

    const available = this.availableGhusByCn.get(cnNumber) || [];
    const selected = this.selectedGhusByCn.get(cnNumber);

    if (!available.length) {
      return this.t('buttons.selectGhu', 'Select GHU');
    }

    const selectedCount = selected ? selected.size : available.length;
    return `${this.t('label.ghu', 'GHU')} (${selectedCount}/${available.length})`;
  }

  openGhuSelectionDialog(rowIndex: number): void {
    const itemForm = this.executionItems.at(rowIndex);
    const cnNumber = itemForm?.controls.cnNumber.value;
    if (!cnNumber) return;

    const available = this.availableGhusByCn.get(cnNumber) || [];
    this.currentGhuRowIndex.set(rowIndex);
    this.currentGhuCnNumber.set(cnNumber);
    this.availableGhusForCurrentCn.set(available);

    let selectedSet = this.selectedGhusByCn.get(cnNumber);
    if (!selectedSet) {
      selectedSet = new Set(available);
      this.selectedGhusByCn.set(cnNumber, selectedSet);
    }
    this.selectedGhuSet.set(new Set(selectedSet));
    this.showGhuSelectionDialog.set(true);
    this.cdr.markForCheck();
  }

  closeGhuSelectionDialog(): void {
    this.showGhuSelectionDialog.set(false);
    this.currentGhuRowIndex.set(-1);
    this.currentGhuCnNumber.set('');
    this.availableGhusForCurrentCn.set([]);
    this.selectedGhuSet.set(new Set());
    this.cdr.markForCheck();
  }

  isGhuSelected(ghu: string): boolean {
    return this.selectedGhuSet().has(ghu);
  }

  toggleGhuSelection(ghu: string, checked: boolean): void {
    const current = new Set(this.selectedGhuSet());
    if (checked) {
      current.add(ghu);
    } else {
      current.delete(ghu);
    }
    this.selectedGhuSet.set(current);
    this.cdr.markForCheck();
  }

  isAllGhusSelected(): boolean {
    const available = this.availableGhusForCurrentCn();
    if (!available.length) return false;
    return available.every((g) => this.selectedGhuSet().has(g));
  }

  toggleSelectAllGhus(checked: boolean): void {
    const available = this.availableGhusForCurrentCn();
    if (checked) {
      this.selectedGhuSet.set(new Set(available));
    } else {
      this.selectedGhuSet.set(new Set());
    }
    this.cdr.markForCheck();
  }

  applyGhuSelection(): void {
    const cnNumber = this.currentGhuCnNumber();
    const rowIndex = this.currentGhuRowIndex();
    const selectedSet = new Set(this.selectedGhuSet());

    if (cnNumber) {
      this.selectedGhusByCn.set(cnNumber, selectedSet);
    }

    if (rowIndex >= 0 && rowIndex < this.executionItems.length) {
      const itemForm = this.executionItems.at(rowIndex);
      const action = this.currentAction();
      if (action === 'UNLOAD') {
        itemForm.controls.unloadQty.setValue(selectedSet.size);
        itemForm.controls.unloadQty.markAsTouched();
        itemForm.controls.unloadQty.updateValueAndValidity();
      } else {
        itemForm.controls.loadQty.setValue(selectedSet.size);
        itemForm.controls.loadQty.markAsTouched();
        itemForm.controls.loadQty.updateValueAndValidity();
      }
    }

    this.closeGhuSelectionDialog();
  }

  isGhuNumberBlank(ghu?: string | null): boolean {
    if (ghu === null || ghu === undefined) return true;
    const trimmed = String(ghu).trim();
    return trimmed === '' || trimmed === '-' || trimmed.toLowerCase() === 'unknown' || trimmed.toLowerCase() === 'null';
  }

  openDamageDialogForGhu(ghu?: string | null): void {
    const isBlank = this.isGhuNumberBlank(ghu);
    this.selectedGhuForDamage.set(isBlank ? '' : String(ghu || '').trim());
    this.isGhuFieldDisabled.set(!isBlank);
    this.selectedCnForDamage.set(this.currentGhuCnNumber());
    this.damageDialogData = {
      damageRemark: '',
      damageType: 'Package',
      damageSeverity: 'Minor'
    };
    this.showDamageDialog.set(true);
    this.cdr.markForCheck();
  }

  closeDamageDialog(): void {
    this.showDamageDialog.set(false);
    this.selectedGhuForDamage.set('');
    this.selectedCnForDamage.set('');
    this.isGhuFieldDisabled.set(true);
    this.isMarkingDamage.set(false);
    this.damageDialogData = {
      damageRemark: '',
      damageType: 'Package',
      damageSeverity: 'Minor'
    };
    this.cdr.markForCheck();
  }

  confirmDamage(): void {
    const cnNumber = this.selectedCnForDamage();
    const ghu = this.selectedGhuForDamage()?.trim();
    if (this.isGhuNumberBlank(ghu)) {
      this.utilityService.showWarn(
        this.t('errorMessages.ghuNumberRequired', 'GHU Number is required to save DEPS case.')
      );
      return;
    }
    if (!cnNumber) return;

    if (!this.damageDialogData.damageRemark || !this.damageDialogData.damageType || !this.damageDialogData.damageSeverity) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    this.isMarkingDamage.set(true);

    const payload = {
      damagePurpose: 'loading',
      docNumber: cnNumber,
      packageNumber: ghu,
      damageRemark: this.damageDialogData.damageRemark,
      damageType: this.damageDialogData.damageType,
      damageSeverity: this.damageDialogData.damageSeverity
    };

    this.hubManagementService.hubReceiptDamage(payload).pipe(
      finalize(() => {
        this.isMarkingDamage.set(false);
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message || this.t('info.damageMarkedSuccessfully', 'Damage marked successfully.')
        );
        this.closeDamageDialog();
      },
      error: (err: any) => {
        console.error('Mark damage error:', err);
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.damageMarkFailed', 'Failed to mark damage.')
        );
      }
    });
  }

  private getSegmentActionDate(routeSegment: TripRouteSegment, actionType: TripExecutionActionType): Date | null {
    const events: any[] = (routeSegment as any).operationEvents || [];
    const event = events.find(e => e.eventType === actionType && e.cnNumber === null);
    if (event?.eventDateTime) return this.toOptionalDate(event.eventDateTime);
    if (actionType === 'ARRIVE') return this.toOptionalDate(routeSegment.vehicleArrivedAt);
    if (actionType === 'DEPARTURE') return this.toOptionalDate(routeSegment.vehicleDepartedAt);
    if (actionType === 'LOAD') return this.toOptionalDate(routeSegment.loadStartAt);
    return this.toOptionalDate(routeSegment.unloadStartAt);
  }

  private getUnloadQuantityValidators(cnNumber: string) {
    const loadedState = this.loadedCnState.get(cnNumber);
    return loadedState ? [Validators.max(loadedState.loadedQty)] : [];
  }



  private resolveSegmentLoadQuantity(segment: TripRouteSegment): number {
    const cnCount = segment.loadCns?.length || 1;
    return Number(segment.pickupWeight || 0) / cnCount;
  }

  private validateTripExecutionAction(actionInput: TripExecutionActionDialogInput): boolean {
    if (!this.validateDateTimeOrder(actionInput)) {
      return false;
    }

    if (actionInput.actionType === 'ARRIVE' || actionInput.actionType === 'DEPARTURE' || actionInput.actionType === 'SKIP') {
      return true;
    }

    const cnActionType: 'LOAD' | 'UNLOAD' = actionInput.actionType === 'LOAD' ? 'LOAD' : 'UNLOAD';

    const rowsToSubmit = this.getRowsToSubmit(cnActionType);
    if (!rowsToSubmit.length) {
      this.utilityService.showWarn(
        this.t('errorMessages.fillAnyCnToSubmit', 'Please fill at least one CN row to submit.')
      );
      return false;
    }

    const incompleteRow = rowsToSubmit.find((itemForm) => {
      const values = this.getActionRowValues(itemForm, cnActionType);
      return !values.dateValue || !values.qtyValue;
    });

    if (incompleteRow) {
      const values = this.getActionRowValues(incompleteRow, cnActionType);
      if (!values.dateValue) {
        values.dateControl.setErrors({ ...(values.dateControl.errors || {}), required: true });
        values.dateControl.markAsTouched();
      }

      if (!values.qtyValue) {
        values.qtyControl.setErrors({ ...(values.qtyControl.errors || {}), required: true });
        values.qtyControl.markAsTouched();
      }

      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return false;
    }

    const invalidInputRow = rowsToSubmit.find((itemForm) => {
      const values = this.getActionRowValues(itemForm, cnActionType);
      values.qtyControl.updateValueAndValidity({ emitEvent: false });
      return values.qtyControl.invalid;
    });

    if (invalidInputRow) {
      const values = this.getActionRowValues(invalidInputRow, cnActionType);
      values.qtyControl.markAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return false;
    }

    if (cnActionType === 'LOAD') {
      const overPkgCn = rowsToSubmit.find((itemForm) => {
        const totalPkg = itemForm.controls.totalPackages.value;
        const loadQty = Number(itemForm.controls.loadQty.value || 0);
        return totalPkg != null && totalPkg > 0 && loadQty > totalPkg;
      });

      if (overPkgCn) {
        overPkgCn.controls.loadQty.setErrors({
          ...(overPkgCn.controls.loadQty.errors || {}),
          max: true
        });
        this.utilityService.showWarn(
          this.t('errorMessages.loadQtyExceedsTotalPackages', 'Load quantity cannot be more than total packages.')
        );
        return false;
      }
      return true;
    }

    this.podMissingUploadCns.clear();
    rowsToSubmit.forEach((itemForm) => {
      const cnNumber = itemForm.controls.cnNumber.value;
      if (this.getPodFilesForCn(cnNumber).length === 0) {
        this.podMissingUploadCns.add(cnNumber);
      }
    });
    this.cdr.markForCheck();

    if (this.podMissingUploadCns.size > 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.podDocumentRequired', 'Please upload POD documents for all CN rows.')
      );
      return false;
    }

    const invalidCn = rowsToSubmit.find((itemForm) => {
      const cnNumber = itemForm.controls.cnNumber.value;
      return !this.isConsignmentLoadedBeforeSegment(cnNumber, actionInput.routeSegment);
    });

    if (invalidCn) {
      invalidCn.controls.unloadQty.setErrors({
        ...(invalidCn.controls.unloadQty.errors || {}),
        notLoaded: true
      });
      this.utilityService.showWarn(
        this.t('errorMessages.cnNotLoadedBeforeUnload', 'CN cannot be unloaded before it is loaded.')
      );
      return false;
    }

    const overQtyCn = rowsToSubmit.find((itemForm) => {
      const cnNumber = itemForm.controls.cnNumber.value;
      const loadedState = this.loadedCnState.get(cnNumber);
      const unloadQty = Number(itemForm.controls.unloadQty.value || 0);
      return !!loadedState && unloadQty > loadedState.loadedQty;
    });

    if (overQtyCn) {
      overQtyCn.controls.unloadQty.setErrors({
        ...(overQtyCn.controls.unloadQty.errors || {}),
        max: true
      });
      this.utilityService.showWarn(
        this.t('errorMessages.unloadQtyExceedsLoadQty', 'Unload quantity cannot be more than load quantity.')
      );
      return false;
    }

    return true;
  }

  private validateDateTimeOrder(actionInput: TripExecutionActionDialogInput): boolean {
    const { actionType, routeSegment } = actionInput;
    const formValue = this.tripExecutionActionForm.getRawValue();
    const now = new Date();

    if (actionType === 'ARRIVE' || actionType === 'DEPARTURE' || actionType === 'SKIP') {
      const enteredDate = formValue.eventDateTime ? new Date(formValue.eventDateTime) : null;
      if (enteredDate && enteredDate > now) {
        this.tripExecutionActionForm.controls.eventDateTime.setValue(now);
      }
    }

    if (actionType === 'LOAD') {
      const rowsToSubmit = this.getRowsToSubmit('LOAD');
      for (const itemForm of rowsToSubmit) {
        const loadDate = itemForm.controls.loadDateTime.value ? new Date(itemForm.controls.loadDateTime.value) : null;
        if (loadDate && loadDate > now) {
          itemForm.controls.loadDateTime.setValue(now);
        }
      }
    }

    if (actionType === 'UNLOAD') {
      const rowsToSubmit = this.getRowsToSubmit('UNLOAD');
      for (const itemForm of rowsToSubmit) {
        const unloadDate = itemForm.controls.unloadDateTime.value ? new Date(itemForm.controls.unloadDateTime.value) : null;
        if (unloadDate && unloadDate > now) {
          itemForm.controls.unloadDateTime.setValue(now);
        }
      }
    }

    if (actionType === 'ARRIVE') {
      const enteredDate = formValue.eventDateTime ? new Date(formValue.eventDateTime) : null;
      if (!enteredDate) return true;
      const currentIndex = this.routeSegments.findIndex(
        s => this.getRouteSegmentId(s) === this.getRouteSegmentId(routeSegment)
      );
      if (currentIndex > 0) {
        const prevDeparted = this.toOptionalDate(this.routeSegments[currentIndex - 1].vehicleDepartedAt);
        if (prevDeparted && enteredDate <= prevDeparted) {
          this.tripExecutionActionForm.controls.eventDateTime.setErrors({ dateOrder: true });
          this.tripExecutionActionForm.controls.eventDateTime.markAsTouched();
          this.utilityService.showWarn(
            this.t('errorMessages.arrivalMustBeAfterPreviousDeparture', 'Arrival time must be after the previous stop\'s departure time.')
          );
          return false;
        }
      }
      return true;
    }

    if (actionType === 'LOAD') {
      const arrivedAt = this.toOptionalDate(routeSegment.vehicleArrivedAt);
      if (!arrivedAt) return true;
      const rowsToSubmit = this.getRowsToSubmit('LOAD');
      for (const itemForm of rowsToSubmit) {
        const loadDate = itemForm.controls.loadDateTime.value
          ? new Date(itemForm.controls.loadDateTime.value) : null;
        if (loadDate && loadDate <= arrivedAt) {
          itemForm.controls.loadDateTime.setErrors({ dateOrder: true });
          itemForm.controls.loadDateTime.markAsTouched();
          this.utilityService.showWarn(
            this.t('errorMessages.loadMustBeAfterArrival', 'Load time must be after the arrival time.')
          );
          return false;
        }
      }
      return true;
    }

    if (actionType === 'UNLOAD') {
      const arrivedAt = this.toOptionalDate(routeSegment.vehicleArrivedAt);
      const loadEndAt = this.toOptionalDate(routeSegment.loadEndAt);
      const compareDate = loadEndAt || arrivedAt;
      if (!compareDate) return true;
      const errorMsg = loadEndAt
        ? this.t('errorMessages.unloadMustBeAfterLoad', 'Unload time must be after the load time.')
        : this.t('errorMessages.unloadMustBeAfterArrival', 'Unload time must be after the arrival time.');
      const rowsToSubmit = this.getRowsToSubmit('UNLOAD');
      for (const itemForm of rowsToSubmit) {
        const unloadDate = itemForm.controls.unloadDateTime.value
          ? new Date(itemForm.controls.unloadDateTime.value) : null;
        if (unloadDate && unloadDate <= compareDate) {
          itemForm.controls.unloadDateTime.setErrors({ dateOrder: true });
          itemForm.controls.unloadDateTime.markAsTouched();
          this.utilityService.showWarn(errorMsg);
          return false;
        }
      }
      return true;
    }

    if (actionType === 'DEPARTURE' || actionType === 'SKIP') {
      const enteredDate = formValue.eventDateTime ? new Date(formValue.eventDateTime) : null;
      if (!enteredDate) return true;

      const arrivedAt = this.toOptionalDate(routeSegment.vehicleArrivedAt);
      if (arrivedAt && enteredDate <= arrivedAt) {
        this.tripExecutionActionForm.controls.eventDateTime.setErrors({ dateOrder: true });
        this.tripExecutionActionForm.controls.eventDateTime.markAsTouched();
        this.utilityService.showWarn(
          actionType === 'SKIP'
            ? this.t('errorMessages.skipMustBeAfterArrival', 'Skip time must be after the arrival time.')
            : this.t('errorMessages.departureMustBeAfterArrival', 'Departure time must be after the arrival time.')
        );
        return false;
      }

      if (actionType === 'DEPARTURE') {
        const events: any[] = (routeSegment as any).operationEvents || [];
        const skipEvent = events.find((e: any) => e.eventType === 'SKIP');
        const skipAt = skipEvent ? this.toOptionalDate(skipEvent.eventDateTime || skipEvent.createdAt) : null;
        if (skipAt && enteredDate <= skipAt) {
          this.tripExecutionActionForm.controls.eventDateTime.setErrors({ dateOrder: true });
          this.tripExecutionActionForm.controls.eventDateTime.markAsTouched();
          this.utilityService.showWarn(
            this.t('errorMessages.departureMustBeAfterSkip', 'Departure time must be after the skip time.')
          );
          return false;
        }

        const loadEndAt = this.toOptionalDate(routeSegment.loadEndAt);
        if (loadEndAt && enteredDate <= loadEndAt) {
          this.tripExecutionActionForm.controls.eventDateTime.setErrors({ dateOrder: true });
          this.tripExecutionActionForm.controls.eventDateTime.markAsTouched();
          this.utilityService.showWarn(
            this.t('errorMessages.departureMustBeAfterLoad', 'Departure time must be after the load time.')
          );
          return false;
        }

        const unloadEndAt = this.toOptionalDate(routeSegment.unloadEndAt);
        if (unloadEndAt && enteredDate <= unloadEndAt) {
          this.tripExecutionActionForm.controls.eventDateTime.setErrors({ dateOrder: true });
          this.tripExecutionActionForm.controls.eventDateTime.markAsTouched();
          this.utilityService.showWarn(
            this.t('errorMessages.departureMustBeAfterUnload', 'Departure time must be after the unload time.')
          );
          return false;
        }
      }

      return true;
    }

    return true;
  }

  private isConsignmentLoadedBeforeSegment(cnNumber: string, routeSegment: TripRouteSegment): boolean {
    const currentSequence = routeSegment.sequence || 0;
    const loadedState = this.loadedCnState.get(cnNumber);

    if (loadedState && loadedState.routeSegmentSequence <= currentSequence) return true;

    return this.routeSegments.some((segment) => {
      const segmentSequence = segment.sequence || 0;
      return segmentSequence < currentSequence && (segment.loadCns || []).some((cn) => this.getConsignmentNumber(cn) === cnNumber);
    });
  }

  private hydrateLoadedCnState(): void {
    this.loadedCnState.clear();
    const segments = this.routeSegments;

    segments.forEach((segment) => {
      const seq = segment.sequence || 0;
      const events: any[] = (segment as any).operationEvents || [];

      // 1. Check saved operation events for LOAD
      events.forEach((ev: any) => {
        if (ev.eventType === 'LOAD' && ev.cnNumber) {
          const qty = ev.qty != null ? Number(ev.qty) : null;
          if (qty != null) {
            this.loadedCnState.set(ev.cnNumber, {
              loadedQty: qty,
              routeSegmentSequence: seq
            });
          }
        }
      });

      // 2. Check segment loadCns for any CNs not yet in map
      const loadCns = segment.loadCns || [];
      loadCns.forEach((cn) => {
        const cnNumber = this.getConsignmentNumber(cn);
        if (cnNumber && !this.loadedCnState.has(cnNumber)) {
          const pkgs = this.getConsignmentTotalPackages(cn);
          const ghus = this.getGhusForConsignment(cn, segment);
          const qty = ghus.length > 0 ? ghus.length : (pkgs ?? 0);
          this.loadedCnState.set(cnNumber, {
            loadedQty: qty,
            routeSegmentSequence: seq
          });
        }
      });
    });
  }

  private captureTripExecutionActionState(payload: TripExecutionSubmitPayload): void {
    if (payload.eventType !== 'LOAD' || !Array.isArray(payload.data)) return;

    const routeSegment = this.selectedRouteSegment();
    const routeSegmentSequence = routeSegment?.sequence || 0;

    (payload.data as TripExecutionLoadData[]).forEach((item) => {
      this.loadedCnState.set(item.cnNumber, {
        loadedQty: item.loadQty,
        routeSegmentSequence
      });
    });
  }

  private resetTripExecutionActionForm(): void {
    this.tripExecutionActionForm.controls.eventDateTime.enable({ emitEvent: false });
    this.tripExecutionActionForm.controls.remarks.enable({ emitEvent: false });
    this.tripExecutionActionForm.controls.eventDateTime.clearValidators();
    this.tripExecutionActionForm.controls.eventDateTime.reset(null);
    this.tripExecutionActionForm.controls.eventDateTime.updateValueAndValidity();
    this.tripExecutionActionForm.controls.remarks.clearValidators();
    this.tripExecutionActionForm.controls.remarks.reset('');
    this.executionItems.clear();
    this.podFilesByCn.clear();
    this.podMissingUploadCns.clear();
    this.availableGhusByCn.clear();
    this.selectedGhusByCn.clear();
    this.showGhuSelectionDialog.set(false);
    this.showDamageDialog.set(false);
    this.showPodUploadDialog.set(false);
    this.currentPodUploadCnNumber.set(null);
  }

  private getTripExecutionActionDialogInput(): TripExecutionActionDialogInput | null {
    const tripId = this.selectedTrip?.id;
    const routeSegment = this.selectedRouteSegment();
    const actionType = this.currentAction();

    if (!tripId || !routeSegment || !actionType) return null;
    return { tripId, routeSegment, actionType };
  }

  private buildTripExecutionPayloadData(
    actionType: TripExecutionActionType
  ): TripExecutionEventData | TripExecutionLoadData[] | TripExecutionUnloadData[] {
    const formValue = this.tripExecutionActionForm.getRawValue();

    if (actionType === 'ARRIVE' || actionType === 'DEPARTURE' || actionType === 'SKIP') {
      return {
        eventDateTime: this.toIsoDateTime(formValue.eventDateTime),
        remarks: formValue.remarks?.trim() || '',
      };
    }

    if (actionType === 'LOAD') {
      return this.getRowsToSubmit('LOAD').map((itemForm) => ({
        cnNumber: itemForm.controls.cnNumber.value,
        loadDateTime: this.toIsoDateTime(itemForm.controls.loadDateTime.value),
        loadQty: Number(itemForm.controls.loadQty.value),
        remarks: itemForm.controls.remarks.value?.trim() || ''
      }));
    }

    return this.getRowsToSubmit('UNLOAD').map((itemForm) => ({
      cnNumber: itemForm.controls.cnNumber.value,
      unloadDateTime: this.toIsoDateTime(itemForm.controls.unloadDateTime.value),
      unloadQty: Number(itemForm.controls.unloadQty.value),
      podOk: !!itemForm.controls.podOk.value,
      podStatus: itemForm.controls.podOk.value ? 'OK' as const : 'NOT_OK' as const,
      podDocuments: this.buildPodDocumentsMeta(itemForm.controls.cnNumber.value),
      remarks: itemForm.controls.remarks.value?.trim() || ''
    }));
  }

  private getRowsToSubmit(actionType: 'LOAD' | 'UNLOAD'): TripExecutionItemFormGroup[] {
    return this.executionItems.controls.filter((itemForm) => {
      if (itemForm.disabled) return false;

      if (actionType === 'LOAD') {
        const hasDate = !!itemForm.controls.loadDateTime.value;
        const hasQty = !!itemForm.controls.loadQty.value;
        return hasDate || hasQty;
      }

      const hasDate = !!itemForm.controls.unloadDateTime.value;
      const hasQty = !!itemForm.controls.unloadQty.value;
      return hasDate || hasQty;
    });
  }

  private getActionRowValues(itemForm: TripExecutionItemFormGroup, actionType: 'LOAD' | 'UNLOAD') {
    if (actionType === 'LOAD') {
      return {
        dateValue: itemForm.controls.loadDateTime.value,
        qtyValue: itemForm.controls.loadQty.value,
        dateControl: itemForm.controls.loadDateTime,
        qtyControl: itemForm.controls.loadQty,
      };
    }

    return {
      dateValue: itemForm.controls.unloadDateTime.value,
      qtyValue: itemForm.controls.unloadQty.value,
      dateControl: itemForm.controls.unloadDateTime,
      qtyControl: itemForm.controls.unloadQty,
    };
  }

  openPodUploadDialog(rowIndex: number): void {
    const itemForm = this.executionItems.at(rowIndex);
    const cnNumber = itemForm?.controls.cnNumber.value;
    if (!cnNumber || itemForm.disabled) return;

    this.currentPodUploadCnNumber.set(cnNumber);
    this.showPodUploadDialog.set(true);
    this.cdr.markForCheck();
  }

  closePodUploadDialog(): void {
    this.showPodUploadDialog.set(false);
    this.currentPodUploadCnNumber.set(null);
    this.cdr.markForCheck();
  }

  onPodUploadDialogVisibleChange(visible: boolean): void {
    if (!visible) {
      this.closePodUploadDialog();
      return;
    }

    this.showPodUploadDialog.set(true);
  }

  onPodFilesChange(files: UploadedFile[]): void {
    const cnNumber = this.currentPodUploadCnNumber();
    if (!cnNumber) return;

    this.podFilesByCn.set(cnNumber, [...files]);
    if (files.length > 0) {
      this.podMissingUploadCns.delete(cnNumber);
    }
    this.cdr.markForCheck();
  }

  onPodFilePreview(_file: UploadedFile): void {
    // Preview is handled inside shared file upload component.
  }

  onPodFileDownload(_file: UploadedFile): void {
    // Download is handled inside shared file upload component.
  }

  onPodFileDelete(_fileId: string): void {
    // filesChange emits the latest list; no extra handling needed.
  }

  getCurrentPodFiles(): UploadedFile[] {
    const cnNumber = this.currentPodUploadCnNumber();
    return cnNumber ? this.getPodFilesForCn(cnNumber) : [];
  }

  getPodFilesForCn(cnNumber: string): UploadedFile[] {
    return this.podFilesByCn.get(cnNumber) || [];
  }

  isPodMissingForCn(cnNumber: string): boolean {
    return this.podMissingUploadCns.has(cnNumber);
  }

  getPodFileCount(cnNumber: string): number {
    return this.getPodFilesForCn(cnNumber).length;
  }

  isExecutionRowSaved(rowIndex: number): boolean {
    return this.executionItems.at(rowIndex)?.disabled || false;
  }

  getExecutionRowSubmitStatusLabel(rowIndex: number): string {
    return this.isExecutionRowSaved(rowIndex)
      ? this.t('label.saved', 'Saved')
      : this.t('label.pending', 'Pending');
  }

  getPodStatusLabel(rowIndex: number): string {
    const podOk = this.executionItems.at(rowIndex)?.controls.podOk.value;
    return podOk ? this.t('label.podOk', 'OK') : this.t('label.podNotOk', 'Not OK');
  }

  private mapExistingPodFiles(files: any[]): UploadedFile[] {
    if (!Array.isArray(files)) return [];

    return files.map((file: any) => ({
      id: file.id || crypto.randomUUID(),
      name: file.name || file.documentName || file.documentNumber || this.t('label.document', 'Document'),
      size: file.size && file.size > 0 ? file.size : 1,
      type: file.type || '',
      lastModified: file.lastModified || 0,
      objectURL: file.signedUrl || file.attachmentUrl || '',
      originalFile: null,
      documentType: file.documentType,
      documentNumber: file.documentNumber || file.documentName,
      description: file.description,
      attachmentUrl: file.attachmentUrl,
      signedUrl: file.signedUrl
    }));
  }

  private buildPodDocumentsMeta(cnNumber: string): Array<{
    id?: string;
    documentType?: string;
    documentNumber?: string;
    description?: string;
    uniqueId?: string;
  }> {
    return this.getPodFilesForCn(cnNumber).map((file) => ({
      id: file.id,
      documentType: file.documentType,
      documentNumber: file.documentNumber || file.name,
      description: file.description
    }));
  }

  private buildTripExecutionRequestBody(
    payload: TripExecutionSubmitPayload,
    actionInput: TripExecutionActionDialogInput
  ): FormData {
    const formData = new FormData();

    if (actionInput.actionType === 'UNLOAD' && Array.isArray(payload.data)) {
      const unloadData = payload.data as TripExecutionUnloadData[];
      const filesWithMeta: Array<{
        file: File;
        meta: { documentType?: string; documentNumber?: string; description?: string; cnNumber?: string; id?: string; uniqueId?: string };
      }> = [];

      unloadData.forEach((item) => {
        const files = this.getPodFilesForCn(item.cnNumber);
        const podDocuments: Array<{ id?: string; documentType?: string; documentNumber?: string; description?: string; uniqueId?: string }> = [];

        files.forEach((file) => {
          const meta = {
            id: file.id,
            documentType: file.documentType,
            documentNumber: file.documentNumber || file.name,
            description: file.description
          };

          if (file.originalFile instanceof File) {
            const uniqueId = crypto.randomUUID();
            filesWithMeta.push({
              file: file.originalFile,
              meta: { ...meta, uniqueId, cnNumber: item.cnNumber }
            });
            podDocuments.push({ ...meta, uniqueId });
            return;
          }

          podDocuments.push(meta);
        });

        item.podDocuments = podDocuments;
      });

      filesWithMeta.forEach((item) => {
        const fileName = item.file.name || 'pod-file';
        const uniqueName = item.meta.uniqueId ? `${item.meta.uniqueId}_${fileName}` : fileName;
        formData.append('files', item.file, uniqueName);
        formData.append('filesMeta', JSON.stringify(item.meta));
      });
    }

    formData.append('data', JSON.stringify(payload));
    return formData;
  }

  private toIsoDateTime(value: Date | string | null): string {
    return value ? new Date(value).toISOString() : '';
  }

  private refreshTripAndKeepDialog(): void {
    const tripId = this.selectedTrip?.id;
    if (!tripId) return;

    const payloadObj = this.buildPayloadDetails({}, true) as any;
    delete payloadObj.filters;
    this.loadingTrip.set(true);
    this.tripService.detailTrip(tripId, payloadObj).subscribe({
      next: (res: any) => {
        const tripData = res?.data?.data || res?.data;
        if (tripData) {
          this.selectedTrip = tripData;
          this.hydrateLoadedCnState();
        }
        this.loadingTrip.set(false);
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingTrip.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  viewCancelledTrips(event: any): void {
    const payload = { filters: { isCancelled: true } };
    this.getData(payload);
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  getData(payload: any): void {
    const payloadObj = this.buildPayload();
    payloadObj.filters = { ...payloadObj.filters, ...(payload?.filters || {}) };

    this.executionService.getTrip(payloadObj).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error fetching trip execution data:', err);
        this.utilityService.showError(
          this.t('errorMessages.tripDataFetchFailed', 'Error fetching trip data.')
        );
        this.cdr.markForCheck();
      },
    });
  }

  private resolveSelectedRow(row: any): any {
    return Array.isArray(row) ? row[0] : row;
  }

  private toOptionalDate(value: any): Date | null {
    if (!value) return null;
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  openStartTripDialog(row: any): void {
    const selected = this.resolveSelectedRow(row);
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row first')
      );
      return;
    }

    this.selectedTrip = selected;
    this.startTripForm.reset({
      startDate: this.toOptionalDate(selected?.startDate) || new Date(),
      remark: ''
    });
    this.showStartTripDialog = true;
  }

  closeStartTripDialog(): void {
    this.showStartTripDialog = false;
    this.isStartingTrip = false;
    this.startTripForm.reset({ startDate: null, remark: '' });
  }

  confirmStartTrip(): void {
    if (this.startTripForm.invalid) {
      this.startTripForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.startDateRequired', 'Please select start date')
      );
      return;
    }

    const payloadValue = this.startTripForm.value;
    let startDateObj = new Date(payloadValue.startDate);
    const now = new Date();
    if (startDateObj > now) {
      startDateObj = now;
      this.startTripForm.get('startDate')?.setValue(now);
    }

    const payload: { startDate: string; remark?: string } = {
      startDate: startDateObj.toISOString()
    };
    const remark = payloadValue.remark?.trim();
    if (remark) payload.remark = remark;

    this.isStartingTrip = true;
    this.tripService.startTrip(this.selectedTrip.id, payload).subscribe({
      next: (res: any) => {
        this.isStartingTrip = false;
        this.utilityService.showSuccess(
          res?.message || this.t('successMessages.tripStarted', 'Trip started successfully')
        );
        this.closeStartTripDialog();
        this.getData(this.lastPayload);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isStartingTrip = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.startTripFailed', 'Start trip failed')
        );
        this.cdr.markForCheck();
      }
    });
  }

  openEndTripDialog(row: any): void {
    const selected = this.resolveSelectedRow(row);
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row first')
      );
      return;
    }

    this.selectedTrip = selected;
    this.endTripForm.reset({
      endDate: this.toOptionalDate(selected?.endDate) || new Date(),
      remark: ''
    });
    this.showEndTripDialog = true;
  }

  closeEndTripDialog(): void {
    this.showEndTripDialog = false;
    this.isEndingTrip = false;
    this.endTripForm.reset({ endDate: null, remark: '' });
  }

  confirmEndTrip(): void {
    if (this.endTripForm.invalid) {
      this.endTripForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.endDateRequired', 'Please select end date')
      );
      return;
    }

    const payloadValue = this.endTripForm.value;
    let endDateObj = new Date(payloadValue.endDate);
    const now = new Date();
    if (endDateObj > now) {
      endDateObj = now;
      this.endTripForm.get('endDate')?.setValue(now);
    }

    const payload: { endDate: string; remark?: string } = {
      endDate: endDateObj.toISOString()
    };
    const remark = payloadValue.remark?.trim();
    if (remark) payload.remark = remark;

    this.isEndingTrip = true;
    this.tripService.endTrip(this.selectedTrip.id, payload).subscribe({
      next: (res: any) => {
        this.isEndingTrip = false;
        this.utilityService.showSuccess(
          res?.message || this.t('successMessages.tripEnded', 'Trip ended successfully')
        );
        this.closeEndTripDialog();
        this.getData(this.lastPayload);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isEndingTrip = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.endTripFailed', 'End trip failed')
        );
        this.cdr.markForCheck();
      }
    });
  }

  openCancelTripDialog(row: any): void {
    const selected = this.resolveSelectedRow(row);
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row first')
      );
      return;
    }

    this.selectedTrip = selected;
    this.cancelTripForm.reset({ reason: '' });
    this.showCancelTripDialog = true;
    this.cdr.markForCheck();
  }

  closeCancelTripDialog(): void {
    this.showCancelTripDialog = false;
    this.isCancellingTrip = false;
    this.cancelTripForm.reset({ reason: '' });
    this.cdr.markForCheck();
  }

  onCancelTripDialogVisibleChange(visible: boolean): void {
    if (!visible) {
      this.closeCancelTripDialog();
      return;
    }

    this.showCancelTripDialog = true;
  }

  confirmCancelTrip(): void {
    if (this.cancelTripForm.invalid) {
      this.cancelTripForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.reasonRequired', 'Please enter a reason')
      );
      return;
    }

    const reason = this.cancelTripForm.get('reason')?.value?.trim();
    this.isCancellingTrip = true;
    this.tripService.cancelTrip(this.selectedTrip.id, { reason }).subscribe({
      next: (res: any) => {
        this.isCancellingTrip = false;
        this.utilityService.showSuccess(
          res?.message || this.t('successMessages.tripCancelled', 'Trip cancelled successfully')
        );
        this.closeCancelTripDialog();
        this.getData(this.lastPayload);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isCancellingTrip = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.cancelTripFailed', 'Cancel failed')
        );
        this.cdr.markForCheck();
      }
    });
  }

  openTripEventDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row to update.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.selectedTrip = selected;
    const tripEvents = selected.tripEvents || [];

    if (tripEvents.length === 0) {
      this.currentLatestEventId = null;
    } else {
      const latestEvent = tripEvents.reduce((prev: any, curr: any) => {
        return new Date(curr.eventDate) > new Date(prev.eventDate) ? curr : prev;
      });
      this.currentLatestEventId = latestEvent.eventId;
    }

    this.tripEventForm.reset({
      eventName: '',
      subEventId: '',
      eventDate: new Date(),
      remark: ''
    });
    this.showTripEventDialog = true;
    this.cdr.markForCheck();
  }

  submitTripEvent(): void {
    if (this.tripEventForm.invalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    let eventDateValue = this.tripEventForm.get('eventDate')?.value;
    const now = new Date();
    if (eventDateValue && new Date(eventDateValue) > now) {
      eventDateValue = now;
      this.tripEventForm.get('eventDate')?.setValue(now);
    }

    const payload = {
      tripId: this.selectedTrip.id,
      eventId: this.tripEventForm.get('eventName')?.value,
      subEventId: this.tripEventForm.get('subEventId')?.value || null,
      eventDate: this.tripEventForm.get('eventDate')?.value,
      remark: this.tripEventForm.get('remark')?.value || '',
    };

    this.executionService.addTripEvent(payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message || this.t('successMessages.tripEventAdded', 'Trip Event added successfully')
        );
        this.closeTripEventDialog();
        this.getData(this.lastPayload);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        const errorMessage = err?.error?.message || this.t('errorMessages.tripEventAddFailed', 'Error adding trip event');
        this.utilityService.showError(errorMessage);
        this.cdr.markForCheck();
      }
    });
  }

  closeTripEventDialog(): void {
    this.showTripEventDialog = false;
    this.tripEventForm.reset({
      eventName: null,
      subEventId: null,
      eventDate: null,
      remark: ''
    });
    this.selectedTrip = null;
    this.currentLatestEventId = null;
    this.filteredEventOptions = [];
    this.cdr.markForCheck();
  }

  buildPayloadDetails(extra = {}, includeDocuments = false): any {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      filters: {
        status: { codeValue: { in: ['Started', 'Released'] } },
        isCancelled: false
      },
      "select": {
        id:true,
        tripNumber:true,
        "tripEvents": true,
        ...(includeDocuments ? { routeSegment: { include: { operationEvents: { include: { podDocuments: true } } } } } : {}),
      }
    };
  }

  buildPayload(extra = {}, includeDocuments = false): any {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      filters: {
        status: { codeValue: { in: ['Started', 'Released'] } },
        isCancelled: false
      },
      "include": {
        "tripEvents": true,
        ...(includeDocuments ? { routeSegment: { include: { operationEvents: { include: { podDocuments: true } } } } } : {}),
        "status": {
          "select": {
            "codeValue": true
          }
        },
        "vehicleType": {
          "select": {
            "vehicleType": true,
            "capacity": true
          }
        },
        "vendor": {
          "select": {
            "id": true,
            "name": true,
            "code": true
          }
        },
        "vehicle": {
          "select": {
            "vehicleNumber": true
          }
        },
        "driver": {
          "select": {
            "nameCode": true
          }
        },
        branch: { select: { id: true, branchName: true, branchCode: true } },
        "tripHandlers": {
          "include": {
            "bid": {
              "include": {
                "bidSuppliers": {
                  "include": {
                    vendor: true,
                    "bidSupplierResponses": true
                  }
                }
              }
            },
            "details": {
              "include": {
                "role": {
                  "select": {
                    "id": true,
                    "roleName": true
                  }
                },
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
        "tripEquipments": {
          "include": {
            "bid": {
              "include": {
                "bidSuppliers": {
                  "include": {
                    vendor: true,
                    "bidSupplierResponses": true
                  }
                }
              }
            },
            "details": {
              "include": {
                "equipment": {
                  "select": {
                    "id": true,
                    "itemId": true,
                    "nameCode": true
                  }
                },
                "equipmentInfo": {
                  "select": {
                    "operatorName": true,
                    "operatorContact": true,
                    "equipmentSrNo": true,
                  }
                }
              }
            }
          }
        },
        "bid": {
          "where": {
            "tripHandler": null,
            "tripEquipment": null
          },
          "include": {
            "bidSuppliers": {
              "include": {
                vendor: true,
                "bidSupplierResponses": true
              }
            }
          }
        },
        "tripSheet": {
          "include": {
            "vehicle": {
              "select": {
                "id": true,
                "vehicleNumber": true,
              }
            },
            "driver": {
              "select": {
                "id": true,
                "nameCode": true
              }
            }
          }
        }
      }
    };
  }
}




