import { TranslationService } from '@/core/i18n/translation.service';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy, inject, signal, computed, ViewChild, effect, untracked, Input } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { UtilityService } from '@/layout/service/utility.service';
import { FormArray, FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { TooltipModule } from 'primeng/tooltip';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { DropdownModule } from 'primeng/dropdown';
import { SelectButtonModule } from 'primeng/selectbutton';
import { CheckboxModule } from 'primeng/checkbox';
import { ProgressBarModule } from 'primeng/progressbar';
import { SplitterModule } from 'primeng/splitter';
import { finalize, Subscription } from 'rxjs';
import { FileUploadComponent, FileUploadConfig, UploadedFile } from '@/shared/components/file-upload';
import { SimpleDocumentUploadComponent } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { ExecutionService } from '../../execution.service';
import { TripService } from '@/pages/masterData/fleet/trip/trip.service';
import { HubManagementService } from '@/pages/operations/hub-management/hub.service';
import { QUICK_CODE_ENDPOINTS, GHU_ENDPOINTS, EVENT_ENDPOINTS, SUB_EVENT_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TripPodUploadDialogComponent } from './components/trip-pod-upload-dialog/trip-pod-upload-dialog.component';
import { TripTranshipmentComponent } from '@/shared/components/trip-transhipment/trip-transhipment.component';
import { ScannerService } from '@/core/services/scanner.service';
import { DynamicMapViewerComponent, DynamicMapPoint, DynamicMapVehicleMarker } from '@/shared/components/dynamic-map-viewer/dynamic-map-viewer.component';

type TripExecutionActionType = 'ARRIVE' | 'LOAD' | 'UNLOAD' | 'DEPARTURE' | 'SKIP';

export interface TripExecutionGhuDetail {
  ghuId?: string;
  id?: string;
  ghuName?: string;
  ghuCode?: string;
  ghuDescription?: string;
  ghuNameCode?: string;
  depsCount?: number;
  quantity?: number;
  totalPackages?: number | null;
  weight?: number;
  totalWeight?: number;
  totalVolume?: number;
  serials?: string[];
  labelSerials?: string[];
  labelSerialDetails?: Array<{
    id?: string;
    serialNo?: string;
    depsCount?: number;
  }>;
}

interface TripExecutionConsignmentRecord {
  cnId?: string;
  cnNumber: string;
  depsCount?: number;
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
  podStatusId?: string | null;
  podStatus?: string | null;
  podStatusValue?: string | null;
  podStatusName?: string | null;
  podStatusDetails?: any;
  remarks?: string;
}

export interface GhuTypeSummaryItem {
  name: string;
  count: number;
  serials: string[];
}

export interface CnGhuSummaryResult {
  totalSerials: number;
  totalGhuTypes: number;
  items: GhuTypeSummaryItem[];
  summaryText: string;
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
  operationEvents?: any[];
  events?: any[];
  latitude?: number;
  longitude?: number;
  lat?: number;
  lng?: number;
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
  ghus?: Array<{
    cnId: string;
    ghuId?: string;
    serialNo?: string;
    ghuName?: string;
  }>;
}

interface TripExecutionUnloadData {
  cnNumber: string;
  unloadDateTime: string;
  unloadQty: number;
  podOk?: boolean;
  podStatus?: 'OK' | 'NOT_OK';
  podDocuments?: Array<{
    id?: string;
    documentType?: string;
    documentNumber?: string;
    description?: string;
    uniqueId?: string;
    cnNumber?: string;
  }>;
  remarks: string;
  ghus?: Array<{
    cnId: string;
    ghuId?: string;
    serialNo?: string;
    ghuName?: string;
  }>;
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

interface GhuRowItem {
  ghuId: string;
  ghuNumber: string;
  ghuName: string;
  ghuNameCode?: string;
  cnId: string;
  cnNumber: string;
  totalPackages?: number;
  consignment: TripExecutionConsignment;
  routeSegment: TripRouteSegment;
}

export interface ExcessGhuItem {
  id: string;
  ghuSl: string;
  ghuId?: string;
  ghuName: string;
  selectedGhuOption?: any;
  cnNumber: string;
  cnId: string;
}

@Component({
  selector: 'app-trip-execution-detail',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    ConfirmDialogModule,
    DialogModule,
    InputTextModule,
    ButtonModule,
    ReactiveFormsModule,
    FormsModule,
    CommonModule,
    DatePickerModule,
    TableModule,
    TextareaModule,
    InputNumberModule,
    TooltipModule,
    ToggleSwitchModule,
    TagModule,
    SimpleDocumentUploadComponent,
    CheckboxModule,
    DropdownModule,
    SelectButtonModule,
    ProgressBarModule,
    SplitterModule,
    LazyDropdownComponent,
    TripPodUploadDialogComponent,
    SortableFilterTableComponent,
    TripTranshipmentComponent,
    DynamicMapViewerComponent
  ],
  templateUrl: './trip-execution-detail.component.html',
  styleUrl: './trip-execution-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripExecutionDetailComponent implements OnInit, OnDestroy {
  private translationService = inject(TranslationService);
  private utilityService = inject(UtilityService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private tripService = inject(TripService);
  private executionService = inject(ExecutionService);
  private hubManagementService = inject(HubManagementService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);

  private scannerService = inject(ScannerService);
  private sanitizer = inject(DomSanitizer);
  tripId: string | null = null;
  selectedTrip: any = null;
  loadingTrip = signal<boolean>(false);

  showVehicleBalanceDialog = signal<boolean>(false);
  vehicleBalanceItems = signal<any[]>([]);
  showMapViewDialog = signal<boolean>(false);
  showLeftPane = signal<boolean>(true);
  selectedCnForRightPane = signal<any>(null);

  // Resizable pane widths (in pixels)
  leftPaneWidth = signal<number>(200);
  rightPaneWidth = signal<number>(290);
  private isDraggingLeft = false;
  private isDraggingRight = false;
  private startX = 0;
  private initialWidth = 0;

  startResizeLeft(event: MouseEvent) {
    event.preventDefault();
    this.isDraggingLeft = true;
    this.startX = event.clientX;
    this.initialWidth = this.leftPaneWidth();

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isDraggingLeft) return;
      const delta = e.clientX - this.startX;
      const newWidth = Math.max(160, Math.min(450, this.initialWidth + delta));
      this.leftPaneWidth.set(newWidth);
      this.cdr.markForCheck();
    };

    const onMouseUp = () => {
      this.isDraggingLeft = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }

  startResizeRight(event: MouseEvent) {
    event.preventDefault();
    this.isDraggingRight = true;
    this.startX = event.clientX;
    this.initialWidth = this.rightPaneWidth();

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isDraggingRight) return;
      const delta = this.startX - e.clientX; // dragging left increases right pane width
      const newWidth = Math.max(220, Math.min(550, this.initialWidth + delta));
      this.rightPaneWidth.set(newWidth);
      this.cdr.markForCheck();
    };

    const onMouseUp = () => {
      this.isDraggingRight = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }

  closeRightPane() {
    this.selectedCnForRightPane.set(null);
  }

  onCnRowClick(row: any) {
    this.selectedCnForRightPane.set(row);
  }

  getSelectedRightPaneCnNumber(): string {
    const cn = this.selectedCnForRightPane();
    return cn ? this.getConsignmentNumber(cn) : '';
  }
  isScanningActive = signal<boolean>(false);
  scannerStatus = signal<'Stopped' | 'Ready' | 'Processing'>('Stopped');
  isScannerAttached = signal<boolean>(false);
  lastScannedGhu = signal<string | null>(null);
  scannerBuffer = signal<string>('');
  private scanQueue: string[] = [];
  private isProcessingScan = false;
  private scannerSubscription: Subscription | null = null;
  private bufferSubscription: Subscription | null = null;
  private deviceAttachedSubscription: Subscription | null = null;

  // --- New Table Columns (Auto-adjusted to content width, resizable) ---
  cnColumns: SortableFilterColumn[] = [
    { key: 'cnNumber', header: 'CN Number' },
    { key: 'ghuSummary', header: 'GHU & Serials', sortable: false, filterable: true }
  ];

  ghuDetailsColumns: SortableFilterColumn[] = [
    { key: 'ghuNameCode', header: 'GHU Name', sortable: true, filterable: true },
    { key: 'ghuNumber', header: 'GHU #', sortable: true, filterable: true }
  ];

  ghuPendingColumns: SortableFilterColumn[] = [
    { key: 'checkbox', type: 'checkbox', showHeaderCheckbox: true, header: '', width: '1%', minWidth: '36px', maxWidth: '44px', align: 'center', sortable: false, filterable: false },
    { key: 'ghuNameCode', header: 'GHU Name', width: 'auto' },
    { key: 'ghuNumber', header: 'GHU #', width: '1%', minWidth: '70px' },
    { key: 'cnNumber', header: 'CN Number', width: '1%', minWidth: '100px' }
  ];

  ghuScannedColumns: SortableFilterColumn[] = [
    { key: 'checkbox', type: 'checkbox', showHeaderCheckbox: true, header: '', width: '1%', minWidth: '72px', maxWidth: '88px', align: 'left', sortable: false, filterable: false },
    { key: 'ghuNameCode', header: 'GHU Name', width: 'auto' },
    { key: 'ghuNumber', header: 'GHU #', width: '1%', minWidth: '70px' },
    { key: 'cnNumber', header: 'CN Number', width: '1%', minWidth: '100px' }
  ];

  eventHistoryColumns: SortableFilterColumn[] = [
    { key: 'sequence', header: 'Seq', width: '70px', minWidth: '60px', align: 'center', sortable: true, filterable: true },
    { key: 'location', header: 'Location', minWidth: '180px', sortable: true, filterable: true },
    { key: 'eventType', header: 'Event Type', width: '130px', minWidth: '110px', align: 'center', sortable: true, filterable: true },
    { key: 'cnNumber', header: 'CN Number', width: '150px', minWidth: '120px', sortable: true, filterable: true },
    { key: 'eventDateTime', header: 'Event Date & Time', width: '190px', minWidth: '170px', sortable: true, filterable: true },
    { key: 'createdBy', header: 'Recorded By', width: '160px', minWidth: '130px', sortable: true, filterable: true },
    { key: 'remarks', header: 'Remarks', minWidth: '140px', sortable: true, filterable: true }
  ];

  /** Controls whether export to excel button is shown on tables in this page (default: false) */
  @Input() showTableExport = false;

  globalSearchTerm = signal<string>('');

  onGlobalSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.globalSearchTerm.set(input.value);
  }

  get filteredSegmentCnList() {
    const term = this.globalSearchTerm().toLowerCase();
    const list = this.currentSegmentCnList;
    if (!term) return list;
    return list.filter(item => {
      const cnNumber = this.getConsignmentNumber(item).toLowerCase();
      const ghuNames = this.getGhuNamesForConsignment(item, this.selectedSegment()!).join(', ').toLowerCase();
      const ghuSerials = this.getGhuSerialsForConsignment(item, this.selectedSegment()!).join(', ').toLowerCase();
      const ghuSummary = ((item as any)?.ghuSummary || '').toLowerCase();
      return cnNumber.includes(term) || ghuNames.includes(term) || ghuSerials.includes(term) || ghuSummary.includes(term);
    });
  }

  get filteredPendingGhuList() {
    const term = this.globalSearchTerm().toLowerCase();
    const list = this.pendingGhuList();
    if (!term) return list;
    return list.filter(item => {
      const nameCode = (item.ghuNameCode || item.ghuName || '').toLowerCase();
      const num = (item.ghuNumber || '').toLowerCase();
      const cn = (item.cnNumber || '').toLowerCase();
      return nameCode.includes(term) || num.includes(term) || cn.includes(term);
    });
  }

  get filteredScannedGhuList() {
    const term = this.globalSearchTerm().toLowerCase();
    const list = this.scannedGhuList();
    if (!term) return list;
    return list.filter(item => {
      const nameCode = (item.ghuNameCode || item.ghuName || '').toLowerCase();
      const num = (item.ghuNumber || '').toLowerCase();
      const cn = (item.cnNumber || '').toLowerCase();
      return nameCode.includes(term) || num.includes(term) || cn.includes(term);
    });
  }

  // Locations & Selection
  locationOptions: Array<{ label: string; value: string; sequence: number; segment: TripRouteSegment; isCurrent?: boolean }> = [];
  selectedLocation: string | null = null;
  selectedSegment = signal<TripRouteSegment | null>(null);

  // View Mode: CN List (default) vs Scan (GHU)
  viewModeOptions = [
    { label: 'CN List', value: 'CN' },
    { label: 'Scan', value: 'GHU' }
  ];
  selectedViewMode = signal<'CN' | 'GHU'>('CN');
  ghuViewMode = signal<'LOAD' | 'UNLOAD'>('LOAD');
  ghuViewModeOptions = [
    { label: this.t('label.load', 'Load'), value: 'LOAD' },
    { label: this.t('label.unload', 'Unload'), value: 'UNLOAD' }
  ];

  // History Dialog
  showHistoryDialog = signal<boolean>(false);

  // Action Dialog State
  showTripExecutionActionDialog = signal<boolean>(false);
  currentAction = signal<TripExecutionActionType | null>(null);
  loading = signal<boolean>(false);

  // GHU selection dialog state
  showGhuSelectionDialog = signal<boolean>(false);
  currentGhuRowIndex = signal<number>(-1);
  currentGhuCnNumber = signal<string>('');
  availableGhusForCurrentCn = signal<string[]>([]);
  selectedGhuSet = signal<Set<string>>(new Set());

  // GHU-wise Main View state
  scannedGhusSet = signal<Set<string>>(new Set());
  selectedPendingGhus = signal<Set<string>>(new Set());
  selectedScannedGhus = signal<Set<string>>(new Set());
  ghuScanInput = signal<string>('');

  // Skip / Reschedule state
  showSkipDialog = signal<boolean>(false);
  skipActionOptions = [
    { label: this.t('buttons.skip', 'Skip'), value: 'SKIP' },
    { label: this.t('buttons.reschedule', 'Reschedule'), value: 'RESCHEDULE' }
  ];
  skipForm = this.fb.group({
    actionType: ['SKIP', Validators.required],
    afterLocationId: [null],
    reason: ['', Validators.required]
  });

  // Damage dialog state
  showDamageDialog = signal<boolean>(false);
  selectedGhuForDamage = signal<string>('');
  selectedCnForDamage = signal<string>('');
  isMarkingDamage = signal<boolean>(false);
  isGhuFieldDisabled = signal<boolean>(true);
  damageDialogData: { damageRemark: string; damageType: string; damageSeverity: string; incidentDateTime?: Date | null } = {
    damageRemark: '',
    damageType: 'Package',
    damageSeverity: 'Minor',
    incidentDateTime: new Date()
  };

  // Transhipment Modal
  @ViewChild('tripTranshipment') tripTranshipment!: TripTranshipmentComponent;

  openTranshipmentDialog(): void {
    if (this.isTripReachedLastDestination || this.isTripTranshipped) {
      if (this.isTripTranshipped) {
        this.utilityService.showWarn(
          this.t('errorMessages.tripAlreadyTranshipped', 'This trip has already undergone transhipment.')
        );
      }
      return;
    }
    if (this.tripId && this.tripTranshipment) {
      this.calculateVehicleBalance();
      const balanceGhus = this.vehicleBalanceItems();

      const segments = this.routeSegments || [];
      const lastSegment = segments.length > 0 ? segments[segments.length - 1] : null;
      const toLocation = lastSegment ? (
        lastSegment.location ||
        (typeof lastSegment.toLocation === 'object' ? lastSegment.toLocation?.name || lastSegment.toLocation?.nameCode : lastSegment.toLocation) ||
        lastSegment.segmentName ||
        (typeof this.selectedTrip?.destinationCity === 'object' ? this.selectedTrip?.destinationCity?.name : this.selectedTrip?.destinationCity) ||
        (typeof this.selectedTrip?.toCity === 'object' ? this.selectedTrip?.toCity?.name : this.selectedTrip?.toCity) ||
        ''
      ) : (
        (typeof this.selectedTrip?.destinationCity === 'object' ? this.selectedTrip?.destinationCity?.name : this.selectedTrip?.destinationCity) ||
        (typeof this.selectedTrip?.toCity === 'object' ? this.selectedTrip?.toCity?.name : this.selectedTrip?.toCity) ||
        null
      );
      const toCityId = (lastSegment as any)?.cityId || (lastSegment as any)?.locationId || this.selectedTrip?.destinationCity?.id || this.selectedTrip?.toCity?.id || null;

      let currentTravelledDistance = 0;
      let remainingRouteSegments = [];
      let foundCurrent = false;

      for (const seg of segments) {
        if (seg.vehicleDepartedAt || (seg.operationEvents || []).some((e: any) => e.eventType === 'DEPARTURE')) {
          currentTravelledDistance += Number(seg.distance || 0);
        } else {
          foundCurrent = true;
        }
        if (foundCurrent) {
          remainingRouteSegments.push(seg);
        }
      }

      const activeSeg = remainingRouteSegments[0] || this.selectedSegment();
      this.localTranshipmentSegmentId = activeSeg ? this.getRouteSegmentId(activeSeg) : null;

      this.tripTranshipment.open(this.tripId, this.selectedTrip?.tripNumber, balanceGhus, toLocation || undefined, toCityId, currentTravelledDistance, remainingRouteSegments);
    } else {
      this.utilityService.showWarn(this.t('errorMessages.tripNotLoaded', 'Trip is not loaded yet.'));
    }
  }

  transhipmentCompletedLocally = false;
  localTranshipmentSegmentId: string | null = null;

  onTranshipmentComplete(data: any): void {
    this.transhipmentCompletedLocally = true;
    if (!this.localTranshipmentSegmentId) {
      const current = this.routeSegments.find(s => {
        const events: any[] = s.operationEvents || s.events || [];
        return !s.vehicleDepartedAt && !events.some((e: any) => e.eventType === 'DEPARTURE');
      });
      const activeSeg = current || this.selectedSegment();
      this.localTranshipmentSegmentId = activeSeg ? this.getRouteSegmentId(activeSeg) : null;
    }

    this.applyTranshipmentStateToSegments();
    this.buildLocationOptions();
    this.cdr.markForCheck();

    const newTripNumber =
      data?.data?.transhipmentTrip?.tripNumber ||
      data?.transhipmentTrip?.tripNumber ||
      data?.data?.tripNumber ||
      data?.tripNumber ||
      '';

    if (newTripNumber) {
      this.router.navigate(['/masterData/fleet/trip'], {
        queryParams: {
          moduleName: 'Trip',
          componentName: 'Planning',
          tripNumber: newTripNumber,
          search: newTripNumber
        }
      });
      return;
    }

    if (this.tripId) {
      this.fetchTripDetails(this.tripId);
    }
  }

  isTranshipmentString(val: any): boolean {
    if (!val) return false;
    const str = String(val).trim().toUpperCase();
    return str === 'TRANSHIPMENT' || str === 'TRIP TRANSHIPMENT' || str.includes('TRANSHIPMENT');
  }

  isTranshipmentDirect(seg: TripRouteSegment | null | undefined): boolean {
    if (!seg) return false;
    if (this.isTranshipmentString(seg.lastEventType)) return true;
    const events: any[] = seg.operationEvents || seg.events || [];
    return events.some((e: any) =>
      this.isTranshipmentString(e?.eventType) ||
      this.isTranshipmentString(e?.subEventType) ||
      this.isTranshipmentString(e?.eventCode) ||
      this.isTranshipmentString(e?.eventName) ||
      this.isTranshipmentString(e?.event?.nameCode) ||
      this.isTranshipmentString(e?.subEvent?.nameCode) ||
      this.isTranshipmentString(e?.subEventName)
    );
  }

  private hasTranshipmentIndicator(): boolean {
    if (this.transhipmentCompletedLocally) return true;
    if (this.selectedTrip?.isTranshipped) return true;
    if (this.selectedTrip?.transhipmentTrip) return true;
    if (this.selectedTrip?.transhipmentReason) return true;
    if (Array.isArray(this.selectedTrip?.transhipments) && this.selectedTrip.transhipments.length > 0) return true;
    if (Array.isArray(this.selectedTrip?.tripTranshipments) && this.selectedTrip.tripTranshipments.length > 0) return true;
    if (this.isTranshipmentString(this.selectedTrip?.remarks)) return true;

    const statusVal = (
      this.selectedTrip?.status?.codeValue ||
      this.selectedTrip?.status?.nameCode ||
      this.selectedTrip?.status?.name ||
      this.selectedTrip?.tripStatus ||
      this.selectedTrip?.status ||
      ''
    ).toString().trim().toUpperCase();

    if (statusVal === 'TRANSHIPPED' || statusVal === 'CLOSED' || statusVal === 'CLOSE') {
      return true;
    }

    const tripEvents = this.selectedTrip?.tripEvents || [];
    if (tripEvents.some((e: any) =>
      this.isTranshipmentString(
        e?.eventType || e?.eventName || e?.eventCode || e?.event?.nameCode || e?.subEvent?.nameCode || e?.subEventName
      )
    )) {
      return true;
    }

    if (this.routeSegments.some(seg => this.isTranshipmentDirect(seg))) {
      return true;
    }

    return false;
  }

  get transhipmentStartIndex(): number {
    const segments = this.routeSegments;
    if (!segments || segments.length === 0) return -1;

    if (!this.hasTranshipmentIndicator()) {
      return -1;
    }

    // 1. Locally recorded transhipment segment
    let localIdx = -1;
    if (this.localTranshipmentSegmentId) {
      localIdx = segments.findIndex(s =>
        this.getRouteSegmentId(s) === this.localTranshipmentSegmentId || s.id === this.localTranshipmentSegmentId
      );
    }

    // 2. Current location: the first non-departed segment in route sequence
    const currentLocIdx = segments.findIndex(s => {
      const events: any[] = s.operationEvents || s.events || [];
      return !s.vehicleDepartedAt && !events.some((e: any) => e.eventType === 'DEPARTURE');
    });

    // 3. Direct segment transhipment event
    const directTransIdx = segments.findIndex(s => this.isTranshipmentDirect(s));

    // 4. Trip-level transhipment event
    let tripEventSegIdx = -1;
    const tripEvents = this.selectedTrip?.tripEvents || [];
    const transEvent = tripEvents.find((e: any) =>
      this.isTranshipmentString(
        e?.eventType || e?.eventName || e?.eventCode || e?.event?.nameCode || e?.subEvent?.nameCode || e?.subEventName
      )
    );

    if (transEvent) {
      const segId = transEvent.routeSegmentId || transEvent.segmentId;
      if (segId) {
        tripEventSegIdx = segments.findIndex(s => this.getRouteSegmentId(s) === segId || s.id === segId);
      }
      if (tripEventSegIdx === -1 && (transEvent.location || transEvent.locationName)) {
        const loc = transEvent.location || transEvent.locationName;
        tripEventSegIdx = segments.findIndex(s => (s.location || this.getRouteSegmentName(s)) === loc);
      }
    }

    // Transhipment happens at the Current Location point, and from there onwards all points are transhipped.
    // Taking the minimum (earliest) valid candidate index ensures the Current Location point itself is ALWAYS included!
    const candidates = [localIdx, currentLocIdx, directTransIdx, tripEventSegIdx].filter(i => i !== -1);
    if (candidates.length > 0) {
      return Math.min(...candidates);
    }

    return 0;
  }

  get isTripTranshipped(): boolean {
    return this.hasTranshipmentIndicator() || this.transhipmentStartIndex !== -1;
  }

  isSegmentTranshipped(routeSegment: TripRouteSegment | null | undefined, idx?: number): boolean {
    if (!routeSegment) return false;
    const startIdx = this.transhipmentStartIndex;
    if (startIdx === -1) return false;

    let segmentIndex = typeof idx === 'number' && idx >= 0 ? idx : -1;
    if (segmentIndex === -1) {
      segmentIndex = this.routeSegments.findIndex(s =>
        s === routeSegment ||
        (this.getRouteSegmentId(s) && this.getRouteSegmentId(s) === this.getRouteSegmentId(routeSegment)) ||
        (s.sequence != null && routeSegment.sequence != null && s.sequence === routeSegment.sequence)
      );
    }

    if (segmentIndex === -1) return false;
    return segmentIndex >= startIdx;
  }

  applyTranshipmentStateToSegments(): void {
    if (!this.isTripTranshipped) return;
    const startIdx = this.transhipmentStartIndex;
    if (startIdx === -1) return;

    const segments = this.routeSegments;
    const transDate = this.getTranshipmentEventDate() || new Date().toISOString();

    for (let i = startIdx; i < segments.length; i++) {
      const seg = segments[i];
      seg.lastEventType = 'Transhipment';
      seg.lastEventAt = transDate;
    }
  }

  getSegmentLastEventType(segment: TripRouteSegment, idx?: number): string {
    if (this.isSegmentTranshipped(segment, idx)) {
      return this.t('label.transhipment', 'Transhipment');
    }
    return segment?.lastEventType || '';
  }

  getSegmentLastEventAt(segment: TripRouteSegment, idx?: number): string | null {
    if (this.isSegmentTranshipped(segment, idx)) {
      return segment?.lastEventAt || this.getTranshipmentEventDate() || null;
    }
    return segment?.lastEventAt || null;
  }

  getTranshipmentEventDate(): string | null {
    for (const seg of this.routeSegments) {
      const events: any[] = seg.operationEvents || seg.events || [];
      const transEvent = events.find((e: any) =>
        this.isTranshipmentString(e?.eventType || e?.subEventType || e?.eventName || e?.eventCode)
      );
      if (transEvent?.eventDateTime) return transEvent.eventDateTime;
    }

    const tripEvents = this.selectedTrip?.tripEvents || [];
    const transTripEvent = tripEvents.find((e: any) =>
      this.isTranshipmentString(e?.eventName || e?.eventType || e?.eventCode || e?.event?.nameCode || e?.subEvent?.nameCode)
    );
    if (transTripEvent?.eventDate || transTripEvent?.createdAt) {
      return transTripEvent.eventDate || transTripEvent.createdAt;
    }

    if (this.selectedTrip?.transhipmentDateTime) {
      return this.selectedTrip.transhipmentDateTime;
    }

    for (const seg of this.routeSegments) {
      if (seg.lastEventAt && this.isTranshipmentString(seg.lastEventType)) return seg.lastEventAt;
    }

    return null;
  }


  getPointLabel(idx: number): string {
    const total = this.locationOptions.length;
    if (total === 1) return 'S'; // edge case
    if (idx === 0) return 'S';
    if (idx === total - 1) return 'D';
    return String(idx);
  }

  // --- Trip Event ---
  showTripEventDialog = false;
  showTripEventHistoryDialog = false;
  currentLatestEventId: string | null = null;
  eventEndpoint = EVENT_ENDPOINTS.GET_ALL;
  subEventEndpoint = SUB_EVENT_ENDPOINTS.GET_ALL;

  tripEventForm = this.fb.group({
    eventName: ['', Validators.required],
    subEventId: [''],
    eventDate: [new Date(), Validators.required],
    remark: ['']
  });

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
    if (this.selectedTrip?.lastEventSubEventName) {
      return this.selectedTrip.lastEventSubEventName;
    }
    const events = this.selectedTrip?.tripEvents || [];
    if (!events.length) return '';
    const last = events[events.length - 1];
    const subNames = this.getSubEventNames(last);
    return subNames !== '-' ? subNames : (last?.eventName || last?.event?.nameCode || last?.eventCode || '');
  }

  getSubEventNames(item: any): string {
    if (!item) return '-';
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

  openTripEventDialog(): void {
    if (!this.selectedTrip) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a trip first.')
      );
      return;
    }
    const tripEvents = this.selectedTrip.tripEvents || [];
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
      this.tripEventForm.markAllAsTouched();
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

    this.loading.set(true);
    this.executionService.addTripEvent(payload).subscribe({
      next: (res: any) => {
        this.loading.set(false);
        this.utilityService.showSuccess(
          res?.message || this.t('common.tripEventAdded', 'Trip Event added successfully')
        );
        this.closeTripEventDialog();
        this.refreshTripDetails();
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.loading.set(false);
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
    this.currentLatestEventId = null;
    this.cdr.markForCheck();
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
        OR: [
          {
            prerequisite: {
              some: {
                prerequisiteId: this.currentLatestEventId
              }
            }
          },
          { id: this.currentLatestEventId }
        ]
      };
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

  // --- Map View ---

  routeMapPoints = signal<DynamicMapPoint[]>([]);
  vehicleMapMarker = signal<DynamicMapVehicleMarker | null>(null);

  openMapView(): void {
    const points: DynamicMapPoint[] = this.routeSegments.map((seg, idx) => {
      let lat = Number(seg.latitude ?? seg.lat ?? (seg.fromLocation as any)?.latitude ?? (seg.fromLocation as any)?.lat ?? 0);
      let lng = Number(seg.longitude ?? seg.lng ?? (seg.fromLocation as any)?.longitude ?? (seg.fromLocation as any)?.lng ?? 0);

      return {
        id: seg.id || `seg-${idx}`,
        label: seg.location || this.getRouteSegmentName(seg),
        lat,
        lng,
        sequenceCode: this.getPointLabel(idx),
        status: this.isCompletedLocation(idx) ? 'completed' : (this.isCurrentLocation(idx) ? 'current' : 'pending')
      };
    });

    // In case no valid points were found, mock them for demo purposes so it draws something.
    if (!points.some(p => p.lat !== 0 && p.lng !== 0)) {
      points.forEach((p, i) => {
        p.lat = 22.0 + (Math.sin(i) * 2);
        p.lng = 72.0 + (i * 4.0);
      });
    }

    this.routeMapPoints.set(points);

    // Extract current vehicle location and details from selectedTrip.vehicle
    const vehicle = this.selectedTrip?.vehicle;
    if (vehicle) {
      const vLat = Number(
        vehicle.lat ??
        vehicle.latitude ??
        vehicle.currentGPSStatus?.[0]?.lat ??
        vehicle.currentGPSStatus?.[0]?.latitude ??
        0
      );
      const vLng = Number(
        vehicle.lng ??
        vehicle.long ??
        vehicle.longitude ??
        vehicle.currentGPSStatus?.[0]?.lng ??
        vehicle.currentGPSStatus?.[0]?.long ??
        vehicle.currentGPSStatus?.[0]?.longitude ??
        0
      );
      const rawAddress = vehicle.address || vehicle.gpsLastLocation || vehicle.currentGPSStatus?.[0]?.address || '';
      const formattedAddress = rawAddress ? (rawAddress.includes('_') ? rawAddress.replace(/_/g, ' ') : rawAddress) : '';
      const vNumber = vehicle.vehicleNumber || vehicle.name || '';
      const vTime = vehicle.gpsLastLocationTime || vehicle.currentGPSStatus?.[0]?.time || vehicle.currentGPSStatus?.[0]?.gpsLastLocationTime || '';
      const driverName = this.selectedTrip?.driver?.name || '';
      const driverMobile = this.selectedTrip?.driver?.mobile || '';

      if (this.isValidCoordinate(vLat, vLng)) {
        this.vehicleMapMarker.set({
          lat: vLat,
          lng: vLng,
          vehicleNumber: vNumber,
          address: formattedAddress,
          time: vTime,
          driverName,
          driverMobile
        });
      } else {
        this.vehicleMapMarker.set(null);
      }
    } else {
      this.vehicleMapMarker.set(null);
    }

    this.showMapViewDialog.set(true);
  }

  private isValidCoordinate(lat: number, lng: number): boolean {
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return false;
    }
    const inRange = latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
    const isZeroCoordinate = latitude === 0 && longitude === 0;
    return inRange && !isZeroCoordinate;
  }

  closeMapView(): void {
    this.showMapViewDialog.set(false);
  }

  toggleLeftPane(): void {
    this.showLeftPane.set(!this.showLeftPane());
  }

  // --- Progress & Summary Properties ---
  get totalPointsCount(): number {
    return this.routeSegments.length;
  }

  get completedPointsCount(): number {
    const total = this.routeSegments.length;
    if (total === 0) return 0;
    return this.routeSegments.filter((seg, idx) => this.isSegmentCompleted(seg, idx, total)).length;
  }

  get tripProgressPercentage(): number {
    if (this.totalPointsCount === 0) return 0;
    return Math.round((this.completedPointsCount / this.totalPointsCount) * 100);
  }

  isSegmentCompleted(seg: TripRouteSegment, idx: number, total: number): boolean {
    if (!seg) return false;
    if (this.isSegmentTranshipped(seg, idx)) {
      return true;
    }
    const isLastPoint = idx === total - 1;
    const events: any[] = seg.operationEvents || seg.events || [];

    const hasDeparted = !!seg.vehicleDepartedAt ||
      events.some((e: any) => e.eventType === 'DEPARTURE') ||
      seg.lastEventType === 'DEPARTURE';

    const hasArrived = !!seg.vehicleArrivedAt ||
      events.some((e: any) => e.eventType === 'ARRIVE' || e.eventType === 'ARRIVAL') ||
      seg.lastEventType === 'ARRIVE' ||
      seg.lastEventType === 'ARRIVAL';

    // A pre-arrival skip (bypassed before vehicle arrived) marks the segment as completed/bypassed
    const isPreArrivalSkipped = !hasArrived && events.some((e: any) => e.eventType === 'SKIP' || e.eventType === 'RESCHEDULE');
    if (isPreArrivalSkipped) {
      return true;
    }

    if (hasDeparted) {
      return true;
    }

    if (isLastPoint) {
      const hasArrived = !!seg.vehicleArrivedAt ||
        events.some((e: any) => e.eventType === 'ARRIVE' || e.eventType === 'ARRIVAL') ||
        seg.lastEventType === 'ARRIVE' ||
        seg.lastEventType === 'ARRIVAL';

      if (!hasArrived) {
        return false;
      }

      const unloadCns = seg.unloadCns || [];
      const hasUnloadCns = Array.isArray(unloadCns) && unloadCns.length > 0;

      if (!hasUnloadCns) {
        // Last point has no unload CNs; arrival marks it as complete
        return true;
      }

      // If last point has unload CNs, it will complete after unload event only
      const hasPendingUnload = unloadCns.some(cn => {
        const cnNumber = this.getConsignmentNumber(cn);
        return !events.some((e: any) => e.eventType === 'UNLOAD' && (e.cnNumber === cnNumber || e.cnNumber === null || !e.cnNumber));
      });

      const isUnloadCompleted = (!hasPendingUnload && unloadCns.length > 0) ||
        !!seg.unloadEndAt ||
        events.some((e: any) => e.eventType === 'UNLOAD' && (e.cnNumber === null || !e.cnNumber)) ||
        seg.lastEventType === 'UNLOAD';

      return isUnloadCompleted;
    } else {
      // For all points other than the last point, it must be marked complete (departed)
      return false;
    }
  }

  get totalCnAtPoint(): number {
    return this.currentSegmentCnList.length;
  }

  getCnGhuSummary(cn: TripExecutionConsignment, routeSegment?: TripRouteSegment | null): CnGhuSummaryResult {
    const seg = routeSegment !== undefined ? routeSegment : this.selectedSegment();
    const cnNum = this.getConsignmentNumber(cn);

    let ghuArray: TripExecutionGhuDetail[] = [];
    if (typeof cn === 'object' && cn !== null) {
      const rec = cn as any;
      if (Array.isArray(rec.ghuDetails) && rec.ghuDetails.length > 0) {
        ghuArray = rec.ghuDetails;
      } else if (Array.isArray(rec.ghus) && rec.ghus.length > 0) {
        ghuArray = rec.ghus;
      }
    }

    if (!ghuArray.length && cnNum) {
      const segsToSearch = seg ? [seg] : (this.routeSegments || this.selectedTrip?.routeSegment || []);
      for (const s of segsToSearch) {
        const segCns = [
          ...((s as any).loadCns || []),
          ...((s as any).unloadCns || []),
          ...((s as any).loadCnsDetails || []),
          ...((s as any).unloadCnsDetails || [])
        ];
        const matched = segCns.find((d: any) => this.getConsignmentNumber(d) === cnNum);
        if (matched && typeof matched === 'object') {
          const mGhus = Array.isArray(matched.ghuDetails) && matched.ghuDetails.length > 0
            ? matched.ghuDetails
            : (Array.isArray(matched.ghus) && matched.ghus.length > 0 ? matched.ghus : []);
          if (mGhus.length > 0) {
            ghuArray = mGhus;
            break;
          }
        }
      }
    }

    if (!ghuArray.length && cnNum && this.selectedTrip) {
      const tripCns = (this.selectedTrip as any).consignments || (this.selectedTrip as any).tripConsignments || (this.selectedTrip as any).cns || [];
      const matched = tripCns.find((d: any) => this.getConsignmentNumber(d) === cnNum);
      if (matched && typeof matched === 'object') {
        const mGhus = Array.isArray(matched.ghuDetails) && matched.ghuDetails.length > 0
          ? matched.ghuDetails
          : (Array.isArray(matched.ghus) && matched.ghus.length > 0 ? matched.ghus : []);
        if (mGhus.length > 0) {
          ghuArray = mGhus;
        }
      }
    }

    if (!ghuArray.length) {
      return {
        totalSerials: 0,
        totalGhuTypes: 0,
        items: [],
        summaryText: '-'
      };
    }

    // Check if any GHU has labelSerials (direct array of string inside ghuDetails)
    let totalSerials = 0;
    for (const g of ghuArray) {
      const serials: string[] = Array.isArray(g.labelSerials) ? g.labelSerials : [];
      totalSerials += serials.length;
    }
    const hasSerials = totalSerials > 0;

    // Merge by common GHU name / code
    const map = new Map<string, { name: string; count: number; serials: string[] }>();
    for (const g of ghuArray) {
      if (!g) continue;
      const ghuName = (g.ghuName || '').replace(/\s+/g, ' ').trim();
      const ghuCode = (g.ghuCode || '').replace(/\s+/g, ' ').trim();
      let nameCode = (g.ghuNameCode || '').replace(/\s+/g, ' ').trim();
      if (!nameCode) {
        nameCode = ghuName && ghuCode ? `${ghuName} (${ghuCode})` : (ghuName || ghuCode || 'GHU');
      }

      // Group key: normalize by code or name to ensure identical GHU types merge cleanly
      const groupKey = (ghuCode || ghuName || nameCode).toLowerCase();

      if (!map.has(groupKey)) {
        map.set(groupKey, { name: nameCode, count: 0, serials: [] });
      }
      const entry = map.get(groupKey)!;

      const serials: string[] = Array.isArray(g.labelSerials) ? g.labelSerials : [];

      if (hasSerials) {
        entry.count += serials.length;
        entry.serials.push(...serials.map(s => String(s)));
      } else {
        // Serial not available in labelSerials: each object in ghuDetails is 1 GHU. Merge common names by incrementing count.
        entry.count += 1;
      }
    }

    const items = Array.from(map.values());
    const totalGhuTypes = ghuArray.length;
    const summaryText = items.map(i => `${i.name}: ${i.count}`).join(', ');

    return { totalSerials, totalGhuTypes, items, summaryText: summaryText || '-' };
  }

  get pointGhuSummary(): {
    totalCn: number;
    totalSerials: number;
    totalGhuTypes: number;
    items: GhuTypeSummaryItem[];
    summaryText: string;
  } {
    const seg = this.selectedSegment();
    const cns = this.currentSegmentCnList;
    if (!seg || cns.length === 0) {
      return { totalCn: 0, totalSerials: 0, totalGhuTypes: 0, items: [], summaryText: '-' };
    }

    const map = new Map<string, { name: string; count: number; serials: string[] }>();
    let totalSerials = 0;
    let totalGhuTypes = 0;

    for (const cn of cns) {
      const cnSummary = this.getCnGhuSummary(cn, seg);
      totalSerials += cnSummary.totalSerials;
      totalGhuTypes += cnSummary.totalGhuTypes;
      for (const item of cnSummary.items) {
        const groupKey = item.name.toLowerCase().replace(/\s+/g, ' ').trim();
        if (!map.has(groupKey)) {
          map.set(groupKey, { name: item.name, count: 0, serials: [] });
        }
        const entry = map.get(groupKey)!;
        entry.count += item.count;
        entry.serials.push(...item.serials);
      }
    }

    const items = Array.from(map.values());
    const summaryText = items.map(i => `${i.name}: ${i.count}`).join(', ');

    return {
      totalCn: cns.length,
      totalSerials,
      totalGhuTypes,
      items,
      summaryText: summaryText || '-'
    };
  }

  get totalGhuAtPoint(): number {
    return this.pointGhuSummary.totalSerials > 0 ? this.pointGhuSummary.totalSerials : this.pointGhuSummary.totalGhuTypes;
  }

  isCurrentLocation(idx: number): boolean {
    return !!this.locationOptions[idx]?.isCurrent;
  }

  isCompletedLocation(idx: number): boolean {
    const seg = this.locationOptions[idx]?.segment || this.routeSegments[idx];
    if (!seg) return false;
    const total = this.locationOptions.length || this.routeSegments.length;
    return this.isSegmentCompleted(seg, idx, total);
  }

  isPendingLocation(idx: number): boolean {
    const seg = this.locationOptions[idx]?.segment || this.routeSegments[idx];
    if (!seg || this.isSegmentTranshipped(seg, idx)) return false;
    return !this.isCompletedLocation(idx);
  }

  getPendingEventForSegment(segment: TripRouteSegment, index: number): string {
    if (this.isSegmentTranshipped(segment, index)) {
      return '-';
    }
    const events: any[] = segment.operationEvents || segment.events || [];
    const hasArrived = !!segment.vehicleArrivedAt ||
      events.some((e: any) => e.eventType === 'ARRIVE' || e.eventType === 'ARRIVAL') ||
      segment.lastEventType === 'ARRIVE' ||
      segment.lastEventType === 'ARRIVAL';
    const hasDeparted = !!segment.vehicleDepartedAt ||
      events.some((e: any) => e.eventType === 'DEPARTURE') ||
      segment.lastEventType === 'DEPARTURE';
    const isPreArrivalSkipped = !hasArrived && events.some((e: any) => e.eventType === 'SKIP' || e.eventType === 'RESCHEDULE');

    if (!hasArrived) {
      return isPreArrivalSkipped ? '-' : this.t('label.arrive', 'Arrive');
    }

    if (hasDeparted) {
      return '-';
    }

    const hasPostArrivalSkipped = hasArrived && events.some((e: any) => e.eventType === 'SKIP');
    if (hasPostArrivalSkipped) {
      return this.t('buttons.departure', 'Departure');
    }

    const unloadCns = segment.unloadCns || [];
    const hasPendingUnload = unloadCns.some(cn => {
      const cnNumber = this.getConsignmentNumber(cn);
      return !events.some((e: any) => e.eventType === 'UNLOAD' && (e.cnNumber === cnNumber || e.cnNumber === null || !e.cnNumber));
    });
    if (hasPendingUnload && !segment.unloadEndAt && !events.some((e: any) => e.eventType === 'UNLOAD' && (e.cnNumber === null || !e.cnNumber))) {
      return this.t('label.unload', 'Unload');
    }

    const loadCns = segment.loadCns || [];
    const hasPendingLoad = loadCns.some(cn => {
      const cnNumber = this.getConsignmentNumber(cn);
      return !events.some((e: any) => e.eventType === 'LOAD' && (e.cnNumber === cnNumber || e.cnNumber === null || !e.cnNumber));
    });
    if (hasPendingLoad && !segment.loadEndAt && !events.some((e: any) => e.eventType === 'LOAD' && (e.cnNumber === null || !e.cnNumber))) {
      return this.t('label.load', 'Load');
    }

    if (index < this.routeSegments.length - 1) {
      return this.t('label.departure', 'Departure');
    } else {
      return this.t('label.completed', 'Completed');
    }
  }

  getSegmentCnNumbers(cns: TripExecutionConsignment[] | undefined): string {
    if (!cns || cns.length === 0) return '';
    return cns.map(cn => this.getConsignmentNumber(cn)).join(', ');
  }

  getLocationStatusColorClass(idx: number): string {
    if (this.isCompletedLocation(idx)) return 'bg-green-500';
    if (this.isCurrentLocation(idx)) return 'bg-blue-600';
    return 'bg-gray-300 text-gray-600';
  }

  get selectedLocationLabel(): string {
    const found = this.locationOptions.find(o => o.value === this.selectedLocation);
    return found ? found.label : 'Location Details';
  }

  isCurrentLocationSelected(): boolean {
    const found = this.locationOptions.find(o => o.value === this.selectedLocation);
    return found ? !!found.isCurrent : false;
  }

  // DEPS dialog states
  showDepsDialog = signal<boolean>(false);
  depsType = signal<'Damage' | 'Pilferage'>('Damage');
  depsImages = signal<UploadedFile[]>([]);
  depsRemark = signal<string>('');
  depsSeverityOptions = signal<Array<{ label: string; value: string }>>([]);
  depsDamageTypeOptions = signal<Array<{ label: string; value: string }>>([]);
  depsPilferageTypeOptions = signal<Array<{ label: string; value: string }>>([]);
  quickCodeUrl = QUICK_CODE_ENDPOINTS.GET_ALL;
  depsSeverityPayload = { filters: { codeType: 'DEPSDamageSeverity' } };
  depsTypePayload = computed(() => ({ filters: { codeType: this.depsType() === 'Damage' ? 'DEPSDamageType' : 'DEPSPilferageType' } }));

  // GHU DEPS history dialog states
  showGhuHistoryDialog = signal<boolean>(false);
  loadingGhuHistory = signal<boolean>(false);
  ghuHistoryList = signal<any[]>([]);
  activeHistoryImage = signal<string | null>(null);
  activePodFileUrl = signal<string | null>(null);
  activePodSafeUrl = signal<SafeResourceUrl | null>(null);
  activePodFileType = signal<string | null>(null);

  getPodDocumentsForCn(consignment: TripExecutionConsignment): any[] {
    const cnNumber = this.getConsignmentNumber(consignment);
    const cnRec = this.getConsignmentByNumber(cnNumber);
    if (!cnRec) return [];
    return cnRec.podDocuments || cnRec.attachments || [];
  }

  getPodDetailsForCn(consignment: TripExecutionConsignment): any {
    const cnNumber = this.getConsignmentNumber(consignment);
    const cnRec = this.getConsignmentByNumber(cnNumber);
    if (!cnRec) return null;
    return {
      statusValue: cnRec.podStatusValue || cnRec.podStatus || null,
      remarks: cnRec.remarks || null
    };
  }

  openPodFilePreview(url: string, type?: string): void {
    if (!url) return;
    this.activePodFileUrl.set(url);
    this.activePodSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
    this.activePodFileType.set(type || 'image');
  }

  // GHU lazy dropdown endpoint and payload
  ghuLazyEndpoint = GHU_ENDPOINTS.GET_ALL;
  readonly ghuLazyPayload = {
    page: 1,
    limit: 100,
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: {
      ghuCode: { select: { itemName: true, serialNumber: true } },
      id: true,
      code: true,
      description: true,
      nameCode: true,
      uom: true
    }
  };

  imageUploadConfig: FileUploadConfig = {
    maxFileSize: 5,
    allowedFileTypes: ['.jpg', '.jpeg', '.png'],
    multipleFiles: true,
    showPreview: true,
    showDownload: false,
    showDelete: true,
    viewMode: 'grid'
  };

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

  // Dedicated POD Dialog state
  showDedicatedPodDialog = signal<boolean>(false);
  selectedPodCnNumber = signal<string>('');
  selectedPodCnId = signal<string>('');
  selectedPodExistingFiles = signal<UploadedFile[]>([]);
  selectedPodInitialOk = signal<boolean>(true);
  podSubmittedByCn = signal<Map<string, boolean>>(new Map());

  // POD Upload dialog state
  showPodUploadDialog = signal<boolean>(false);
  currentPodUploadCnNumber = signal<string | null>(null);
  private podFilesByCn = new Map<string, UploadedFile[]>();
  private podMissingUploadCns = new Set<string>();

  private loadedCnState = new Map<string, LoadedCnState>();
  private availableGhusByCn = new Map<string, string[]>();
  private selectedGhusByCn = new Map<string, Set<string>>();

  tripExecutionActionForm!: FormGroup<{
    eventDateTime: FormControl<Date | null>;
    remarks: FormControl<string | null>;
    bulkQty: FormControl<number | null>;
    bulkPodOk: FormControl<boolean | null>;
    items: FormArray<TripExecutionItemFormGroup>;
  }>;

  private tripExecutionActionConfigs: Record<TripExecutionActionType, TripExecutionActionConfig> = {
    ARRIVE: {
      titleKey: 'dialogs.tripExecutionArrive',
      titleFallback: 'Arrival',
      dateControlName: 'eventDateTime',
      dateLabelKey: 'label.arrivalDateTime',
      dateLabelFallback: 'Arrival Date & Time',
    },
    LOAD: {
      titleKey: 'dialogs.tripExecutionLoad',
      titleFallback: 'Load',
      sourceKey: 'loadCns',
      dateControlName: 'loadDateTime',
      dateLabelKey: 'label.loadDateTime',
      dateLabelFallback: 'Load Date & Time',
      qtyControlName: 'loadQty',
      qtyLabelKey: 'label.loadQty',
      qtyLabelFallback: 'Load Quantity',
    },
    UNLOAD: {
      titleKey: 'dialogs.tripExecutionUnload',
      titleFallback: 'Unload',
      sourceKey: 'unloadCns',
      dateControlName: 'unloadDateTime',
      dateLabelKey: 'label.unloadDateTime',
      dateLabelFallback: 'Unload Date & Time',
      qtyControlName: 'unloadQty',
      qtyLabelKey: 'label.unloadQty',
      qtyLabelFallback: 'Unload Quantity',
    },
    DEPARTURE: {
      titleKey: 'dialogs.tripExecutionDeparture',
      titleFallback: 'Departure',
      dateControlName: 'eventDateTime',
      dateLabelKey: 'label.departureDateTime',
      dateLabelFallback: 'Departure Date & Time',
    },
    SKIP: {
      titleKey: 'dialogs.tripExecutionSkip',
      titleFallback: 'Skip',
      dateControlName: 'eventDateTime',
      dateLabelKey: 'label.date',
      dateLabelFallback: 'Date',
    },
  };

  t(key: string, fallback: string): string {
    return this.translationService.translate(key, fallback);
  }

  activeGhuTab = signal<'PENDING' | 'SCANNED'>('PENDING');

  constructor() {
    this.tripExecutionActionForm = this.fb.group({
      eventDateTime: this.fb.control<Date | null>(null),
      remarks: this.fb.control<string | null>(''),
      bulkQty: this.fb.control<number | null>(null),
      bulkPodOk: this.fb.control<boolean | null>(false),
      items: this.fb.array<TripExecutionItemFormGroup>([])
    });

    effect(() => {
      const mode = this.selectedViewMode();
      if (mode === 'GHU') {
        const hasScanned = untracked(() => this.scannedGhuList().length > 0);
        if (hasScanned) {
          this.activeGhuTab.set('SCANNED');
        } else {
          this.activeGhuTab.set('PENDING');
        }
      }
    }, { allowSignalWrites: true });
  }

  ngOnInit(): void {
    this.tripId = this.route.snapshot.paramMap.get('id') || this.route.snapshot.queryParams['tripId'];
    if (this.tripId) {
      this.fetchTripDetails(this.tripId);
    } else {
      // Fallback from navigation state
      const state = history.state;
      if (state?.selectedTrip) {
        this.tripId = state.selectedTrip.id;
        this.fetchTripDetails(this.tripId!);
      }
    }

    this.scannerSubscription = this.scannerService.getScanObservable().subscribe(serial => {
      this.handleScan(serial);
    });

    this.bufferSubscription = this.scannerService.getBufferObservable().subscribe(buf => {
      this.scannerBuffer.set(buf);
      this.cdr.markForCheck();
    });

    this.deviceAttachedSubscription = this.scannerService.getDeviceAttachedObservable().subscribe(attached => {
      this.isScannerAttached.set(attached);
      this.cdr.markForCheck();
    });
  }



  loadDepsQuickCodes(): void {
    // Load Severity
    this.hubManagementService.getQuickCodes('DEPSDamageSeverity').subscribe({
      next: (res: any) => {
        const list = res?.data?.data || res?.data || [];
        this.depsSeverityOptions.set(list.map((item: any) => ({
          label: item.codeValue,
          value: item.codeValue
        })));
        this.cdr.markForCheck();
      }
    });

    // Load Damage Type
    this.hubManagementService.getQuickCodes('DEPSDamageType').subscribe({
      next: (res: any) => {
        const list = res?.data?.data || res?.data || [];
        this.depsDamageTypeOptions.set(list.map((item: any) => ({
          label: item.codeValue,
          value: item.codeValue
        })));
        this.cdr.markForCheck();
      }
    });

    // Load Pilferage Type
    this.hubManagementService.getQuickCodes('DEPSPilferageType').subscribe({
      next: (res: any) => {
        const list = res?.data?.data || res?.data || [];
        this.depsPilferageTypeOptions.set(list.map((item: any) => ({
          label: item.codeValue,
          value: item.codeValue
        })));
        this.cdr.markForCheck();
      }
    });
  }

  get activeTypeOptions(): Array<{ label: string; value: string }> {
    return this.depsType() === 'Damage'
      ? this.depsDamageTypeOptions()
      : this.depsPilferageTypeOptions();
  }

  fetchTripDetails(tripId: string): void {
    this.loadingTrip.set(true);
    const payloadObj = {
      filters: { id: tripId },
      select: {
        id: true,
        tripNumber: true,
        tripEvents: true,
        vehicle: true,
        driver: true,
        status: { select: { id: true, codeValue: true, nameCode: true } },
        tripStatus: true,
        isTranshipped: true,
        transhipmentTrip: true,
        transhipmentReason: true,
        transhipmentDateTime: true,
        routeSegment: { include: { operationEvents: { include: { podDocuments: true } } } }
      }
    };

    this.tripService.detailTrip(tripId, payloadObj).subscribe({
      next: (res: any) => {
        const tripData = res?.data?.data || res?.data;
        if (tripData) {
          this.selectedTrip = tripData;
          this.applyTranshipmentStateToSegments();
          this.hydrateLoadedCnState();
          this.buildLocationOptions();
          this.setDefaultSelectedLocation();
        } else {
          this.utilityService.showWarn(this.t('errorMessages.noRouteSegments', 'No trip data found.'));
        }
        this.loadingTrip.set(false);
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error fetching trip detail:', err);
        this.utilityService.showError(this.t('errorMessages.tripDataFetchFailed', 'Error fetching trip data.'));
        this.loadingTrip.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  get isTripReachedLastDestination(): boolean {
    if (!this.selectedTrip || this.routeSegments.length === 0) return false;
    const total = this.routeSegments.length;
    const lastSeg = this.routeSegments[total - 1];
    if (!lastSeg) return false;

    const events: any[] = lastSeg.operationEvents || lastSeg.events || [];
    const hasArrived = !!lastSeg.vehicleArrivedAt ||
      events.some((e: any) => e.eventType === 'ARRIVE' || e.eventType === 'ARRIVAL') ||
      lastSeg.lastEventType === 'ARRIVE' ||
      lastSeg.lastEventType === 'ARRIVAL';

    const hasDeparted = !!lastSeg.vehicleDepartedAt ||
      events.some((e: any) => e.eventType === 'DEPARTURE') ||
      lastSeg.lastEventType === 'DEPARTURE';

    return hasArrived || hasDeparted || this.isSegmentCompleted(lastSeg, total - 1, total);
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

  private buildLocationOptions(): void {
    const segments = this.routeSegments;

    // Find active segment index (current location point)
    let activeIndex = -1;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const events: any[] = seg.operationEvents || [];
      const hasDeparted = !!seg.vehicleDepartedAt || events.some((e: any) => e.eventType === 'DEPARTURE');
      const hasArrived = !!seg.vehicleArrivedAt || events.some((e: any) => e.eventType === 'ARRIVE');
      const isPreArrivalSkipped = !hasArrived && events.some((e: any) => e.eventType === 'SKIP' || e.eventType === 'RESCHEDULE');
      if (!hasDeparted && !isPreArrivalSkipped) {
        activeIndex = i;
        break;
      }
    }
    const effectiveActiveIndex = activeIndex === -1 ? (segments.length > 0 ? segments.length - 1 : -1) : activeIndex;

    this.locationOptions = segments.map((seg, idx) => {
      const locName = seg.location || this.getRouteSegmentName(seg);
      return {
        label: `${seg.sequence || idx + 1}. ${locName}`,
        value: `${idx}_${locName}`,
        sequence: seg.sequence || idx + 1,
        segment: seg,
        isCurrent: effectiveActiveIndex !== -1 && idx === effectiveActiveIndex
      };
    });
  }

  private setDefaultSelectedLocation(): void {
    const segments = this.routeSegments;
    if (!segments.length) return;

    // Find first segment in sequence where action buttons are available / non-departed
    let targetSegment: TripRouteSegment | null = null;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const events: any[] = seg.operationEvents || [];
      const hasDeparted = !!seg.vehicleDepartedAt || events.some((e: any) => e.eventType === 'DEPARTURE');
      const hasArrived = !!seg.vehicleArrivedAt || events.some((e: any) => e.eventType === 'ARRIVE');
      const isPreArrivalSkipped = !hasArrived && events.some((e: any) => e.eventType === 'SKIP' || e.eventType === 'RESCHEDULE');

      if (!hasDeparted && !isPreArrivalSkipped) {
        // Active/In-progress location found!
        targetSegment = seg;
        break;
      }
    }

    // If all are departed, fall back to last segment, else first segment
    if (!targetSegment) {
      targetSegment = segments[segments.length - 1];
    }

    const idx = segments.indexOf(targetSegment);
    const locName = targetSegment.location || this.getRouteSegmentName(targetSegment);
    this.onLocationSelect(`${idx}_${locName}`);
  }

  onLocationSelect(locationValue: string): void {
    this.selectedLocation = locationValue;
    const foundOpt = this.locationOptions.find(opt => opt.value === locationValue);
    this.selectedPendingGhus.set(new Set());
    this.selectedScannedGhus.set(new Set());
    this.scannedGhusSet.set(new Set());
    if (foundOpt) {
      this.selectedSegment.set(foundOpt.segment);
      if (Array.isArray(foundOpt.segment.loadCns) && foundOpt.segment.loadCns.length > 0) {
        this.ghuViewMode.set('LOAD');
      } else if (Array.isArray(foundOpt.segment.unloadCns) && foundOpt.segment.unloadCns.length > 0) {
        this.ghuViewMode.set('UNLOAD');
      }

      const cns = this.currentSegmentCnList;
      if (cns.length > 0) {
        this.selectedCnForRightPane.set(cns[0]);
      } else {
        this.selectedCnForRightPane.set(null);
      }
    } else {
      this.selectedSegment.set(null);
      this.selectedCnForRightPane.set(null);
    }
    this.cdr.markForCheck();
  }

  onViewModeChange(mode: 'CN' | 'GHU' | null): void {
    if (!mode) {
      this.cdr.markForCheck();
      return;
    }
    this.selectedViewMode.set(mode);
    if (mode === 'CN') {
      const cns = this.currentSegmentCnList;
      if (cns.length > 0 && !this.selectedCnForRightPane()) {
        this.selectedCnForRightPane.set(cns[0]);
      }
    }
  }

  onGhuViewModeChange(mode: 'LOAD' | 'UNLOAD' | null): void {
    if (!mode) {
      this.cdr.markForCheck();
      return;
    }
    this.ghuViewMode.set(mode);
    this.selectedPendingGhus.set(new Set());
    this.selectedScannedGhus.set(new Set());
    this.scannedGhusSet.set(new Set());
    this.cdr.markForCheck();
  }

  get currentSegmentRowIndex(): number {
    const current = this.selectedSegment();
    if (!current || !this.routeSegments?.length) return 0;
    const currentId = this.getRouteSegmentId(current);
    const idx = this.routeSegments.findIndex(s =>
      s === current ||
      (currentId && this.getRouteSegmentId(s) === currentId) ||
      (current.sequence != null && s.sequence === current.sequence)
    );
    return idx >= 0 ? idx : 0;
  }

  // Event History items across all locations and operations
  get historyItems(): Array<{
    sequence: number | string;
    location: string;
    cnNumber?: string;
    qty?: number | string | null;
    eventType: string;
    eventDateTime?: string | null;
    remarks?: string | null;
    createdBy?: string | null;
    ghuSummary?: string;
  }> {
    const list: Array<{
      sequence: number | string;
      location: string;
      cnNumber?: string;
      qty?: number | string | null;
      eventType: string;
      eventDateTime?: string | null;
      remarks?: string | null;
      createdBy?: string | null;
      ghuSummary?: string;
    }> = [];

    this.routeSegments.forEach((seg, i) => {
      const locName = seg.location || this.getRouteSegmentName(seg);
      const seq = seg.sequence || '-';

      // Collect CN numbers associated with this segment for reference
      const segmentCns: string[] = [];
      const allSegmentConsignments = [
        ...((seg as any).loadCnsDetails || []),
        ...((seg as any).unloadCnsDetails || []),
        ...(seg.loadCns || []),
        ...(seg.unloadCns || [])
      ];
      allSegmentConsignments.forEach(c => {
        const cnNum = this.getConsignmentNumber(c);
        if (cnNum && !segmentCns.includes(cnNum)) {
          segmentCns.push(cnNum);
        }
      });
      const segmentCnSummary = segmentCns.join(', ');

      // 1. Gather all operation events and events (deduplicated by id or key)
      const rawEvents: any[] = [];
      const seenEventIds = new Set<string>();
      const addEventIfUnique = (ev: any) => {
        if (!ev) return;
        const key = ev.id || `${ev.eventType}_${ev.eventDateTime}_${ev.cnNumber || ev.cnId || ''}`;
        if (!seenEventIds.has(key)) {
          seenEventIds.add(key);
          rawEvents.push(ev);
        }
      };

      (seg.operationEvents || []).forEach(addEventIfUnique);
      ((seg as any).events || []).forEach(addEventIfUnique);

      if (rawEvents.length > 0) {
        rawEvents.forEach(ev => {
          let ghuText = '';
          if (Array.isArray(ev.ghus) && ev.ghus.length > 0) {
            ghuText = ev.ghus.map((g: any) => typeof g === 'string' ? g : (g.serialNo || g.serialNumber || g.ghuNumber || g.number)).filter(Boolean).join(', ');
          }
          // Resolve CN Number: ev.cnNumber -> ev.cnId resolved -> or segment's CNs if empty
          let cnNum = ev.cnNumber || ev.cnNo || '';
          if (!cnNum && ev.cnId) {
            const foundCn = this.getConsignmentByNumber(ev.cnId);
            if (foundCn) {
              cnNum = this.getConsignmentNumber(foundCn);
            }
          }
          if (!cnNum && (ev.eventType === 'LOAD' || ev.eventType === 'UNLOAD' || ev.eventType === 'ARRIVE' || ev.eventType === 'DEPARTURE' || ev.eventType === 'SKIP')) {
            cnNum = segmentCnSummary;
          }

          list.push({
            sequence: seq,
            location: locName,
            cnNumber: cnNum || segmentCnSummary || '-',
            qty: ev.qty != null ? ev.qty : null,
            eventType: ev.eventType || '-',
            eventDateTime: ev.eventDateTime || ev.createdAt || null,
            remarks: ev.remarks || '-',
            createdBy: ev.createdBy || (seg as any).createdBy || '-',
            ghuSummary: ghuText
          });
        });
      }

      // 2. If segment has arrived and not recorded in operationEvents, include ARRIVE
      const hasArriveEvent = rawEvents.some(e => e.eventType === 'ARRIVE' || e.eventType === 'ARRIVAL');
      if (seg.vehicleArrivedAt && !hasArriveEvent) {
        list.push({
          sequence: seq,
          location: locName,
          cnNumber: segmentCnSummary || '-',
          qty: null,
          eventType: 'ARRIVE',
          eventDateTime: seg.vehicleArrivedAt,
          remarks: '-',
          createdBy: (seg as any).createdBy || '-',
          ghuSummary: ''
        });
      }

      // 3. If segment has departed and not recorded in operationEvents, include DEPARTURE
      const hasDepartureEvent = rawEvents.some(e => e.eventType === 'DEPARTURE');
      if (seg.vehicleDepartedAt && !hasDepartureEvent) {
        list.push({
          sequence: seq,
          location: locName,
          cnNumber: segmentCnSummary || '-',
          qty: null,
          eventType: 'DEPARTURE',
          eventDateTime: seg.vehicleDepartedAt,
          remarks: seg.remarks || '-',
          createdBy: (seg as any).updateBy || (seg as any).createdBy || '-',
          ghuSummary: ''
        });
      }

      // 4. Fallback if segment only has lastEventType
      if (rawEvents.length === 0 && !seg.vehicleArrivedAt && !seg.vehicleDepartedAt && seg.lastEventType) {
        list.push({
          sequence: seq,
          location: locName,
          cnNumber: segmentCnSummary || '-',
          qty: null,
          eventType: seg.lastEventType,
          eventDateTime: seg.lastEventAt || null,
          remarks: seg.remarks || '-',
          createdBy: (seg as any).updateBy || (seg as any).createdBy || '-',
          ghuSummary: ''
        });
      }

      // 5. Transhipment event for transhipped points
      if (this.isSegmentTranshipped(seg, i) && !rawEvents.some((e: any) => this.isTranshipmentString(e?.eventType))) {
        list.push({
          sequence: seq,
          location: locName,
          cnNumber: segmentCnSummary || '-',
          qty: null,
          eventType: 'TRANSHIPMENT',
          eventDateTime: this.getSegmentLastEventAt(seg, i),
          remarks: seg.remarks || '-',
          createdBy: (seg as any).updateBy || (seg as any).createdBy || '-',
          ghuSummary: ''
        });
      }
    });

    // Sort by sequence ascending, then event date ascending
    return list.sort((a, b) => {
      const seqA = typeof a.sequence === 'number' ? a.sequence : parseInt(String(a.sequence), 10) || 0;
      const seqB = typeof b.sequence === 'number' ? b.sequence : parseInt(String(b.sequence), 10) || 0;
      if (seqA !== seqB) {
        return seqA - seqB;
      }
      const timeA = a.eventDateTime ? new Date(a.eventDateTime).getTime() : 0;
      const timeB = b.eventDateTime ? new Date(b.eventDateTime).getTime() : 0;
      return timeA - timeB;
    });
  }

  getEventSeverity(eventType: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' {
    switch ((eventType || '').toUpperCase()) {
      case 'ARRIVE':
      case 'ARRIVAL':
        return 'info';
      case 'DEPARTURE':
      case 'DEPART':
        return 'success';
      case 'LOAD':
        return 'warn';
      case 'UNLOAD':
        return 'secondary';
      case 'SKIP':
        return 'danger';
      case 'RESCHEDULE':
        return 'warn';
      case 'TRANSHIPMENT':
        return 'contrast';
      default:
        return 'info';
    }
  }

  // Departed / Dispatched history locations (kept for backward compatibility if referenced)
  get departedHistorySegments(): TripRouteSegment[] {
    return this.routeSegments.filter(s => {
      return !!s.vehicleDepartedAt || (s.operationEvents || []).some(e => e.eventType === 'DEPARTURE');
    });
  }

  openHistoryDialog(): void {
    this.showHistoryDialog.set(true);
    this.cdr.markForCheck();
  }

  closeHistoryDialog(): void {
    this.showHistoryDialog.set(false);
    this.cdr.markForCheck();
  }

  // Row lists based on View Mode (CN vs GHU)
  get currentSegmentCnList(): TripExecutionConsignment[] {
    const seg = this.selectedSegment();
    if (!seg) return [];
    const allCns = [
      ...((seg as any).loadCnsDetails || []),
      ...((seg as any).unloadCnsDetails || []),
      ...(seg.loadCns || []),
      ...(seg.unloadCns || [])
    ];
    // Combine unique CNs, prioritizing records that contain ghuDetails
    const map = new Map<string, TripExecutionConsignment>();
    allCns.forEach(cn => {
      const num = this.getConsignmentNumber(cn);
      if (!map.has(num) || (!(map.get(num) as any)?.ghuDetails?.length && (cn as any)?.ghuDetails?.length)) {
        if (typeof cn === 'object' && cn !== null) {
          const sum = this.getCnGhuSummary(cn, seg);
          (cn as any).ghuSummary = sum.summaryText;
        }
        map.set(num, cn);
      }
    });
    return Array.from(map.values());
  }

  isLastSegment(routeSegment: TripRouteSegment | null = this.selectedSegment(), rowIndex?: number): boolean {
    if (!routeSegment || !this.routeSegments?.length) return false;
    if (typeof rowIndex === 'number' && rowIndex >= 0) {
      return rowIndex >= this.routeSegments.length - 1;
    }
    const lastSeg = this.routeSegments[this.routeSegments.length - 1];
    if (routeSegment === lastSeg) return true;
    const currentId = this.getRouteSegmentId(routeSegment);
    const lastId = this.getRouteSegmentId(lastSeg);
    if (currentId && lastId && currentId === lastId) return true;
    if (routeSegment.sequence != null && lastSeg.sequence != null) {
      return routeSegment.sequence >= lastSeg.sequence;
    }
    const idx = this.routeSegments.findIndex(s => s === routeSegment || (currentId && this.getRouteSegmentId(s) === currentId));
    return idx >= 0 && idx >= this.routeSegments.length - 1;
  }

  isDeliveryLeg(routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    if (!routeSegment) return false;
    const seg = routeSegment as any;
    const segLeg = seg?.legBehavior;
    let tripLeg = this.selectedTrip?.legBehavior;
    if (!tripLeg && Array.isArray(this.selectedTrip?.bookingJobs)) {
      tripLeg = this.selectedTrip.bookingJobs.map((job: any) => job.legBehavior).filter(Boolean);
    }
    const isDeliveryValue = (val: any) => {
      if (!val) return false;
      if (Array.isArray(val)) {
        return val.some((v) => String(v).trim().toLowerCase().includes('delivery'));
      }
      return String(val).trim().toLowerCase().includes('delivery');
    };
    return isDeliveryValue(segLeg) || isDeliveryValue(tripLeg) || !this.isLastSegment(routeSegment);
  }

  isCnUnloaded(consignment: TripExecutionConsignment, routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    if (!routeSegment) return false;
    const cnNumber = this.getConsignmentNumber(consignment);
    const events: any[] = routeSegment.operationEvents || [];
    // Strictly check that this specific CN has an UNLOAD event
    const hasUnloadEvent = events.some((e) => e.eventType === 'UNLOAD' && e.cnNumber === cnNumber);
    return hasUnloadEvent;
  }

  isPickupAndDeliveryLeg(routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    if (!routeSegment) return false;
    const seg = routeSegment as any;
    const segLeg = seg?.legBehavior;
    let tripLeg = this.selectedTrip?.legBehavior;
    if (!tripLeg && Array.isArray(this.selectedTrip?.bookingJobs)) {
      tripLeg = this.selectedTrip.bookingJobs.map((job: any) => job.legBehavior).filter(Boolean);
    }
    const isPdValue = (val: any) => {
      if (!val) return false;
      if (Array.isArray(val)) {
        return val.some((v) => {
          const str = String(v).trim().toLowerCase();
          return str === 'pickup and delivery' || str === 'pickup_delivery';
        });
      }
      const str = String(val).trim().toLowerCase();
      return str === 'pickup and delivery' || str === 'pickup_delivery';
    };
    return isPdValue(segLeg) || isPdValue(tripLeg);
  }

  isPodButtonVisible(consignment: TripExecutionConsignment, routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    if (!routeSegment) return false;

    const isDelivery = this.isDeliveryLeg(routeSegment);
    const isPickupAndDelivery = this.isPickupAndDeliveryLeg(routeSegment);

    // Show POD if it's a Delivery OR a Pickup & Delivery leg, AND the CN is currently being unloaded
    if (!(isDelivery || isPickupAndDelivery) || !this.isCnUnloaded(consignment, routeSegment)) {
      return false;
    }

    // Do not hide the button if POD is submitted. The HTML template handles styling the button as green when submitted.
    // if (this.isPodSubmittedForCn(consignment, routeSegment)) {
    //   return false;
    // }
    return true;
  }

  isPodSubmittedForCn(consignment: TripExecutionConsignment, routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    const cnNumber = this.getConsignmentNumber(consignment);
    if (!cnNumber) return false;

    if (this.podSubmittedByCn().has(cnNumber)) {
      return true;
    }

    const rec = consignment as any;
    if (rec?.podStatusId || rec?.podStatusDetails?.id) {
      return true;
    }

    if (routeSegment) {
      const unloadCns = (routeSegment.unloadCns || []) as any[];
      const matchedUnload = unloadCns.find(c => this.getConsignmentNumber(c) === cnNumber);
      if (matchedUnload?.podStatusId || matchedUnload?.podStatusDetails?.id) {
        return true;
      }

      const loadCns = (routeSegment.loadCns || []) as any[];
      const matchedLoad = loadCns.find(c => this.getConsignmentNumber(c) === cnNumber);
      if (matchedLoad?.podStatusId || matchedLoad?.podStatusDetails?.id) {
        return true;
      }

      const events: any[] = routeSegment.operationEvents || [];
      const hasPodDocInEvents = events.some((e) =>
        (e.cnNumber === cnNumber || e.cnNumber === null) &&
        ((Array.isArray(e.podDocuments) && e.podDocuments.length > 0) || e.eventType === 'POD')
      );
      if (hasPodDocInEvents) return true;
    }

    const cnRec = this.getConsignmentByNumber(cnNumber) as any;
    if (cnRec?.podStatusId || cnRec?.podStatusDetails?.id || cnRec?.podDocuments?.length > 0) {
      return true;
    }

    return false;
  }

  isDepartureDisabled(routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    return false;
  }

  getSegmentAggregate(segment: TripRouteSegment, type: 'LOAD' | 'UNLOAD', property: 'totalWeight' | 'totalVolume', fallback?: number): number {
    const cns = type === 'LOAD' ? segment.loadCns : segment.unloadCns;
    if (!cns || cns.length === 0) return fallback || 0;
    let sum = 0;
    for (const cn of cns) {
      const rec = (typeof cn === 'string' ? this.getConsignmentByNumber(cn) : cn) as any;
      sum += Number(rec?.[property]) || 0;
    }
    return sum || fallback || 0;
  }

  getCnProperty(cn: TripExecutionConsignment, property: 'totalWeight' | 'totalVolume'): number {
    const rec = (typeof cn === 'string' ? this.getConsignmentByNumber(cn) : cn) as any;
    return Number(rec?.[property]) || 0;
  }

  getDepartureTooltip(routeSegment: TripRouteSegment | null = this.selectedSegment()): string {
    return this.t('buttons.departure', 'Departure');
  }

  openDedicatedPodDialogForCn(consignment: TripExecutionConsignment): void {
    const cnNumber = this.getConsignmentNumber(consignment);
    const cnRec = this.getConsignmentByNumber(cnNumber);
    const cnId = cnRec?.cnId || (cnRec as any)?.id || '';

    let existingFiles = this.podFilesByCn.get(cnNumber) || [];
    if (cnRec) {
      const cnRecFiles = this.mapExistingPodFiles(cnRec.podDocuments || cnRec.attachments || []);
      if (cnRecFiles.length > 0) {
        existingFiles = cnRecFiles;
      }
    }

    this.selectedPodCnNumber.set(cnNumber);
    this.selectedPodCnId.set(cnId);
    this.selectedPodExistingFiles.set(existingFiles);
    this.selectedPodInitialOk.set(true);
    this.showDedicatedPodDialog.set(true);
    this.cdr.markForCheck();
  }

  onDedicatedPodSaved(event: { cnId: string; cnNumber: string; podOk: boolean; podStatus: 'OK' | 'NOT_OK'; files: UploadedFile[] }): void {
    const map = new Map(this.podSubmittedByCn());
    map.set(event.cnNumber, true);
    this.podSubmittedByCn.set(map);

    const updateCnList = (list: any[]) => {
      list?.forEach(cn => {
        if (this.getConsignmentNumber(cn) === event.cnNumber) {
          cn.podStatusId = cn.podStatusId || 'temp_saved';
          cn.podStatus = event.podStatus;
          cn.podStatusValue = event.podStatus;
        }
      });
    };
    if (this.selectedSegment()) {
      updateCnList(this.selectedSegment()!.unloadCns as any);
      updateCnList(this.selectedSegment()!.loadCns as any);
    }

    this.podFilesByCn.set(event.cnNumber, event.files);
    this.refreshTripDetails();
    this.cdr.markForCheck();
  }

  onDedicatedPodClosed(): void {
    this.showDedicatedPodDialog.set(false);
    this.cdr.markForCheck();
  }

  getGhuObjectsForConsignment(
    consignment: TripExecutionConsignment,
    routeSegment?: TripRouteSegment | null
  ): Array<{ id: string; number: string; ghuNumber: string; name: string; nameCode: string; ghuNameCode: string; ghuName: string; ghuCode: string; depsCount?: number }> {
    const cnNum = this.getConsignmentNumber(consignment);
    let ghuArray: TripExecutionGhuDetail[] = [];

    if (typeof consignment === 'object' && consignment !== null) {
      const rec = consignment as any;
      if (Array.isArray(rec.ghuDetails) && rec.ghuDetails.length > 0) {
        ghuArray = rec.ghuDetails;
      } else if (Array.isArray(rec.ghus) && rec.ghus.length > 0) {
        ghuArray = rec.ghus;
      }
    }

    if (!ghuArray.length && cnNum) {
      const segsToSearch = routeSegment ? [routeSegment] : (this.routeSegments || this.selectedTrip?.routeSegment || []);
      for (const seg of segsToSearch) {
        const segCns = [
          ...((seg as any).loadCns || []),
          ...((seg as any).unloadCns || []),
          ...((seg as any).loadCnsDetails || []),
          ...((seg as any).unloadCnsDetails || [])
        ];
        const matched = segCns.find((d: any) => this.getConsignmentNumber(d) === cnNum);
        if (matched && typeof matched === 'object') {
          const mGhus = Array.isArray(matched.ghuDetails) && matched.ghuDetails.length > 0
            ? matched.ghuDetails
            : (Array.isArray(matched.ghus) && matched.ghus.length > 0 ? matched.ghus : []);
          if (mGhus.length > 0) {
            ghuArray = mGhus;
            break;
          }
        }
      }
    }

    if (!ghuArray.length && cnNum && this.selectedTrip) {
      const tripCns = (this.selectedTrip as any).consignments || (this.selectedTrip as any).tripConsignments || (this.selectedTrip as any).cns || [];
      const matched = tripCns.find((d: any) => this.getConsignmentNumber(d) === cnNum);
      if (matched && typeof matched === 'object') {
        const mGhus = Array.isArray(matched.ghuDetails) && matched.ghuDetails.length > 0
          ? matched.ghuDetails
          : (Array.isArray(matched.ghus) && matched.ghus.length > 0 ? matched.ghus : []);
        if (mGhus.length > 0) {
          ghuArray = mGhus;
        }
      }
    }

    const result: Array<{ id: string; number: string; ghuNumber: string; name: string; nameCode: string; ghuNameCode: string; ghuName: string; ghuCode: string; depsCount?: number }> = [];

    if (Array.isArray(ghuArray) && ghuArray.length > 0) {
      for (let idx = 0; idx < ghuArray.length; idx++) {
        const ghu = ghuArray[idx];
        if (!ghu) continue;
        const ghuId = ghu.ghuId || ghu.id || '';
        const ghuName = (ghu.ghuName || '').replace(/\s+/g, ' ').trim();
        const ghuCode = (ghu.ghuCode || '').replace(/\s+/g, ' ').trim();
        let nameCode = (ghu.ghuNameCode || '').replace(/\s+/g, ' ').trim();
        if (!nameCode) {
          nameCode = ghuName && ghuCode ? `${ghuName} (${ghuCode})` : (ghuName || ghuCode || 'GHU');
        }

        const serials: string[] = Array.isArray(ghu.labelSerials) ? ghu.labelSerials : [];

        if (serials.length > 0) {
          for (const s of serials) {
            const serialNum = typeof s === 'string' ? s.trim() : String(s || '').trim();
            if (serialNum && serialNum !== '-') {
              const serialDetail = Array.isArray(ghu.labelSerialDetails)
                ? ghu.labelSerialDetails.find((d: any) => String(d?.serialNo || '').trim().toLowerCase() === serialNum.toLowerCase())
                : null;
              const serialDepsCount = serialDetail && typeof serialDetail.depsCount === 'number'
                ? serialDetail.depsCount
                : (typeof ghu.depsCount === 'number' ? ghu.depsCount : 0);

              result.push({
                id: ghuId,
                number: serialNum,
                ghuNumber: serialNum,
                name: nameCode,
                nameCode,
                ghuNameCode: nameCode,
                ghuName,
                ghuCode,
                depsCount: serialDepsCount
              });
            }
          }
        } else {
          // Serial is not available in labelSerials: in table also don't show serial (show '-')
          result.push({
            id: ghuId,
            number: '-',
            ghuNumber: '-',
            name: nameCode,
            nameCode,
            ghuNameCode: nameCode,
            ghuName,
            ghuCode,
            depsCount: typeof ghu.depsCount === 'number' ? ghu.depsCount : 0
          });
        }
      }
    }

    return result;
  }

  getGhuSerialsForConsignment(consignment: TripExecutionConsignment, routeSegment?: TripRouteSegment | null): string[] {
    return this.getGhuObjectsForConsignment(consignment, routeSegment).map(g => g.number);
  }

  getGhuNamesForConsignment(consignment: TripExecutionConsignment, routeSegment?: TripRouteSegment | null): string[] {
    const names = this.getGhuObjectsForConsignment(consignment, routeSegment).map(g => g.name).filter(Boolean);
    return Array.from(new Set(names));
  }

  currentSegmentGhuList = computed(() => {
    const seg = this.selectedSegment();
    if (!seg) return [];
    const mode = this.ghuViewMode();
    const detailsList = mode === 'LOAD' ? ((seg as any).loadCnsDetails || []) : ((seg as any).unloadCnsDetails || []);
    const cnsList = mode === 'LOAD' ? (seg.loadCns || []) : (seg.unloadCns || []);
    const sourceList = [...detailsList, ...cnsList];

    // Combine unique CNs for the selected mode, prioritizing records with ghuDetails
    const map = new Map<string, TripExecutionConsignment>();
    sourceList.forEach(cn => {
      const num = this.getConsignmentNumber(cn);
      if (!map.has(num) || (!(map.get(num) as any)?.ghuDetails?.length && (cn as any)?.ghuDetails?.length)) {
        map.set(num, cn);
      }
    });
    const cnList = Array.from(map.values());

    const ghuRows: GhuRowItem[] = [];

    cnList.forEach(cn => {
      const cnNumber = this.getConsignmentNumber(cn);
      const cnId = (typeof cn === 'object' && cn !== null) ? (cn as any).cnId || (cn as any).id || '' : '';
      const ghuObjs = this.getGhuObjectsForConsignment(cn, seg);
      const totalPackages = this.getConsignmentTotalPackages(cn) ?? undefined;

      if (ghuObjs.length > 0) {
        ghuObjs.forEach(g => {
          ghuRows.push({
            ghuId: g.id,
            ghuNumber: g.number,
            ghuName: g.nameCode || g.name,
            ghuNameCode: g.nameCode || g.name,
            cnId,
            cnNumber,
            totalPackages,
            consignment: cn,
            routeSegment: seg
          });
        });
      }
    });

    return ghuRows;
  });

  pendingGhuList = computed(() => {
    const mode = this.ghuViewMode();
    return this.currentSegmentGhuList().filter(g =>
      !this.scannedGhusSet().has(g.ghuNumber) && !this.isCnSaved(g.cnNumber, mode)
    );
  });

  scannedGhuList = computed(() => {
    const mode = this.ghuViewMode();
    return this.currentSegmentGhuList().filter(g =>
      this.scannedGhusSet().has(g.ghuNumber) || this.isCnSaved(g.cnNumber, mode)
    );
  });

  hasLoadCnsAtSegment = computed(() => {
    const seg = this.selectedSegment();
    return !!seg && Array.isArray(seg.loadCns) && seg.loadCns.length > 0;
  });

  hasUnloadCnsAtSegment = computed(() => {
    const seg = this.selectedSegment();
    return !!seg && Array.isArray(seg.unloadCns) && seg.unloadCns.length > 0;
  });

  hasArrivedAtSegment = computed(() => {
    const seg = this.selectedSegment();
    if (!seg) return false;
    if (this.isSegmentTranshipped(seg)) return false;
    return !!seg.vehicleArrivedAt || (seg.operationEvents || []).some(e => e.eventType === 'ARRIVE');
  });

  isCnSaved(cnNumber: string, actionType: 'LOAD' | 'UNLOAD'): boolean {
    const seg = this.selectedSegment();
    if (!seg) return false;
    const events: any[] = seg.operationEvents || [];
    return events.some(e => e.eventType === actionType && (e.cnNumber === cnNumber || e.cnNumber === null));
  }

  togglePendingGhu(ghuNumber: string, checked: boolean): void {
    const set = new Set(this.selectedPendingGhus());
    if (checked) set.add(ghuNumber);
    else set.delete(ghuNumber);
    this.selectedPendingGhus.set(set);
  }

  toggleScannedGhu(ghuNumber: string, checked: boolean): void {
    const set = new Set(this.selectedScannedGhus());
    if (checked) set.add(ghuNumber);
    else set.delete(ghuNumber);
    this.selectedScannedGhus.set(set);
  }

  toggleAllPending(): void {
    const list = this.pendingGhuList().map(g => g.ghuNumber);
    this.selectedPendingGhus.set(new Set(list));
    this.cdr.markForCheck();
  }

  onToggleAllPendingChange(): void {
    if (this.pendingGhuList().length > 0) {
      if (this.selectedPendingGhus().size === this.pendingGhuList().length) {
        this.selectedPendingGhus.set(new Set());
      } else {
        this.toggleAllPending();
      }
    }
  }

  getUnsavedScannedCount(): number {
    const mode = this.ghuViewMode();
    return this.scannedGhuList().filter(g => !this.isCnSaved(g.cnNumber, mode)).length;
  }

  toggleAllScanned(): void {
    const mode = this.ghuViewMode();
    const list = this.scannedGhuList()
      .filter(g => !this.isCnSaved(g.cnNumber, mode))
      .map(g => g.ghuNumber);
    this.selectedScannedGhus.set(new Set(list));
    this.cdr.markForCheck();
  }

  onToggleAllScannedChange(): void {
    const mode = this.ghuViewMode();
    const unsavedScanned = this.scannedGhuList().filter(g => !this.isCnSaved(g.cnNumber, mode));
    if (unsavedScanned.length > 0) {
      if (this.selectedScannedGhus().size === unsavedScanned.length) {
        this.selectedScannedGhus.set(new Set());
      } else {
        this.toggleAllScanned();
      }
    }
  }

  moveSelectedToScanned(): void {
    const scanned = new Set(this.scannedGhusSet());
    this.selectedPendingGhus().forEach(ghu => scanned.add(ghu));
    this.scannedGhusSet.set(scanned);
    this.selectedPendingGhus.set(new Set());
    this.activeGhuTab.set('SCANNED');
    this.cdr.markForCheck();
  }

  moveSelectedToPending(): void {
    const scanned = new Set(this.scannedGhusSet());
    this.selectedScannedGhus().forEach(ghu => scanned.delete(ghu));
    this.scannedGhusSet.set(scanned);
    this.selectedScannedGhus.set(new Set());
    this.cdr.markForCheck();
  }

  onHandheldScanEntry(): void {
    if (this.tripTranshipment?.visible) return;
    const input = this.ghuScanInput().trim();
    if (!input) return;
    const mode = this.ghuViewMode();
    const exists = this.currentSegmentGhuList().find(g => g.ghuNumber === input || g.ghuName === input);
    if (exists) {
      if (this.isCnSaved(exists.cnNumber, mode)) {
        this.utilityService.showWarn(`GHU ${input} is already saved for this action.`);
      } else {
        const scanned = new Set(this.scannedGhusSet());
        scanned.add(exists.ghuNumber);
        this.scannedGhusSet.set(scanned);
        this.activeGhuTab.set('SCANNED');
      }
    } else {
      this.utilityService.showWarn(`GHU ${input} not found in this segment.`);
    }
    this.ghuScanInput.set('');
    this.cdr.markForCheck();
  }

  // Excess GHUs for Load/Unload
  excessGhuRows = signal<ExcessGhuItem[]>([]);
  currentActionBaseQty = signal<number>(0);

  bulkScannedGhusForAction = computed(() => {
    const actionType = this.currentAction();
    if (!actionType || (actionType !== 'LOAD' && actionType !== 'UNLOAD')) return [];
    return this.scannedGhuList().filter(g => !this.isCnSaved(g.cnNumber, actionType));
  });

  bulkActionAvailableCns = computed(() => {
    const scanned = this.bulkScannedGhusForAction();
    const map = new Map<string, { cnNumber: string; cnId: string }>();
    scanned.forEach(s => {
      if (!map.has(s.cnNumber)) {
        map.set(s.cnNumber, { cnNumber: s.cnNumber, cnId: s.cnId });
      }
    });
    return Array.from(map.values());
  });

  getBulkGhuTotalQty(): number | string {
    const availableCns = this.bulkActionAvailableCns();
    if (availableCns.length > 0) {
      let sum = 0;
      let hasPkgs = false;
      availableCns.forEach(c => {
        const cnRec = this.getConsignmentByNumber(c.cnNumber);
        const pkgs = cnRec ? this.getConsignmentTotalPackages(cnRec) : null;
        if (typeof pkgs === 'number') {
          sum += pkgs;
          hasPkgs = true;
        }
      });
      if (hasPkgs) return sum;
    }
    const seg = this.selectedSegment();
    if (seg) {
      const action = this.currentAction();
      const sourceList = action === 'LOAD' ? (seg.loadCns || []) : (seg.unloadCns || []);
      let sum = 0;
      let hasPkgs = false;
      sourceList.forEach(c => {
        const pkgs = this.getConsignmentTotalPackages(c);
        if (typeof pkgs === 'number') {
          sum += pkgs;
          hasPkgs = true;
        }
      });
      if (hasPkgs) return sum;
    }
    const totalGhus = this.pendingGhuList().length + this.scannedGhuList().length;
    return totalGhus > 0 ? totalGhus : '-';
  }

  onExcessRowCnChange(exRow: ExcessGhuItem): void {
    const matched = this.bulkActionAvailableCns().find(c => c.cnNumber === exRow.cnNumber);
    if (matched) {
      exRow.cnId = matched.cnId;
      if (!exRow.ghuId) {
        const info = this.getLastGhuInfoForCn(exRow.cnNumber, []);
        exRow.ghuId = info.ghuId;
        exRow.ghuName = info.ghuName;
        exRow.selectedGhuOption = info.selectedOption;
      }
    }
  }

  onExcessGhuOptionSelect(exRow: ExcessGhuItem, option: any): void {
    if (option) {
      exRow.ghuId = option.id || '';
      exRow.ghuName = option.nameCode || option.name || option.description || option.code || '';
      exRow.selectedGhuOption = option;
    } else {
      exRow.ghuId = '';
      exRow.ghuName = '';
      exRow.selectedGhuOption = null;
    }
  }

  private getLastGhuInfoForCn(cnNumber: string, currentRows: ExcessGhuItem[]): { ghuId: string; ghuName: string; selectedOption: any } {
    if (currentRows && currentRows.length > 0) {
      for (let i = currentRows.length - 1; i >= 0; i--) {
        const row = currentRows[i];
        if (row?.ghuId || row?.ghuName) {
          return {
            ghuId: row.ghuId || '',
            ghuName: row.ghuName || '',
            selectedOption: row.selectedGhuOption || (row.ghuId ? { id: row.ghuId, nameCode: row.ghuName, name: row.ghuName } : null)
          };
        }
      }
    }

    const cnRec = this.getConsignmentByNumber(cnNumber);
    if (cnRec) {
      const ghuObjs = this.getGhuObjectsForConsignment(cnRec, this.selectedSegment());
      if (ghuObjs && ghuObjs.length > 0) {
        const lastObj = ghuObjs[ghuObjs.length - 1];
        const ghuId = lastObj.id || (cnRec as any)?.ghuId || '';
        const ghuName = lastObj.name || (cnRec as any)?.ghuName || '';
        return {
          ghuId,
          ghuName,
          selectedOption: ghuId ? { id: ghuId, nameCode: ghuName, name: ghuName } : null
        };
      }
      if ((cnRec as any)?.ghuId || (cnRec as any)?.ghuName) {
        const ghuId = (cnRec as any).ghuId || '';
        const ghuName = (cnRec as any).ghuName || '';
        return {
          ghuId,
          ghuName,
          selectedOption: ghuId ? { id: ghuId, nameCode: ghuName, name: ghuName } : null
        };
      }
    }

    const ghus = this.availableGhusForCurrentCn();
    if (ghus && ghus.length > 0) {
      const lastGhu = ghus[ghus.length - 1];
      const name = this.getGhuName(lastGhu);
      if (name && name !== '-') {
        return { ghuId: '', ghuName: name, selectedOption: null };
      }
    }

    return { ghuId: '', ghuName: '', selectedOption: null };
  }

  private getLastGhuInfoForBulk(currentRows: ExcessGhuItem[]): { ghuId: string; ghuName: string; selectedOption: any } {
    if (currentRows && currentRows.length > 0) {
      for (let i = currentRows.length - 1; i >= 0; i--) {
        const row = currentRows[i];
        if (row?.ghuId || row?.ghuName) {
          return {
            ghuId: row.ghuId || '',
            ghuName: row.ghuName || '',
            selectedOption: row.selectedGhuOption || (row.ghuId ? { id: row.ghuId, nameCode: row.ghuName, name: row.ghuName } : null)
          };
        }
      }
    }

    const scannedList = this.bulkScannedGhusForAction();
    if (scannedList && scannedList.length > 0) {
      for (let i = scannedList.length - 1; i >= 0; i--) {
        const item = scannedList[i];
        if (item?.ghuId || item?.ghuName) {
          const ghuId = item.ghuId || '';
          const ghuName = item.ghuName || '';
          return {
            ghuId,
            ghuName,
            selectedOption: ghuId ? { id: ghuId, nameCode: ghuName, name: ghuName } : null
          };
        }
      }
    }

    return { ghuId: '', ghuName: '', selectedOption: null };
  }

  syncExcessGhuRows(enteredQty: number | null, baseQty: number, cnNumber: string, cnId: string): void {
    if (this.currentAction() === 'LOAD') {
      this.excessGhuRows.set([]);
      return;
    }
    const qty = enteredQty != null ? Number(enteredQty) : baseQty;
    const excessCount = Math.max(0, qty - baseQty);
    const currentRows = [...this.excessGhuRows()];

    if (excessCount > currentRows.length) {
      const toAdd = excessCount - currentRows.length;
      for (let i = 0; i < toAdd; i++) {
        const defaultInfo = this.getLastGhuInfoForCn(cnNumber, currentRows);
        currentRows.push({
          id: crypto.randomUUID(),
          ghuSl: '',
          ghuId: defaultInfo.ghuId,
          ghuName: defaultInfo.ghuName,
          selectedGhuOption: defaultInfo.selectedOption,
          cnNumber: cnNumber || '',
          cnId: cnId || ''
        });
      }
    } else if (excessCount < currentRows.length) {
      currentRows.splice(excessCount);
    }

    this.excessGhuRows.set(currentRows);
    this.cdr.markForCheck();
  }

  syncExcessGhuRowsForBulk(enteredQty: number | null): void {
    if (this.currentAction() === 'LOAD') {
      this.excessGhuRows.set([]);
      return;
    }
    const baseQty = this.getMinAllowedQtyForBulk();
    const qty = enteredQty != null ? Number(enteredQty) : baseQty;
    const excessCount = Math.max(0, qty - baseQty);
    const currentRows = [...this.excessGhuRows()];

    const scannedList = this.bulkScannedGhusForAction();
    const defaultCn = scannedList[0]?.cnNumber || '';
    const defaultCnId = scannedList[0]?.cnId || '';

    if (excessCount > currentRows.length) {
      const toAdd = excessCount - currentRows.length;
      for (let i = 0; i < toAdd; i++) {
        const defaultInfo = this.getLastGhuInfoForBulk(currentRows);
        currentRows.push({
          id: crypto.randomUUID(),
          ghuSl: '',
          ghuId: defaultInfo.ghuId,
          ghuName: defaultInfo.ghuName,
          selectedGhuOption: defaultInfo.selectedOption,
          cnNumber: defaultCn,
          cnId: defaultCnId
        });
      }
    } else if (excessCount < currentRows.length) {
      currentRows.splice(excessCount);
    }

    this.excessGhuRows.set(currentRows);
    this.cdr.markForCheck();
  }

  getMinAllowedQtyForCurrentCn(): number {
    if (this.availableGhusForCurrentCn().length > 0) {
      return this.selectedGhuSet().size;
    }
    return 0;
  }

  getMinAllowedQtyForBulk(): number {
    return this.bulkScannedGhusForAction().length;
  }

  onCnSelectedQtyChange(val: any): void {
    if (this.currentAction() === 'LOAD') return;
    const cnNumber = this.currentGhuCnNumber();
    const cnRec = this.getConsignmentByNumber(cnNumber);
    const cnId = cnRec?.cnId || (cnRec as any)?.id || '';
    const minQty = this.getMinAllowedQtyForCurrentCn();

    if (val === '' || val == null) {
      return;
    }

    const qty = Number(val);
    if (isNaN(qty)) return;

    if (this.availableGhusForCurrentCn().length > 0 && qty < minQty) {
      this.syncExcessGhuRows(minQty, minQty, cnNumber, cnId);
      return;
    }

    this.syncExcessGhuRows(qty, minQty, cnNumber, cnId);
  }

  onCnSelectedQtyChangeOrBlur(val: any): void {
    if (this.currentAction() === 'LOAD') return;
    const cnNumber = this.currentGhuCnNumber();
    const minQty = this.getMinAllowedQtyForCurrentCn();
    const hasGhus = this.availableGhusForCurrentCn().length > 0;
    const itemForm = this.executionItems.at(0);
    if (!itemForm) return;

    const action = this.currentAction();
    const qtyControl = action === 'UNLOAD' ? itemForm.controls.unloadQty : itemForm.controls.loadQty;
    const enteredQty = val !== '' && val != null ? Number(val) : null;

    if (hasGhus && (enteredQty == null || isNaN(enteredQty) || enteredQty < minQty)) {
      const restoredQty = minQty + this.excessGhuRows().length;
      qtyControl.setValue(restoredQty, { emitEvent: false });
      qtyControl.markAsTouched();
      qtyControl.updateValueAndValidity();

      const cnRec = this.getConsignmentByNumber(cnNumber);
      const cnId = cnRec?.cnId || (cnRec as any)?.id || '';
      this.syncExcessGhuRows(restoredQty, minQty, cnNumber, cnId);

      const warnMsg = this.t(
        'errorMessages.qtyCannotBeLessThanSelectedGhus',
        'Selected quantity cannot be less than selected GHUs ({count}). For shortage, please unselect GHUs.'
      ).replace('{count}', String(minQty));
      this.utilityService.showWarn(warnMsg);
    } else if (enteredQty != null && !isNaN(enteredQty)) {
      const cnRec = this.getConsignmentByNumber(cnNumber);
      const cnId = cnRec?.cnId || (cnRec as any)?.id || '';
      this.syncExcessGhuRows(enteredQty, minQty, cnNumber, cnId);
    }
  }

  onBulkQtyChange(val: any): void {
    if (this.currentAction() === 'LOAD') return;
    if (val === '' || val == null) return;
    const qty = Number(val);
    if (isNaN(qty)) return;

    const minQty = this.getMinAllowedQtyForBulk();
    if (qty < minQty) {
      this.syncExcessGhuRowsForBulk(minQty);
      return;
    }
    this.syncExcessGhuRowsForBulk(qty);
  }

  onBulkQtyChangeOrBlur(val: any): void {
    if (this.currentAction() === 'LOAD') return;
    const minQty = this.getMinAllowedQtyForBulk();
    const bulkControl = this.tripExecutionActionForm.controls.bulkQty;
    const enteredQty = val !== '' && val != null ? Number(val) : null;

    if (enteredQty == null || isNaN(enteredQty) || enteredQty < minQty) {
      const restoredQty = minQty + this.excessGhuRows().length;
      bulkControl.setValue(restoredQty, { emitEvent: false });
      bulkControl.markAsTouched();
      bulkControl.updateValueAndValidity();
      this.syncExcessGhuRowsForBulk(restoredQty);

      const warnMsg = this.t(
        'errorMessages.qtyCannotBeLessThanSelectedGhus',
        'Selected quantity cannot be less than selected GHUs ({count}). For shortage, please unselect GHUs.'
      ).replace('{count}', String(minQty));
      this.utilityService.showWarn(warnMsg);
    } else {
      this.syncExcessGhuRowsForBulk(enteredQty);
    }
  }

  removeExcessRow(index: number): void {
    if (this.currentAction() === 'LOAD') return;
    const rows = [...this.excessGhuRows()];
    if (index >= 0 && index < rows.length) {
      rows.splice(index, 1);
      this.excessGhuRows.set(rows);

      if (this.isBulkGhuAction()) {
        const minQty = this.getMinAllowedQtyForBulk();
        const newBulk = minQty + rows.length;
        this.tripExecutionActionForm.controls.bulkQty.setValue(newBulk, { emitEvent: false });
        this.tripExecutionActionForm.controls.bulkQty.updateValueAndValidity();
      } else {
        const itemForm = this.executionItems.at(0);
        if (itemForm) {
          const minQty = this.getMinAllowedQtyForCurrentCn();
          const newQty = minQty + rows.length;
          if (this.currentAction() === 'LOAD') {
            itemForm.controls.loadQty.setValue(newQty, { emitEvent: false });
            itemForm.controls.loadQty.updateValueAndValidity();
          } else if (this.currentAction() === 'UNLOAD') {
            itemForm.controls.unloadQty.setValue(newQty, { emitEvent: false });
            itemForm.controls.unloadQty.updateValueAndValidity();
          }
        }
      }
      this.cdr.markForCheck();
    }
  }

  isDuplicateGhuSl(exRow: ExcessGhuItem): boolean {
    const sl = exRow.ghuSl?.trim().toLowerCase();
    if (!sl) return false;

    const cnNumber = exRow.cnNumber;

    // Check against other excess rows for the same CN
    const otherExcess = this.excessGhuRows().filter(r => r.id !== exRow.id && r.cnNumber === cnNumber);
    if (otherExcess.some(r => r.ghuSl?.trim().toLowerCase() === sl)) {
      return true;
    }

    // Check against existing GHUs for this CN
    if (this.isBulkGhuAction()) {
      const scannedList = this.bulkScannedGhusForAction();
      if (scannedList.some(g => g.cnNumber === cnNumber && g.ghuNumber?.trim().toLowerCase() === sl)) {
        return true;
      }
    } else {
      const existingGhus = this.availableGhusForCurrentCn();
      if (existingGhus.some(g => g.trim().toLowerCase() === sl)) {
        return true;
      }
    }

    return false;
  }

  isBulkGhuAction(): boolean {
    return this.selectedViewMode() === 'GHU' &&
      (this.currentAction() === 'LOAD' || this.currentAction() === 'UNLOAD') &&
      this.executionItems.length === 0;
  }

  openBulkGhuActionDialog(actionType: 'LOAD' | 'UNLOAD'): void {
    this.maxDate = new Date();
    const tripId = this.selectedTrip?.id;
    const routeSegment = this.selectedSegment();
    if (!tripId || !routeSegment || this.isSegmentTranshipped(routeSegment) || this.isTripTranshipped) return;

    const scannedList = this.scannedGhuList().filter(g => !this.isCnSaved(g.cnNumber, actionType));
    if (scannedList.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.noGhusScanned', 'Please scan at least one GHU first.'));
      return;
    }

    this.proceedWithBulkGhuActionDialog(actionType);
  }

  private proceedWithBulkGhuActionDialog(actionType: 'LOAD' | 'UNLOAD'): void {
    this.currentAction.set(actionType);
    this.currentGhuCnNumber.set('');
    this.availableGhusForCurrentCn.set([]);
    this.resetTripExecutionActionForm();

    // Group scanned GHUs by cnNumber to be used during submit
    const scannedList = this.scannedGhuList().filter(g => !this.isCnSaved(g.cnNumber, actionType));
    const baseQty = scannedList.length;
    this.currentActionBaseQty.set(baseQty);
    this.excessGhuRows.set([]);

    // Prefill current date/time and bulk quantity
    this.tripExecutionActionForm.controls.eventDateTime.setValue(this.maxDate);
    this.tripExecutionActionForm.controls.bulkQty.setValue(baseQty);
    if (actionType === 'LOAD') {
      this.tripExecutionActionForm.controls.bulkQty.disable();
    } else {
      this.tripExecutionActionForm.controls.bulkQty.enable();
    }

    const cnMap = new Map<string, Set<string>>();
    scannedList.forEach(ghu => {
      if (!cnMap.has(ghu.cnNumber)) cnMap.set(ghu.cnNumber, new Set());
      cnMap.get(ghu.cnNumber)!.add(ghu.ghuNumber);
    });
    cnMap.forEach((ghuSet, cnNumber) => {
      this.selectedGhusByCn.set(cnNumber, ghuSet);
    });

    this.showTripExecutionActionDialog.set(true);
    this.cdr.markForCheck();
  }

  // Action Visibility Logic
  isSegmentActionEnabled(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, rowIndex?: number): boolean {
    const hasArrived = !!routeSegment.vehicleArrivedAt || (routeSegment.operationEvents || []).some(e => e.eventType === 'ARRIVE');
    const idx = (typeof rowIndex === 'number' && rowIndex >= 0)
      ? rowIndex
      : this.routeSegments.findIndex(s => s === routeSegment || (this.getRouteSegmentId(s) && this.getRouteSegmentId(s) === this.getRouteSegmentId(routeSegment)));

    if (actionType === 'ARRIVE') {
      if (idx <= 0) return true;
      const previousSegment = this.routeSegments[idx - 1];
      const prevDeparted = !!previousSegment?.vehicleDepartedAt || (previousSegment?.operationEvents || []).some(e => e.eventType === 'DEPARTURE');
      const prevEvents: any[] = previousSegment?.operationEvents || [];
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

  isSkipVisible(routeSegment: TripRouteSegment, rowIndex: number): boolean {
    if (this.isSegmentTranshipped(routeSegment, rowIndex) || this.isTripTranshipped) return false;
    const hasSkipped = (routeSegment.operationEvents || []).some(e => e.eventType === 'SKIP');
    if (hasSkipped) return false;
    if (rowIndex === 0 || rowIndex >= (this.routeSegments?.length || 0) - 1) return false;
    if (this.isLastSegment(routeSegment, rowIndex)) return false;
    if (!this.isSegmentActionEnabled(routeSegment, 'ARRIVE', rowIndex)) return false;
    const hasArrived = !!routeSegment.vehicleArrivedAt || (routeSegment.operationEvents || []).some(e => e.eventType === 'ARRIVE');
    return !hasArrived;
  }

  hasLoadOrUnloadCns(routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    if (!routeSegment) return false;
    const loadCns = (routeSegment.loadCns || (routeSegment as any).loadCnsDetails || []);
    const unloadCns = (routeSegment.unloadCns || (routeSegment as any).unloadCnsDetails || []);
    return (loadCns.length > 0) || (unloadCns.length > 0);
  }

  hasLoadedOrUnloaded(routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    if (!routeSegment) return false;
    const events: any[] = (routeSegment as any).operationEvents || [];
    const hasEvent = events.some((e: any) => e.eventType === 'LOAD' || e.eventType === 'UNLOAD');
    if (hasEvent) return true;
    if (!!routeSegment.loadStartAt || !!routeSegment.loadEndAt || !!routeSegment.unloadStartAt || !!routeSegment.unloadEndAt) {
      return true;
    }
    return false;
  }

  isSegmentActionSaved(routeSegment: TripRouteSegment, actionType: TripExecutionActionType): boolean {
    if (!routeSegment || !actionType) return false;
    const events: any[] = routeSegment.operationEvents || [];

    if (actionType === 'ARRIVE') {
      return !!routeSegment.vehicleArrivedAt || events.some(e => e.eventType === 'ARRIVE');
    }

    if (actionType === 'DEPARTURE') {
      return !!routeSegment.vehicleDepartedAt || events.some(e => e.eventType === 'DEPARTURE');
    }

    if (actionType === 'SKIP') {
      return events.some(e => e.eventType === 'SKIP');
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

  isSegmentActionVisible(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, rowIndex?: number): boolean {
    if (this.isSegmentTranshipped(routeSegment, rowIndex) || this.isTripTranshipped) return false;
    const hasArrived = !!routeSegment.vehicleArrivedAt || (routeSegment.operationEvents || []).some(e => e.eventType === 'ARRIVE');
    const isPreArrivalSkipped = !hasArrived && (routeSegment.operationEvents || []).some(e => e.eventType === 'SKIP' || e.eventType === 'RESCHEDULE');
    if (isPreArrivalSkipped) return false;

    if (!this.isSegmentActionEnabled(routeSegment, actionType, rowIndex)) {
      return false;
    }
    if (this.isSegmentActionSaved(routeSegment, actionType)) return false;

    if (this.isLastSegment(routeSegment, rowIndex)) {
      if (actionType === 'SKIP' || actionType === 'DEPARTURE') {
        return false;
      }
    }

    const hasPostArrivalSkipped = hasArrived && (routeSegment.operationEvents || []).some(e => e.eventType === 'SKIP');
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

  // Row-level CN Load / Unload visibility
  isCnRowActionVisible(cnItem: TripExecutionConsignment, actionType: 'LOAD' | 'UNLOAD'): boolean {
    const seg = this.selectedSegment();
    if (!seg) return false;
    if (this.isSegmentTranshipped(seg) || this.isTripTranshipped) return false;

    // Load action is only enabled/visible if vehicle has arrived at current segment
    const hasArrived = !!seg.vehicleArrivedAt || (seg.operationEvents || []).some(e => e.eventType === 'ARRIVE');
    if (!hasArrived) return false;

    const events: any[] = seg.operationEvents || [];
    const hasPostArrivalSkipped = hasArrived && events.some(e => e.eventType === 'SKIP');
    if (hasPostArrivalSkipped) return false;

    const cnNumber = this.getConsignmentNumber(cnItem);
    const isSaved = events.some(e => e.eventType === actionType && e.cnNumber === cnNumber);
    if (isSaved) return false;

    if (actionType === 'LOAD') {
      const isPickup = (seg.loadCns || []).some(c => this.getConsignmentNumber(c) === cnNumber);
      return isPickup;
    } else {
      const isDelivery = (seg.unloadCns || []).some(c => this.getConsignmentNumber(c) === cnNumber);
      return isDelivery;
    }
  }

  hasVisibleCnAction(actionType: 'LOAD' | 'UNLOAD'): boolean {
    return this.currentSegmentCnList.some(cnItem => this.isCnRowActionVisible(cnItem, actionType));
  }

  maxDate: Date = new Date();

  updateMaxDate(): void {
    this.maxDate = new Date();
  }

  openTripExecutionActionDialog(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, targetCnNumber?: string): void {
    if (this.isSegmentTranshipped(routeSegment) || this.isTripTranshipped) {
      this.utilityService.showWarn(
        this.t('errorMessages.tripTranshippedNoAction', 'This location has been transhipped. No further actions allowed.')
      );
      return;
    }
    this.maxDate = new Date();
    const tripId = this.selectedTrip?.id;

    if (!tripId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a trip first.')
      );
      return;
    }

    if (actionType === 'DEPARTURE') {
    }

    this.selectedSegment.set(routeSegment);
    this.currentAction.set(actionType);
    this.buildTripExecutionActionForm(routeSegment, actionType, targetCnNumber);

    if (targetCnNumber) {
      this.currentGhuCnNumber.set(targetCnNumber);
      const ghus = this.availableGhusByCn.get(targetCnNumber) || [];
      this.availableGhusForCurrentCn.set(ghus);
      if (ghus.length > 0) {
        this.selectedGhusByCn.set(targetCnNumber, new Set(ghus));
      }
      const selectedGhuSet = this.selectedGhusByCn.get(targetCnNumber) || new Set(ghus);
      this.selectedGhuSet.set(new Set(selectedGhuSet));

      const cnRec = this.getConsignmentByNumber(targetCnNumber);
      const totalPackages = cnRec ? this.getConsignmentTotalPackages(cnRec) : null;
      const loadedQty = this.getLoadedQtyForCn(targetCnNumber);
      const baseQty = ghus.length > 0 ? selectedGhuSet.size : (actionType === 'LOAD' ? (totalPackages || 0) : (loadedQty || 0));
      this.currentActionBaseQty.set(baseQty);
      this.excessGhuRows.set([]);

      const rowIndex = this.executionItems.controls.findIndex(ctrl => ctrl.get('cnNumber')?.value === targetCnNumber);
      if (rowIndex >= 0) {
        const itemForm = this.executionItems.at(rowIndex);
        if (actionType === 'LOAD') {
          itemForm.controls.loadQty.setValue(baseQty);
        } else if (actionType === 'UNLOAD') {
          itemForm.controls.unloadQty.setValue(baseQty);
        }
      }
    } else {
      this.currentGhuCnNumber.set('');
      this.availableGhusForCurrentCn.set([]);
      this.selectedGhuSet.set(new Set());
      this.currentActionBaseQty.set(0);
      this.excessGhuRows.set([]);
    }

    this.showTripExecutionActionDialog.set(true);
    this.cdr.markForCheck();
  }

  closeTripExecutionActionDialog(): void {
    this.showTripExecutionActionDialog.set(false);
    this.showPodUploadDialog.set(false);
    this.currentPodUploadCnNumber.set(null);
    this.currentGhuCnNumber.set('');
    this.availableGhusForCurrentCn.set([]);
    this.currentAction.set(null);
    this.loading.set(false);
    this.excessGhuRows.set([]);
    this.currentActionBaseQty.set(0);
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

  // Skip Dialog Logic
  get upcomingLocationsForSkip(): Array<{ label: string; value: string }> {
    const currentSeg = this.selectedSegment();
    if (!currentSeg) return [];
    const currentIndex = this.routeSegments.findIndex(s => this.getRouteSegmentId(s) === this.getRouteSegmentId(currentSeg));
    if (currentIndex < 0) return [];

    // Only include locations after current, excluding the last destination
    return this.routeSegments.slice(currentIndex + 1, -1).map((seg, idx) => {
      const locName = seg.location || this.getRouteSegmentName(seg);
      return {
        label: `${currentIndex + idx + 2}. ${locName}`,
        value: this.getRouteSegmentId(seg) || ''
      };
    });
  }

  openSkipDialog(routeSegment: TripRouteSegment): void {
    if (this.isSegmentTranshipped(routeSegment) || this.isTripTranshipped) return;
    this.selectedSegment.set(routeSegment);
    this.skipForm.reset({ actionType: 'SKIP', afterLocationId: null, reason: '' });
    this.skipForm.get('afterLocationId')?.clearValidators();
    this.skipForm.get('afterLocationId')?.updateValueAndValidity();
    this.showSkipDialog.set(true);
    this.cdr.markForCheck();
  }

  closeSkipDialog(): void {
    this.showSkipDialog.set(false);
    this.cdr.markForCheck();
  }

  onSkipActionTypeChange(actionType: string): void {
    if (actionType === 'RESCHEDULE') {
      this.skipForm.get('afterLocationId')?.setValidators([Validators.required]);
    } else {
      this.skipForm.get('afterLocationId')?.clearValidators();
      this.skipForm.get('afterLocationId')?.setValue(null);
    }
    this.skipForm.get('afterLocationId')?.updateValueAndValidity();
  }

  submitSkipAction(): void {
    if (this.skipForm.invalid) {
      this.skipForm.markAllAsTouched();
      return;
    }

    const val = this.skipForm.value;
    const currentSeg = this.selectedSegment();
    if (!currentSeg) return;

    const payload: any = {
      tripId: this.selectedTrip?.id,
      routeSegmentId: this.getRouteSegmentId(currentSeg),
      eventType: val.actionType,
      data: {
        reason: val.reason
      }
    };

    if (val.actionType === 'RESCHEDULE' && val.afterLocationId) {
      const currentIds = this.routeSegments.map(s => this.getRouteSegmentId(s) || '');
      const currentId = this.getRouteSegmentId(currentSeg) || '';

      const newSequence = currentIds.filter(id => id !== currentId);
      const insertIndex = newSequence.findIndex(id => id === (val.afterLocationId as unknown as string));

      if (insertIndex >= 0) {
        newSequence.splice(insertIndex + 1, 0, currentId);

        // Validate Load/Unload sequence
        const seqMap = new Map<string, number>();
        newSequence.forEach((id, index) => seqMap.set(id, index));

        const cnTrack = new Map<string, { loadIndex?: number, unloadIndex?: number }>();
        for (const seg of this.routeSegments) {
          const segId = this.getRouteSegmentId(seg);
          if (!segId || !seqMap.has(segId)) continue;

          const index = seqMap.get(segId)!;

          if (seg.loadCns) {
            for (const cn of seg.loadCns) {
              const cnNum = this.getConsignmentNumber(cn);
              if (!cnTrack.has(cnNum)) cnTrack.set(cnNum, {});
              cnTrack.get(cnNum)!.loadIndex = index;
            }
          }
          if (seg.unloadCns) {
            for (const cn of seg.unloadCns) {
              const cnNum = this.getConsignmentNumber(cn);
              if (!cnTrack.has(cnNum)) cnTrack.set(cnNum, {});
              cnTrack.get(cnNum)!.unloadIndex = index;
            }
          }
        }

        for (const [cnNum, indices] of cnTrack.entries()) {
          if (indices.loadIndex !== undefined && indices.unloadIndex !== undefined) {
            if (indices.unloadIndex < indices.loadIndex) {
              this.utilityService.showWarn(`Cannot reschedule: Consignment ${cnNum} would be unloaded before it is loaded.`);
              return; // Block submission
            }
          }
        }

        payload.data.sequence = newSequence;
      }
    }

    this.loading.set(true);
    this.executionService.saveTripExecution(payload).pipe(
      finalize(() => {
        this.loading.set(false);
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.closeSkipDialog();
        // We can use refreshTripDetails directly
        if (this.tripId) {
          this.fetchTripDetails(this.tripId);
        }
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.tripExecutionSaveFailed', 'Trip execution action failed'));
      }
    });
  }

  get tripExecutionActionDialogHeader(): string {
    const config = this.currentActionConfig;
    let base = config ? this.t(config.titleKey, config.titleFallback) : '';
    base = base.replace(/^Record\s+/i, '');
    return this.currentGhuCnNumber() ? `${base} - ${this.currentGhuCnNumber()}` : base;
  }

  get currentActionConfig(): TripExecutionActionConfig | null {
    const actionType = this.currentAction();
    return actionType ? this.tripExecutionActionConfigs[actionType] : null;
  }

  get executionItems(): FormArray<TripExecutionItemFormGroup> {
    return this.tripExecutionActionForm.controls.items;
  }

  private buildTripExecutionActionForm(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, targetCnNumber?: string): void {
    this.resetTripExecutionActionForm();
    const config = this.tripExecutionActionConfigs[actionType];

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
        this.getSegmentActionDate(routeSegment, actionType) || this.maxDate
      );
      this.tripExecutionActionForm.controls.eventDateTime.updateValueAndValidity();
      if (alreadySaved) {
        this.tripExecutionActionForm.controls.eventDateTime.disable();
        this.tripExecutionActionForm.controls.remarks.disable();
      }
      return;
    }

    let consignments = routeSegment[config.sourceKey] || [];
    if (targetCnNumber) {
      consignments = consignments.filter(c => this.getConsignmentNumber(c) === targetCnNumber);
    }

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

    const selectedGhus = this.selectedGhusByCn.get(cnNumber);
    const selectedCount = selectedGhus ? selectedGhus.size : ghus.length;

    const loadQtyVal = actionType === 'LOAD'
      ? (existingEvent?.qty != null ? existingEvent.qty : (ghus.length > 0 ? selectedCount : (totalPackages ?? null)))
      : null;

    const loadedQty = this.getLoadedQtyForCn(cnNumber);

    const unloadQtyVal = actionType === 'UNLOAD'
      ? (existingEvent?.qty != null ? existingEvent.qty : (ghus.length > 0 ? selectedCount : (loadedQty ?? null)))
      : null;

    const itemForm = this.fb.group({
      cnNumber: this.fb.nonNullable.control(cnNumber),
      totalPackages: this.fb.control<number | null>(totalPackages ?? null),
      loadDateTime: this.fb.control<Date | null>(
        actionType === 'LOAD' ? (this.toOptionalDate(existingEvent?.eventDateTime) || this.maxDate) : null
      ),
      loadQty: this.fb.control<number | null>(loadQtyVal),
      unloadDateTime: this.fb.control<Date | null>(
        actionType === 'UNLOAD' ? (this.toOptionalDate(existingEvent?.eventDateTime) || this.maxDate) : null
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
      itemForm.controls.loadDateTime.updateValueAndValidity();
      itemForm.controls.loadQty.updateValueAndValidity();
    }

    if (actionType === 'UNLOAD') {
      itemForm.controls.unloadQty.enable();
      itemForm.controls.unloadQty.setValidators([
        Validators.min(0.01)
      ]);
      itemForm.controls.unloadDateTime.updateValueAndValidity();
      itemForm.controls.unloadQty.updateValueAndValidity();
    }

    return itemForm;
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

    if (actionInput.actionType === 'LOAD' && this.hasLoadShortage()) {
      this.confirmationService.confirm({
        header: this.t('dialogs.confirmation', 'Confirmation'),
        message: this.t('dialogs.suffixGcWarning', 'Suffix GC will be created. Do you want to proceed or cancel?'),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.t('buttons.proceed', 'Proceed'),
        rejectLabel: this.t('buttons.cancel', 'Cancel'),
        acceptButtonStyleClass: 'p-button-primary p-button-sm',
        rejectButtonStyleClass: 'p-button-outlined p-button-secondary p-button-sm',
        accept: () => {
          this.executeTripExecutionSubmit(payload, actionInput);
        }
      });
      return;
    }

    this.executeTripExecutionSubmit(payload, actionInput);
  }

  private executeTripExecutionSubmit(payload: TripExecutionSubmitPayload, actionInput: TripExecutionActionDialogInput): void {
    this.loading.set(true);
    this.submitTripExecutionPayload(payload, actionInput).pipe(
      finalize(() => {
        this.loading.set(false);
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.captureTripExecutionActionState(payload);
        if (payload.data && Array.isArray(payload.data)) {
          const updatedScanned = new Set(this.scannedGhusSet());
          (payload.data as any[]).forEach(item => {
            if (Array.isArray(item.ghus)) {
              item.ghus.forEach((g: any) => {
                if (g.serialNo) updatedScanned.delete(g.serialNo);
              });
            }
          });
          this.scannedGhusSet.set(updatedScanned);
        }
        this.closeTripExecutionActionDialog();
        this.refreshTripDetails();
      },
      error: (err: { error?: { message?: string } }) => {
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.tripExecutionSaveFailed', 'Trip execution action failed')
        );
      }
    });
  }

  private hasLoadShortage(): boolean {
    if (this.currentAction() !== 'LOAD') return false;

    if (this.isBulkGhuAction()) {
      const scannedList = this.scannedGhuList().filter(g => !this.isCnSaved(g.cnNumber, 'LOAD'));
      const scannedCnNumbers = new Set(scannedList.map(g => g.cnNumber));
      const hasPendingForScannedCns = this.pendingGhuList().some(g => scannedCnNumbers.has(g.cnNumber));
      if (hasPendingForScannedCns) return true;

      let totalExpected = 0;
      scannedCnNumbers.forEach(cnNum => {
        const cnRec = this.getConsignmentByNumber(cnNum);
        const pkgs = cnRec ? this.getConsignmentTotalPackages(cnRec) : null;
        if (pkgs != null) {
          totalExpected += pkgs;
        }
      });
      const bulkQty = this.tripExecutionActionForm.controls.bulkQty.value;
      if (totalExpected > 0 && bulkQty != null && Number(bulkQty) < totalExpected) {
        return true;
      }
      return false;
    }

    // CN-wise
    const rowsToSubmit = this.getRowsToSubmit('LOAD');
    for (const itemForm of rowsToSubmit) {
      const cnNumber = itemForm.controls.cnNumber.value;
      const availableGhus = this.availableGhusByCn.get(cnNumber) || [];
      const selectedGhus = this.selectedGhusByCn.get(cnNumber);

      if (availableGhus.length > 0) {
        if (!selectedGhus || selectedGhus.size < availableGhus.length) {
          return true;
        }
      } else {
        const cnRec = this.getConsignmentByNumber(cnNumber);
        const totalPkgs = cnRec ? this.getConsignmentTotalPackages(cnRec) : null;
        const loadQty = itemForm.controls.loadQty.value != null ? Number(itemForm.controls.loadQty.value) : null;
        if (totalPkgs != null && loadQty != null && loadQty < totalPkgs) {
          return true;
        }
      }
    }

    return false;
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
    if (actionInput.actionType === 'SKIP') return (routeSegment.operationEvents || []).some(e => e.eventType === 'SKIP');
    if (actionInput.actionType === 'LOAD') return !!routeSegment.loadStartAt || !!routeSegment.loadEndAt;
    return !!routeSegment.unloadStartAt || !!routeSegment.unloadEndAt;
  }

  private getExistingEventForCn(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, cnNumber: string): any {
    const events: any[] = routeSegment.operationEvents || [];
    return events.find(e => e.eventType === actionType && (e.cnNumber === cnNumber || e.cnNumber === null)) || null;
  }

  getLoadedQtyForCn(cnNumber: string): number | null {
    const state = this.loadedCnState.get(cnNumber);
    return state ? state.loadedQty : null;
  }

  getConsignmentNumber(consignment: TripExecutionConsignment): string {
    return typeof consignment === 'string' ? consignment : consignment.cnNumber;
  }

  getConsignmentTotalPackages(consignment: TripExecutionConsignment): number | null {
    if (typeof consignment === 'object' && consignment !== null && typeof consignment.totalPackages === 'number') {
      return consignment.totalPackages;
    }
    return null;
  }

  getGhuName(ghuNumber: string, cnNumber?: string): string {
    const targetCn = cnNumber || this.currentGhuCnNumber();
    if (targetCn) {
      const cnRec = this.getConsignmentByNumber(targetCn);
      if (cnRec) {
        const objs = this.getGhuObjectsForConsignment(cnRec, this.selectedSegment());
        const found = objs.find(o => o.number === ghuNumber);
        if (found && (found.nameCode || found.name) && (found.nameCode !== '-' || found.name !== '-')) return found.nameCode || found.name;
        if ((cnRec as any)?.ghuNameCode) return (cnRec as any).ghuNameCode;
        if ((cnRec as any)?.ghuName) return (cnRec as any).ghuCode ? `${(cnRec as any).ghuName} (${(cnRec as any).ghuCode})` : (cnRec as any).ghuName;
      }
    }

    const matched = this.currentSegmentGhuList().find(g => g.ghuNumber === ghuNumber);
    if (matched && (matched.ghuNameCode || matched.ghuName) && (matched.ghuNameCode !== '-' || matched.ghuName !== '-')) return matched.ghuNameCode || matched.ghuName;

    const seg = this.selectedSegment();
    if (seg) {
      const allCns = [...(seg.loadCns || []), ...(seg.unloadCns || [])];
      for (const c of allCns) {
        const objs = this.getGhuObjectsForConsignment(c, seg);
        const found = objs.find(o => o.number === ghuNumber);
        if (found && (found.nameCode || found.name) && (found.nameCode !== '-' || found.name !== '-')) return found.nameCode || found.name;
        if ((c as any)?.ghuNameCode) return (c as any).ghuNameCode;
        if ((c as any)?.ghuName) return (c as any).ghuCode ? `${(c as any).ghuName} (${(c as any).ghuCode})` : (c as any).ghuName;
      }
    }

    return '';
  }

  getGhusForConsignment(consignment: TripExecutionConsignment, routeSegment?: TripRouteSegment | null): string[] {
    const objs = this.getGhuObjectsForConsignment(consignment, routeSegment);
    return objs.map(o => o.number).filter(n => n && n !== '-');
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

    const cnNumber = this.currentGhuCnNumber();
    if (cnNumber) {
      this.selectedGhusByCn.set(cnNumber, current);

      // Find form control index and update loadQty / unloadQty dynamically
      const rowIndex = this.executionItems.controls.findIndex(ctrl => ctrl.get('cnNumber')?.value === cnNumber);
      if (rowIndex >= 0) {
        const itemForm = this.executionItems.at(rowIndex);
        const action = this.currentAction();
        const newTotalQty = current.size + this.excessGhuRows().length;
        if (action === 'UNLOAD') {
          itemForm.controls.unloadQty.setValue(newTotalQty);
          itemForm.controls.unloadQty.markAsTouched();
          itemForm.controls.unloadQty.updateValueAndValidity();
        } else {
          itemForm.controls.loadQty.setValue(newTotalQty);
          itemForm.controls.loadQty.markAsTouched();
          itemForm.controls.loadQty.updateValueAndValidity();
        }
      }
      this.currentActionBaseQty.set(current.size);
    }
    this.cdr.markForCheck();
  }

  isAllGhusSelected = computed(() => {
    const available = this.availableGhusForCurrentCn();
    if (!available.length) return false;
    const selected = this.selectedGhuSet();
    return available.every((g) => selected.has(g));
  });

  toggleSelectAllGhus(checked: boolean): void {
    const available = this.availableGhusForCurrentCn();
    const newSet = checked ? new Set(available) : new Set<string>();
    this.selectedGhuSet.set(newSet);

    const cnNumber = this.currentGhuCnNumber();
    if (cnNumber) {
      this.selectedGhusByCn.set(cnNumber, newSet);

      const rowIndex = this.executionItems.controls.findIndex(ctrl => ctrl.get('cnNumber')?.value === cnNumber);
      if (rowIndex >= 0) {
        const itemForm = this.executionItems.at(rowIndex);
        const action = this.currentAction();
        const newTotalQty = newSet.size + this.excessGhuRows().length;
        if (action === 'UNLOAD') {
          itemForm.controls.unloadQty.setValue(newTotalQty);
          itemForm.controls.unloadQty.markAsTouched();
          itemForm.controls.unloadQty.updateValueAndValidity();
        } else {
          itemForm.controls.loadQty.setValue(newTotalQty);
          itemForm.controls.loadQty.markAsTouched();
          itemForm.controls.loadQty.updateValueAndValidity();
        }
      }
      this.currentActionBaseQty.set(newSet.size);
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
      const newTotalQty = selectedSet.size + this.excessGhuRows().length;
      if (action === 'UNLOAD') {
        itemForm.controls.unloadQty.setValue(newTotalQty);
        itemForm.controls.unloadQty.markAsTouched();
        itemForm.controls.unloadQty.updateValueAndValidity();
      } else {
        itemForm.controls.loadQty.setValue(newTotalQty);
        itemForm.controls.loadQty.markAsTouched();
        itemForm.controls.loadQty.updateValueAndValidity();
      }
    }
    this.currentActionBaseQty.set(selectedSet.size);

    this.closeGhuSelectionDialog();
  }

  isGhuNumberBlank(ghu?: string | null): boolean {
    if (ghu === null || ghu === undefined) return true;
    const trimmed = String(ghu).trim();
    return trimmed === '' || trimmed === '-' || trimmed.toLowerCase() === 'unknown' || trimmed.toLowerCase() === 'null';
  }

  openDepsDialog(ghu?: string | null, cnNumber?: string, type: 'Damage' | 'Pilferage' = 'Damage'): void {
    this.maxDate = new Date();
    const actualCn = cnNumber || this.currentGhuCnNumber();
    console.log('openDepsDialog called with:', { ghu, cnNumber: actualCn, type });
    const isBlank = this.isGhuNumberBlank(ghu);
    const cleanGhu = isBlank ? '' : String(ghu).trim();
    this.selectedGhuForDamage.set(cleanGhu);
    this.isGhuFieldDisabled.set(!isBlank);
    this.selectedCnForDamage.set(actualCn);
    this.depsType.set(type);
    this.depsRemark.set('');
    this.depsImages.set([]);


    this.damageDialogData = {
      damageRemark: '',
      damageType: '',
      damageSeverity: '',
      incidentDateTime: this.maxDate
    };
    this.showDamageDialog.set(true);
    this.fetchGhuDepsHistory(cleanGhu || null, cnNumber);
    this.cdr.markForCheck();
  }

  fetchGhuDepsHistory(ghu: string | null, cnNumber?: string): void {
    let cnId = '';
    const actualCnNumber = cnNumber || this.currentGhuCnNumber();
    if (actualCnNumber) {
      const cnRec = this.getConsignmentByNumber(actualCnNumber);
      cnId = cnRec?.cnId || (cnRec as any)?.id || '';
    }

    this.loadingGhuHistory.set(true);
    this.ghuHistoryList.set([]);
    this.cdr.markForCheck();

    const payload = ghu ? { ghuSerialNo: ghu } : {};

    this.hubManagementService.getGhuDepsHistory(cnId, payload).pipe(
      finalize(() => {
        this.loadingGhuHistory.set(false);
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || res || [];
        const rawList = Array.isArray(data) ? data : (data && typeof data === 'object' ? [data] : []);
        const flattenedList: any[] = [];
        rawList.forEach(item => {
          if (!item) return;
          const incidents = Array.isArray(item.incidents) ? item.incidents : [];
          incidents.forEach((inc: any) => {
            if (!inc) return;
            flattenedList.push({
              caseId: item.id,
              depsCaseNumber: item.depsCaseNumber,
              createdAt: item.createdAt || inc.createdAt || inc.incidentDateTime,
              totalClaimAmount: item.totalClaimAmount,
              incidentId: inc.id,
              depsIncidentNumber: inc.depsIncidentNumber,
              incidentLocation: inc.incidentLocation,
              incidentEvent: inc.incidentEvent,
              incidentDateTime: inc.incidentDateTime,
              incidentReportingDateTime: inc.incidentReportingDateTime,
              damageType: inc.damageType,
              damageSeverity: inc.damageSeverity,
              damageRemark: inc.damageRemark,
              depsType: inc.depsType,
              images: Array.isArray(inc.photosVideos)
                ? inc.photosVideos.map((img: any) => img.signedUrl || img.url)
                : (Array.isArray(inc.images) ? inc.images : [])
            });
          });
        });
        this.ghuHistoryList.set(flattenedList);
      },
      error: (err: any) => {
        console.error('Fetch GHU history error:', err);
      }
    });
  }

  onDepsTypeChange(newType: 'Damage' | 'Pilferage'): void {
    this.depsType.set(newType);
    this.damageDialogData.damageType = '';
    this.damageDialogData.damageSeverity = '';
    this.cdr.markForCheck();
  }

  closeDepsDialog(): void {
    this.showDepsDialog.set(false);
    this.showDamageDialog.set(false);
    this.selectedGhuForDamage.set('');
    this.selectedCnForDamage.set('');
    this.depsRemark.set('');
    this.depsImages.set([]);
    this.isGhuFieldDisabled.set(true);
    this.cdr.markForCheck();
  }

  onDepsImagesChange(files: UploadedFile[]): void {
    const current = this.depsImages();
    if (current.length === files.length && current.every((f, idx) => f.id === files[idx].id)) {
      return;
    }
    this.depsImages.set([...files]);
    this.cdr.markForCheck();
  }

  onDepsFileSelect(event: any): void {
    const files = Array.from(event.target.files) as File[];
    const uploaded: UploadedFile[] = files.map(file => ({
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
      objectURL: URL.createObjectURL(file),
      originalFile: file
    }));
    this.depsImages.set([...this.depsImages(), ...uploaded]);
    this.cdr.markForCheck();
  }

  removeDepsImage(index: number): void {
    const current = [...this.depsImages()];
    const removed = current.splice(index, 1)[0];
    if (removed && removed.objectURL && removed.objectURL.startsWith('blob:')) {
      URL.revokeObjectURL(removed.objectURL);
    }
    this.depsImages.set(current);
    this.cdr.markForCheck();
  }

  confirmDepsSubmit(): void {
    const cnNumber = this.selectedCnForDamage();
    const ghu = this.selectedGhuForDamage()?.trim();
    const type = this.depsType();

    if (this.isGhuNumberBlank(ghu)) {
      this.utilityService.showWarn(
        this.t('errorMessages.ghuNumberRequired', 'GHU Number is required to save DEPS case.')
      );
      return;
    }

    if (!cnNumber) return;

    if (!this.damageDialogData.damageRemark || !this.damageDialogData.damageType || !this.damageDialogData.damageSeverity || !this.damageDialogData.incidentDateTime) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    if (this.depsImages().length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.depsImageRequired', 'Please upload at least one document.')
      );
      return;
    }

    const cnRec = this.getConsignmentByNumber(cnNumber);
    const cnId = cnRec?.cnId || (cnRec as any)?.id || '';

    const payloadData = {
      cnId,
      damagePurpose: 'loading',
      docNumber: cnNumber,
      packageNumber: ghu,
      damageRemark: this.damageDialogData.damageRemark,
      damageType: this.damageDialogData.damageType,
      damageSeverity: this.damageDialogData.damageSeverity,
      incidentDateTime: this.damageDialogData.incidentDateTime ? this.toIsoDateTime(this.damageDialogData.incidentDateTime) : null,
      depsType: type
    };

    this.isMarkingDamage.set(true);

    const formData = new FormData();
    formData.append('data', JSON.stringify(payloadData));

    // Append images
    this.depsImages().forEach((file) => {
      if (file.originalFile instanceof File) {
        formData.append('files', file.originalFile, file.name);
      }
    });

    const apiCall = this.hubManagementService.markGhuDeps(formData);

    apiCall.pipe(
      finalize(() => {
        this.isMarkingDamage.set(false);
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message || this.t('info.depsMarkedSuccessfully', 'Case marked successfully.')
        );
        this.closeDepsDialog();
        if (this.tripId) {
          this.fetchTripDetails(this.tripId);
        }
      },
      error: (err: any) => {
        console.error('Mark DEPS error:', err);
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.depsMarkFailed', 'Failed to mark case.')
        );
      }
    });
  }

  getConsignmentByNumber(cnNumber: string): TripExecutionConsignmentRecord | null {
    const list = this.currentSegmentCnList;
    for (const item of list) {
      if (typeof item === 'string') continue;
      if (this.getConsignmentNumber(item) === cnNumber) return item;
    }

    const segments = this.routeSegments || this.selectedTrip?.routeSegment || [];
    for (const seg of segments) {
      const allCns = [
        ...((seg as any).loadCnsDetails || []),
        ...((seg as any).unloadCnsDetails || []),
        ...((seg as any).loadCns || []),
        ...((seg as any).unloadCns || [])
      ];
      for (const item of allCns) {
        if (typeof item === 'string') continue;
        if (this.getConsignmentNumber(item) === cnNumber) return item;
      }
    }

    if (this.selectedTrip) {
      const tripCns = (this.selectedTrip as any).consignments || (this.selectedTrip as any).tripConsignments || (this.selectedTrip as any).cns || [];
      for (const item of tripCns) {
        if (typeof item === 'string') continue;
        if (this.getConsignmentNumber(item) === cnNumber) return item;
      }
    }

    return null;
  }

  getCnDepsCount(cnItem: TripExecutionConsignment | string | null | undefined): number {
    if (!cnItem) return 0;

    if (typeof cnItem === 'object' && cnItem !== null) {
      const rec = cnItem as any;
      if (typeof rec.depsCount === 'number') {
        return rec.depsCount;
      }
    }

    const cnNum = typeof cnItem === 'string' ? cnItem : this.getConsignmentNumber(cnItem);
    if (!cnNum) return 0;

    const cnRec = this.getConsignmentByNumber(cnNum);
    if (cnRec && typeof (cnRec as any).depsCount === 'number') {
      return (cnRec as any).depsCount;
    }

    const jobs = (this.selectedTrip as any)?.bookingJobs || [];
    for (const job of jobs) {
      if (job?.gcNumber === cnNum || job?.cnNumber === cnNum) {
        if (typeof job.depsCount === 'number') return job.depsCount;
        if (typeof job.gc?.depsCount === 'number') return job.gc.depsCount;
        if (typeof job.goodsConsignment?.depsCount === 'number') return job.goodsConsignment.depsCount;
      }
    }

    return 0;
  }

  getGhuSerialDepsCount(serialNo: string | null | undefined, cnNumber?: string | null, explicitCount?: number | null): number {
    if (typeof explicitCount === 'number') {
      return explicitCount;
    }
    if (!serialNo || serialNo === '-') return 0;
    const cleanSerial = String(serialNo).trim().toLowerCase();
    const cleanCn = cnNumber ? String(cnNumber).trim().toLowerCase() : null;

    const checkCn = (cn: any): number | null => {
      if (!cn || typeof cn !== 'object') return null;
      if (cleanCn && this.getConsignmentNumber(cn).trim().toLowerCase() !== cleanCn) {
        return null;
      }

      const ghuList: any[] = Array.isArray(cn.ghuDetails) ? cn.ghuDetails : (Array.isArray(cn.ghus) ? cn.ghus : []);
      for (const ghu of ghuList) {
        if (!ghu || typeof ghu !== 'object') continue;

        // Check labelSerialDetails first (matches serialNo)
        if (Array.isArray(ghu.labelSerialDetails) && ghu.labelSerialDetails.length > 0) {
          const detail = ghu.labelSerialDetails.find(
            (d: any) => d && String(d.serialNo || '').trim().toLowerCase() === cleanSerial
          );
          if (detail && typeof detail.depsCount === 'number') {
            return detail.depsCount;
          }
        }

        // Fallback: check if serial is in labelSerials or serials, use ghu.depsCount
        const serials = [...(ghu.labelSerials || []), ...(ghu.serials || [])].map((s: any) => String(s || '').trim().toLowerCase());
        if (serials.includes(cleanSerial) && typeof ghu.depsCount === 'number') {
          return ghu.depsCount;
        }
      }
      return null;
    };

    // 1. Check in current segment
    const curSeg = this.selectedSegment();
    if (curSeg) {
      const segCns = [
        ...((curSeg as any).loadCns || []),
        ...((curSeg as any).unloadCns || []),
        ...((curSeg as any).loadCnsDetails || []),
        ...((curSeg as any).unloadCnsDetails || [])
      ];
      for (const cn of segCns) {
        const res = checkCn(cn);
        if (res !== null) return res;
      }
    }

    // 2. Check across all segments
    const allSegs: any[] = this.routeSegments || (this.selectedTrip as any)?.routeSegment || [];
    for (const seg of allSegs) {
      const segCns = [
        ...(seg.loadCns || []),
        ...(seg.unloadCns || []),
        ...(seg.loadCnsDetails || []),
        ...(seg.unloadCnsDetails || [])
      ];
      for (const cn of segCns) {
        const res = checkCn(cn);
        if (res !== null) return res;
      }
    }

    // 3. Check in trip level consignments
    const tripCns = (this.selectedTrip as any)?.consignments || (this.selectedTrip as any)?.tripConsignments || (this.selectedTrip as any)?.cns || [];
    for (const cn of tripCns) {
      const res = checkCn(cn);
      if (res !== null) return res;
    }

    return 0;
  }

  openGhuHistory(ghu: string | null, cnNumber?: string): void {
    const actualCnNumber = cnNumber || this.currentGhuCnNumber();
    this.selectedGhuForDamage.set(ghu || actualCnNumber || 'Unknown');
    this.showGhuHistoryDialog.set(true);
    this.fetchGhuDepsHistory(ghu, cnNumber);
  }

  openDamageDialogForGhu(ghu: string): void {
    this.openDepsDialog(ghu, this.currentGhuCnNumber(), 'Damage');
  }

  closeDamageDialog(): void {
    this.closeDepsDialog();
  }

  confirmDamage(): void {
    this.confirmDepsSubmit();
  }

  private getSegmentActionDate(routeSegment: TripRouteSegment, actionType: TripExecutionActionType): Date | null {
    const events: any[] = routeSegment.operationEvents || [];
    const event = events.find(e => e.eventType === actionType && e.cnNumber === null);
    if (event?.eventDateTime) return this.toOptionalDate(event.eventDateTime);
    if (actionType === 'ARRIVE') return this.toOptionalDate(routeSegment.vehicleArrivedAt);
    if (actionType === 'DEPARTURE') return this.toOptionalDate(routeSegment.vehicleDepartedAt);
    if (actionType === 'LOAD') return this.toOptionalDate(routeSegment.loadStartAt);
    return this.toOptionalDate(routeSegment.unloadStartAt);
  }

  private getUnloadQuantityValidators(cnNumber: string) {
    return [];
  }

  private validateTripExecutionAction(actionInput: TripExecutionActionDialogInput): boolean {
    if (!this.validateDateTimeOrder(actionInput)) {
      return false;
    }

    if (actionInput.actionType === 'ARRIVE' || actionInput.actionType === 'DEPARTURE' || actionInput.actionType === 'SKIP') {
      return true;
    }

    if (this.excessGhuRows().length > 0) {
      const emptyExcess = this.excessGhuRows().find(r => !r.ghuSl?.trim() || (!r.ghuName?.trim() && !r.ghuId));
      if (emptyExcess) {
        this.utilityService.showWarn(
          this.t('errorMessages.fillExcessGhuDetails', 'Please fill GHU # and GHU Name for all extra GHU rows.')
        );
        return false;
      }

      const duplicateExcess = this.excessGhuRows().find(r => this.isDuplicateGhuSl(r));
      if (duplicateExcess) {
        const rawMsg = this.t('errorMessages.duplicateGhuSl', `Duplicate GHU # '${duplicateExcess.ghuSl}' is not allowed for CN '${duplicateExcess.cnNumber}'.`);
        const formattedMsg = rawMsg
          .replace('{ghuSl}', duplicateExcess.ghuSl)
          .replace('{cnNumber}', duplicateExcess.cnNumber);
        this.utilityService.showWarn(formattedMsg);
        return false;
      }
    }

    if (this.isBulkGhuAction()) {
      const scannedList = this.bulkScannedGhusForAction();
      if (scannedList.length === 0) {
        this.utilityService.showWarn(this.t('errorMessages.noGhusScanned', 'Please scan at least one GHU first.'));
        return false;
      }

      const cnGroups = new Map<string, { hasRealGhu: boolean }>();
      scannedList.forEach(g => {
        if (!cnGroups.has(g.cnNumber)) cnGroups.set(g.cnNumber, { hasRealGhu: false });
        if (g.ghuNumber && g.ghuNumber !== '-') {
          cnGroups.get(g.cnNumber)!.hasRealGhu = true;
        }
      });
      this.excessGhuRows().forEach(e => {
        if (e.cnNumber && cnGroups.has(e.cnNumber)) {
          if (e.ghuSl && e.ghuSl.trim() !== '') {
            cnGroups.get(e.cnNumber)!.hasRealGhu = true;
          }
        }
      });

      let missingGhuCn: string | null = null;
      cnGroups.forEach((data, cn) => {
        if (!data.hasRealGhu) {
          missingGhuCn = cn;
        }
      });

      if (missingGhuCn) {
        const isLoad = actionInput.actionType === 'LOAD';
        const msgKey = isLoad ? 'errorMessages.atLeastOneGhuRequiredToLoad' : 'errorMessages.atLeastOneGhuRequiredToUnload';
        const fallbackMsg = isLoad ? 'Please select at least one GHU to load.' : 'Please select at least one GHU to unload.';
        this.utilityService.showWarn(this.t(msgKey, fallbackMsg));
        return false;
      }

      const bulkQty = this.tripExecutionActionForm.controls.bulkQty.value;
      const minBulkQty = this.getMinAllowedQtyForBulk();
      if (bulkQty != null && Number(bulkQty) < minBulkQty) {
        this.tripExecutionActionForm.controls.bulkQty.setErrors({
          ...(this.tripExecutionActionForm.controls.bulkQty.errors || {}),
          minSelectedGhus: true
        });
        this.tripExecutionActionForm.controls.bulkQty.markAsTouched();
        const warnMsg = this.t(
          'errorMessages.qtyCannotBeLessThanSelectedGhus',
          'Selected quantity cannot be less than selected GHUs ({count}). For shortage, please unselect GHUs.'
        ).replace('{count}', String(minBulkQty));
        this.utilityService.showWarn(warnMsg);
        return false;
      }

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

    const invalidMinQtyRow = rowsToSubmit.find((itemForm) => {
      const values = this.getActionRowValues(itemForm, cnActionType);
      const cnNumber = itemForm.controls.cnNumber.value;
      const ghus = this.availableGhusByCn.get(cnNumber) || [];
      if (ghus.length > 0) {
        const selectedGhus = this.selectedGhusByCn.get(cnNumber);
        const minQty = selectedGhus ? selectedGhus.size : ghus.length;
        return values.qtyValue != null && Number(values.qtyValue) < minQty;
      }
      return false;
    });

    if (invalidMinQtyRow) {
      const values = this.getActionRowValues(invalidMinQtyRow, cnActionType);
      const cnNumber = invalidMinQtyRow.controls.cnNumber.value;
      const selectedGhus = this.selectedGhusByCn.get(cnNumber);
      const minQty = selectedGhus ? selectedGhus.size : 0;
      values.qtyControl.setErrors({ ...(values.qtyControl.errors || {}), minSelectedGhus: true });
      values.qtyControl.markAsTouched();
      const warnMsg = this.t(
        'errorMessages.qtyCannotBeLessThanSelectedGhus',
        'Selected quantity cannot be less than selected GHUs ({count}). For shortage, please unselect GHUs.'
      ).replace('{count}', String(minQty));
      this.utilityService.showWarn(warnMsg);
      return false;
    }

    const missingGhuRow = rowsToSubmit.find((itemForm) => {
      const cnNumber = itemForm.controls.cnNumber.value;
      const selectedGhus = this.selectedGhusByCn.get(cnNumber);
      const excessRows = this.excessGhuRows().filter(e => e.cnNumber === cnNumber);
      const totalGhus = (selectedGhus ? selectedGhus.size : 0) + excessRows.length;
      const values = this.getActionRowValues(itemForm, cnActionType);
      return totalGhus === 0 || values.qtyValue == null || Number(values.qtyValue) <= 0;
    });

    if (missingGhuRow) {
      const msgKey = cnActionType === 'LOAD' ? 'errorMessages.atLeastOneGhuRequiredToLoad' : 'errorMessages.atLeastOneGhuRequiredToUnload';
      const fallbackMsg = cnActionType === 'LOAD' ? 'Please select at least one GHU to load.' : 'Please select at least one GHU to unload.';
      this.utilityService.showWarn(this.t(msgKey, fallbackMsg));
      return false;
    }

    if (cnActionType === 'LOAD') {
      return true;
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
      const events: any[] = segment.operationEvents || [];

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

    const routeSegment = this.selectedSegment();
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
    this.tripExecutionActionForm.controls.bulkQty.reset(null);
    this.tripExecutionActionForm.controls.bulkPodOk?.reset(false);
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
    const routeSegment = this.selectedSegment();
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
      if (this.isBulkGhuAction()) {
        const payload: TripExecutionLoadData[] = [];
        let remainingQty = formValue.bulkQty != null ? Number(formValue.bulkQty) : this.bulkScannedGhusForAction().length;
        const cnsCount = this.selectedGhusByCn.size;
        let index = 0;

        this.selectedGhusByCn.forEach((ghuSet, cnNumber) => {
          index++;
          const ghus: Array<{
            cnId: string;
            ghuId?: string;
            serialNo?: string;
            ghuName?: string;
          }> = [];
          const ghuList = this.currentSegmentGhuList();
          ghuSet.forEach(ghuNumber => {
            const matched = ghuList.find(g => g.ghuNumber === ghuNumber && g.cnNumber === cnNumber);
            if (matched && matched.ghuNumber !== '-') {
              ghus.push({
                cnId: matched.cnId,
                ghuId: matched.ghuId,
                serialNo: matched.ghuNumber,
                ghuName: matched.ghuName
              });
            }
          });

          const excessRows = this.excessGhuRows().filter(e => e.cnNumber === cnNumber);
          excessRows.forEach(ex => {
            ghus.push({
              cnId: ex.cnId,
              ghuId: ex.ghuId || '',
              serialNo: ex.ghuSl,
              ghuName: ex.ghuName
            });
          });

          let qtyForThisCn = ghuSet.size + excessRows.length;
          if (index === cnsCount) {
            qtyForThisCn = Math.max(0, remainingQty);
          } else {
            qtyForThisCn = Math.min(qtyForThisCn, Math.max(0, remainingQty));
            remainingQty -= qtyForThisCn;
          }

          payload.push({
            cnNumber,
            loadDateTime: this.toIsoDateTime(formValue.eventDateTime),
            loadQty: qtyForThisCn,
            remarks: formValue.remarks?.trim() || '',
            ghus
          });
        });
        return payload;
      }

      return this.getRowsToSubmit('LOAD').map((itemForm) => {
        const cnNumber = itemForm.controls.cnNumber.value;
        const selectedGhuSet = this.selectedGhusByCn.get(cnNumber);
        const ghus: Array<{
          cnId: string;
          ghuId?: string;
          serialNo?: string;
          ghuName?: string;
        }> = [];
        if (selectedGhuSet) {
          const ghuList = this.currentSegmentGhuList();
          const cnRec = this.getConsignmentByNumber(cnNumber);
          const defaultCnId = cnRec?.cnId || (cnRec as any)?.id || '';
          const ghuObjs = cnRec ? this.getGhuObjectsForConsignment(cnRec, this.selectedSegment()) : [];

          selectedGhuSet.forEach(ghuNumber => {
            const matched = ghuList.find(g => g.ghuNumber === ghuNumber && g.cnNumber === cnNumber);
            const foundObj = ghuObjs.find(o => o.number === ghuNumber);
            const ghuId = matched?.ghuId || foundObj?.id || '';
            const ghuName = matched?.ghuName || foundObj?.name || (cnRec as any)?.ghuName || '';

            ghus.push({
              cnId: matched?.cnId || defaultCnId,
              ghuId,
              serialNo: ghuNumber,
              ghuName
            });
          });
        }

        const excessRows = this.excessGhuRows().filter(e => e.cnNumber === cnNumber);
        excessRows.forEach(ex => {
          ghus.push({
            cnId: ex.cnId,
            ghuId: ex.ghuId || '',
            serialNo: ex.ghuSl,
            ghuName: ex.ghuName
          });
        });

        return {
          cnNumber,
          loadDateTime: this.toIsoDateTime(itemForm.controls.loadDateTime.value),
          loadQty: Number(itemForm.controls.loadQty.value),
          remarks: itemForm.controls.remarks.value?.trim() || '',
          ghus
        };
      });
    }

    if (this.isBulkGhuAction()) {
      const payload: TripExecutionUnloadData[] = [];
      let remainingQty = formValue.bulkQty != null ? Number(formValue.bulkQty) : this.bulkScannedGhusForAction().length;
      const cnsCount = this.selectedGhusByCn.size;
      let index = 0;

      this.selectedGhusByCn.forEach((ghuSet, cnNumber) => {
        index++;
        const ghus: Array<{
          cnId: string;
          ghuId?: string;
          serialNo?: string;
          ghuName?: string;
        }> = [];
        const ghuList = this.currentSegmentGhuList();
        ghuSet.forEach(ghuNumber => {
          const matched = ghuList.find(g => g.ghuNumber === ghuNumber && g.cnNumber === cnNumber);
          if (matched && matched.ghuNumber !== '-') {
            ghus.push({
              cnId: matched.cnId,
              ghuId: matched.ghuId,
              serialNo: matched.ghuNumber,
              ghuName: matched.ghuName
            });
          }
        });

        const excessRows = this.excessGhuRows().filter(e => e.cnNumber === cnNumber);
        excessRows.forEach(ex => {
          ghus.push({
            cnId: ex.cnId,
            ghuId: ex.ghuId || '',
            serialNo: ex.ghuSl,
            ghuName: ex.ghuName
          });
        });

        let qtyForThisCn = ghuSet.size + excessRows.length;
        if (index === cnsCount) {
          qtyForThisCn = Math.max(0, remainingQty);
        } else {
          qtyForThisCn = Math.min(qtyForThisCn, Math.max(0, remainingQty));
          remainingQty -= qtyForThisCn;
        }

        payload.push({
          cnNumber,
          unloadDateTime: this.toIsoDateTime(formValue.eventDateTime),
          unloadQty: qtyForThisCn,
          remarks: formValue.remarks?.trim() || '',
          ghus
        });
      });
      return payload;
    }

    return this.getRowsToSubmit('UNLOAD').map((itemForm) => {
      const cnNumber = itemForm.controls.cnNumber.value;
      const selectedGhuSet = this.selectedGhusByCn.get(cnNumber);
      const ghus: Array<{
        cnId: string;
        ghuId?: string;
        serialNo?: string;
        ghuName?: string;
      }> = [];
      if (selectedGhuSet) {
        const ghuList = this.currentSegmentGhuList();
        const cnRec = this.getConsignmentByNumber(cnNumber);
        const defaultCnId = cnRec?.cnId || (cnRec as any)?.id || '';
        const ghuObjs = cnRec ? this.getGhuObjectsForConsignment(cnRec, this.selectedSegment()) : [];

        selectedGhuSet.forEach(ghuNumber => {
          const matched = ghuList.find(g => g.ghuNumber === ghuNumber && g.cnNumber === cnNumber);
          const foundObj = ghuObjs.find(o => o.number === ghuNumber);
          const ghuId = matched?.ghuId || foundObj?.id || '';
          const ghuName = matched?.ghuName || foundObj?.name || (cnRec as any)?.ghuName || '';

          ghus.push({
            cnId: matched?.cnId || defaultCnId,
            ghuId,
            serialNo: ghuNumber,
            ghuName
          });
        });
      }

      const excessRows = this.excessGhuRows().filter(e => e.cnNumber === cnNumber);
      excessRows.forEach(ex => {
        ghus.push({
          cnId: ex.cnId,
          ghuId: ex.ghuId || '',
          serialNo: ex.ghuSl,
          ghuName: ex.ghuName
        });
      });

      const unloadItem: TripExecutionUnloadData = {
        cnNumber,
        unloadDateTime: this.toIsoDateTime(itemForm.controls.unloadDateTime.value),
        unloadQty: Number(itemForm.controls.unloadQty.value),
        remarks: itemForm.controls.remarks.value?.trim() || '',
        ghus
      };
      return unloadItem;
    });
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

  onPodFilePreview(_file: UploadedFile): void { }
  onPodFileDownload(_file: UploadedFile): void { }
  onPodFileDelete(_fileId: string): void { }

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

  getBulkPodStatusLabel(): string {
    const podOk = this.tripExecutionActionForm.controls.bulkPodOk?.value;
    return podOk ? this.t('label.podOk', 'OK') : this.t('label.podNotOk', 'Not OK');
  }

  openPodUploadDialogForBulk(): void {
    this.currentPodUploadCnNumber.set('BULK_GHU');
    this.showPodUploadDialog.set(true);
    this.cdr.markForCheck();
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
      signedUrl: file.signedUrl || file.attachmentUrl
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
    _actionInput: TripExecutionActionDialogInput
  ): FormData {
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    return formData;
  }

  private toIsoDateTime(value: Date | string | null): string {
    return value ? new Date(value).toISOString() : '';
  }

  private toOptionalDate(value: any): Date | null {
    if (!value) return null;
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  getRouteSegmentId(routeSegment: TripRouteSegment): string {
    return routeSegment.id || routeSegment.routeSegmentId || '';
  }

  getRouteSegmentName(routeSegment: TripRouteSegment): string {
    if (routeSegment.sequence && routeSegment.location) return `${routeSegment.sequence}. ${routeSegment.location}`;
    return routeSegment.location || routeSegment.segmentName || routeSegment.segmentCode || this.getRouteSegmentId(routeSegment) || '-';
  }

  refreshTripDetails(): void {
    if (this.tripId) {
      this.fetchTripDetails(this.tripId);
    }
  }

  goBack(): void {
    this.router.navigate(['/operations/execution/trip-execution']);
  }

  ngOnDestroy(): void {
    if (this.scannerSubscription) {
      this.scannerSubscription.unsubscribe();
    }
    if (this.bufferSubscription) {
      this.bufferSubscription.unsubscribe();
    }
    if (this.deviceAttachedSubscription) {
      this.deviceAttachedSubscription.unsubscribe();
    }
    this.scannerService.stop();
  }

  async toggleScanner(): Promise<void> {
    if (this.isScanningActive()) {
      this.scannerService.stop();
      this.isScanningActive.set(false);
      this.scannerStatus.set('Stopped');
      this.cdr.markForCheck();

      if (this.isScannerAttached()) {
        this.confirmationService.confirm({
          message: this.t('dialogs.confirmDisconnectScanner', 'Do you also want to disconnect the scanner device?'),
          header: this.t('dialogs.disconnectScanner', 'Disconnect Scanner'),
          icon: 'pi pi-exclamation-triangle',
          accept: async () => {
            await this.scannerService.disconnectScanner();
            this.cdr.markForCheck();
          }
        });
      }
    } else {
      if (!this.isScannerAttached()) {
        const granted = await this.scannerService.requestScannerPermission();
        if (!granted) {
          this.utilityService.showWarn(this.t('errorMessages.scannerNotConnected', 'Scanner is not connected. Please connect a scanner first.'));
          return;
        }
      }
      this.scannerService.start();
      this.isScanningActive.set(true);
      this.scannerStatus.set('Ready');
      this.cdr.markForCheck();
    }
  }

  private handleScan(serial: string): void {
    if (this.tripTranshipment?.visible) return;
    if (!serial) return;
    this.scanQueue.push(serial.trim());
    if (!this.isProcessingScan) {
      this.processNextScan();
    }
  }

  private async processNextScan(): Promise<void> {
    if (this.scanQueue.length === 0) {
      this.isProcessingScan = false;
      this.scannerStatus.set('Ready');
      this.cdr.markForCheck();
      return;
    }

    this.isProcessingScan = true;
    this.scannerStatus.set('Processing');
    this.cdr.markForCheck();

    const input = this.scanQueue.shift();
    if (input) {
      const mode = this.ghuViewMode();
      const exists = this.currentSegmentGhuList().find(g => g.ghuNumber === input || g.ghuName === input);

      if (exists) {
        if (this.isCnSaved(exists.cnNumber, mode)) {
          this.utilityService.showWarn(this.t('errorMessages.ghuAlreadySaved', `GHU ${input} is already saved for this action.`));
        } else if (this.scannedGhusSet().has(exists.ghuNumber)) {
          this.utilityService.showWarn(this.t('errorMessages.ghuAlreadyScanned', `GHU ${input} is already in the Scanned list.`));
        } else {
          const scanned = new Set(this.scannedGhusSet());
          scanned.add(exists.ghuNumber);
          this.scannedGhusSet.set(scanned);
          this.lastScannedGhu.set(exists.ghuNumber);
          this.activeGhuTab.set('SCANNED');

          const pending = new Set(this.selectedPendingGhus());
          if (pending.has(exists.ghuNumber)) {
            pending.delete(exists.ghuNumber);
            this.selectedPendingGhus.set(pending);
          }
        }
      } else {
        this.utilityService.showWarn(this.t('errorMessages.ghuNotFound', `GHU ${input} not found in this segment.`));
      }
    }

    await new Promise(resolve => setTimeout(resolve, 50));
    this.processNextScan();
  }

  openVehicleBalance(): void {
    this.calculateVehicleBalance();
    this.showVehicleBalanceDialog.set(true);
  }

  calculateVehicleBalance(): void {
    if (!this.selectedTrip || !Array.isArray(this.selectedTrip.routeSegment)) {
      this.vehicleBalanceItems.set([]);
      return;
    }

    const loadedGhus = new Map<string, any>();

    const segments = [...this.selectedTrip.routeSegment].sort((a: any, b: any) => a.sequence - b.sequence);

    for (const segment of segments) {
      const events = segment.operationEvents || segment.events || [];
      const sortedEvents = [...events].sort((a: any, b: any) => new Date(a.eventDateTime).getTime() - new Date(b.eventDateTime).getTime());

      for (const event of sortedEvents) {
        if (event.eventType === 'LOAD' && event.cnNumber) {
          let cnDetails: any = (segment.loadCnsDetails || []).find((cn: any) => this.getConsignmentNumber(cn) === event.cnNumber);
          if (!cnDetails) {
            cnDetails = (segment.loadCns || []).find((cn: any) => this.getConsignmentNumber(cn) === event.cnNumber);
          }
          if (!cnDetails) {
            cnDetails = this.getConsignmentByNumber(event.cnNumber);
          }

          const ghuObjs = cnDetails ? this.getGhuObjectsForConsignment(cnDetails, segment) : [];
          if (ghuObjs.length > 0) {
            const eventGhuSerials: string[] = (event.ghus || event.serialDetails || [])
              .map((g: any) => typeof g === 'string' ? g : (g?.serialNo || g?.serialNumber || g?.ghuNumber || g?.number))
              .filter(Boolean);

            for (const g of ghuObjs) {
              if (g.number && g.number !== '-') {
                if (eventGhuSerials.length === 0 || eventGhuSerials.includes(g.number)) {
                  const key = `${event.cnNumber}_${g.number}`;
                  loadedGhus.set(key, {
                    cnNumber: event.cnNumber,
                    ghuSl: g.number,
                    ghuNumber: g.number,
                    ghuName: g.nameCode || g.name
                  });
                }
              } else {
                const key = `${event.cnNumber}_${g.id || g.nameCode || 'ghu'}_${loadedGhus.size}`;
                loadedGhus.set(key, {
                  cnNumber: event.cnNumber,
                  ghuSl: '-',
                  ghuNumber: '-',
                  ghuName: g.nameCode || g.name
                });
              }
            }
          }
        } else if (event.eventType === 'UNLOAD' && event.cnNumber) {
          const eventGhuSerials: string[] = (event.ghus || event.serialDetails || [])
            .map((g: any) => typeof g === 'string' ? g : (g?.serialNo || g?.serialNumber || g?.ghuNumber || g?.number))
            .filter(Boolean);

          if (eventGhuSerials.length > 0) {
            for (const s of eventGhuSerials) {
              loadedGhus.delete(`${event.cnNumber}_${s}`);
            }
          } else {
            const keysToDelete: string[] = [];
            loadedGhus.forEach((value, key) => {
              if (value.cnNumber === event.cnNumber) {
                keysToDelete.push(key);
              }
            });
            for (const key of keysToDelete) {
              loadedGhus.delete(key);
            }
          }
        }
      }
    }

    this.vehicleBalanceItems.set(Array.from(loadedGhus.values()));
  }
}
