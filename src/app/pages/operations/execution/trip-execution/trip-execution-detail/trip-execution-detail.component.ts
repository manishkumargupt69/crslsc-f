import { TranslationService } from '@/core/i18n/translation.service';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy, inject, signal, computed, ViewChild, effect, untracked } from '@angular/core';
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
import { QUICK_CODE_ENDPOINTS, GHU_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TripPodUploadDialogComponent } from './components/trip-pod-upload-dialog/trip-pod-upload-dialog.component';
import { TripTranshipmentComponent } from '@/shared/components/trip-transhipment/trip-transhipment.component';
import { ScannerService } from '@/core/services/scanner.service';
import { DynamicMapViewerComponent, DynamicMapPoint } from '@/shared/components/dynamic-map-viewer/dynamic-map-viewer.component';

type TripExecutionActionType = 'ARRIVE' | 'LOAD' | 'UNLOAD' | 'DEPARTURE';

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
  serials?: any[];
  serialNumbers?: any[];
  ghus?: any[];
  ghuList?: any[];
  labelSerialDetails?: Array<{
    serialNo?: string;
    serialNumber?: string;
    ghuName?: string;
    ghuCode?: string;
    ghuDescription?: string;
    ghuNameCode?: string;
    ghuId?: string;
  }>;
  ghuDetails?: Array<{
    serialNo?: string;
    serialNumber?: string;
    ghuName?: string;
    ghuCode?: string;
    ghuDescription?: string;
    ghuNameCode?: string;
    ghuId?: string;
  }>;
  serialDetails?: Array<{
    serialNo?: string;
    serialNumber?: string;
    ghuName?: string;
    ghuCode?: string;
    ghuDescription?: string;
    ghuNameCode?: string;
    ghuId?: string;
  }>;
  podDocuments?: any[];
  attachments?: any[];
  podStatusId?: string;
  podStatus?: string;
  podStatusValue?: string;
  remarks?: string;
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

  closeRightPane() {
    this.selectedCnForRightPane.set(null);
  }

  onCnRowClick(row: any) {
    this.selectedCnForRightPane.set(row);
  }
  isScanningActive = signal<boolean>(false);
  scannerStatus = signal<'Stopped' | 'Ready' | 'Processing'>('Stopped');
  isScannerAttached = signal<boolean>(false);
  lastScannedGhu = signal<string | null>(null);
  private scanQueue: string[] = [];
  private isProcessingScan = false;
  private scannerSubscription: Subscription | null = null;
  private deviceAttachedSubscription: Subscription | null = null;

  // --- New Table Columns ---
  cnColumns: SortableFilterColumn[] = [
    { key: 'sequence', header: '#', minWidth: '60px', align: 'center', sortable: false, filterable: false },
    { key: 'cnNumber', header: 'CN Number', minWidth: '120px' }
  ];

  ghuPendingColumns: SortableFilterColumn[] = [
    { key: 'checkbox', type: 'checkbox', showHeaderCheckbox: true, header: '', minWidth: '50px', align: 'center', sortable: false, filterable: false },
    { key: 'ghuNameCode', header: 'GHU Name', minWidth: '180px' },
    { key: 'ghuNumber', header: 'GHU #', minWidth: '120px' },
    { key: 'cnNumber', header: 'CN Number', minWidth: '120px' }
  ];

  ghuScannedColumns: SortableFilterColumn[] = [
    { key: 'checkbox', type: 'checkbox', showHeaderCheckbox: true, header: '', minWidth: '110px', align: 'left', sortable: false, filterable: false },
    { key: 'ghuNameCode', header: 'GHU Name', minWidth: '180px' },
    { key: 'ghuNumber', header: 'GHU #', minWidth: '120px' },
    { key: 'cnNumber', header: 'CN Number', minWidth: '120px' }
  ];
  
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
      return cnNumber.includes(term) || ghuNames.includes(term) || ghuSerials.includes(term);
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

  // View Mode: CN Wise (default) vs GHU Wise
  viewModeOptions = [
    { label: 'CN Wise', value: 'CN' },
    { label: 'GHU Wise', value: 'GHU' }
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
  damageDialogData: { damageRemark: string; damageType: string; damageSeverity: string; incidentDateTime?: Date | null } = {
    damageRemark: '',
    damageType: 'Package',
    damageSeverity: 'Minor',
    incidentDateTime: new Date()
  };

  // Transhipment Modal
  @ViewChild('tripTranshipment') tripTranshipment!: TripTranshipmentComponent;
  
  openTranshipmentDialog(): void {
    if (this.tripId && this.tripTranshipment) {
      this.calculateVehicleBalance();
      const balanceGhus = this.vehicleBalanceItems();
      
      const segments = this.routeSegments || [];
      const lastSegment = segments.length > 0 ? segments[segments.length - 1] : null;
      const toLocation = lastSegment ? (lastSegment.location || lastSegment.segmentName || lastSegment.segmentCode || this.getRouteSegmentId(lastSegment) || '-') : null;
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

      this.tripTranshipment.open(this.tripId, this.selectedTrip?.tripNumber, balanceGhus, toLocation || undefined, toCityId, currentTravelledDistance, remainingRouteSegments);
    } else {
      this.utilityService.showWarn(this.t('errorMessages.tripNotLoaded', 'Trip is not loaded yet.'));
    }
  }

  onTranshipmentComplete(data: any): void {
    if (this.tripId) {
      this.fetchTripDetails(this.tripId);
    }
  }


  getPointLabel(idx: number): string {
    const total = this.locationOptions.length;
    if (total === 1) return 'S'; // edge case
    if (idx === 0) return 'S';
    if (idx === total - 1) return 'D';
    return String(idx);
  }

  // --- Map View ---

  routeMapPoints = signal<DynamicMapPoint[]>([]);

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
    this.showMapViewDialog.set(true);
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
    return this.routeSegments.filter(s => !!s.vehicleArrivedAt || !!s.vehicleDepartedAt || (s.operationEvents || []).some((e:any) => e.eventType === 'ARRIVAL' || e.eventType === 'DEPARTURE')).length;
  }

  get tripProgressPercentage(): number {
    if (this.totalPointsCount === 0) return 0;
    return Math.round((this.completedPointsCount / this.totalPointsCount) * 100);
  }

  get totalCnAtPoint(): number {
    return this.currentSegmentCnList.length;
  }

  get totalGhuAtPoint(): number {
    let count = 0;
    const seg = this.selectedSegment();
    if (seg) {
      this.currentSegmentCnList.forEach(cn => {
        const ghus = this.getGhuObjectsForConsignment(cn, seg);
        if (ghus.length > 0) {
          count += ghus.length;
        } else {
          count += this.getConsignmentTotalPackages(cn) || 0;
        }
      });
    }
    return count;
  }

  isCurrentLocation(idx: number): boolean {
    return !!this.locationOptions[idx]?.isCurrent;
  }

  isCompletedLocation(idx: number): boolean {
    const seg = this.locationOptions[idx]?.segment;
    if (!seg) return false;
    
    const isLastPoint = idx === this.locationOptions.length - 1;
    if (isLastPoint) {
      const hasUnloadCns = Array.isArray(seg.unloadCns) && seg.unloadCns.length > 0;
      if (hasUnloadCns) {
        // Mark complete only after all unload CNs are unloaded
        return (seg.unloadCns || []).every(cn => {
          const cnNumber = this.getConsignmentNumber(cn);
          return (seg.operationEvents || []).some((e: any) => e.eventType === 'UNLOAD' && e.cnNumber === cnNumber);
        });
      } else {
        // If no unload CNs, mark complete when arrived
        return !!seg.vehicleArrivedAt || (seg.operationEvents || []).some((e:any) => e.eventType === 'ARRIVE' || e.eventType === 'ARRIVAL');
      }
    } else {
      // For all other points, mark complete only after departure
      return !!seg.vehicleDepartedAt || (seg.operationEvents || []).some((e:any) => e.eventType === 'DEPARTURE');
    }
  }

  isPendingLocation(idx: number): boolean {
    return !this.isCompletedLocation(idx);
  }

  getPendingEventForSegment(segment: TripRouteSegment, index: number): string {
    const events: any[] = segment.operationEvents || [];
    const hasArrived = !!segment.vehicleArrivedAt || events.some((e: any) => e.eventType === 'ARRIVE' || e.eventType === 'ARRIVAL');
    const hasDeparted = !!segment.vehicleDepartedAt || events.some((e: any) => e.eventType === 'DEPARTURE');
    
    if (!hasArrived) {
      return this.t('label.arrive', 'Arrive');
    }

    if (hasDeparted) {
      return '-';
    }

    const unloadCns = segment.unloadCns || [];
    const hasPendingUnload = unloadCns.some(cn => {
      const cnNumber = this.getConsignmentNumber(cn);
      return !events.some((e: any) => e.eventType === 'UNLOAD' && e.cnNumber === cnNumber);
    });
    if (hasPendingUnload) {
      return this.t('label.unload', 'Unload');
    }

    const loadCns = segment.loadCns || [];
    const hasPendingLoad = loadCns.some(cn => {
      const cnNumber = this.getConsignmentNumber(cn);
      return !events.some((e: any) => e.eventType === 'LOAD' && e.cnNumber === cnNumber);
    });
    if (hasPendingLoad) {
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
        routeSegment: { include: { operationEvents: { include: { podDocuments: true } } } }
      }
    };

    this.tripService.detailTrip(tripId, payloadObj).subscribe({
      next: (res: any) => {
        const tripData = res?.data?.data || res?.data;
        if (tripData) {
          this.selectedTrip = tripData;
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
    const lastSeg = this.routeSegments[this.routeSegments.length - 1];
    return !!lastSeg.vehicleArrivedAt;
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
    
    // Find active segment index
    let activeIndex = -1;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const hasDeparted = !!seg.vehicleDepartedAt || (seg.operationEvents || []).some(e => e.eventType === 'DEPARTURE');
      const hasSkipped = (seg.operationEvents || []).some(e => e.eventType === 'SKIP');
      if (!hasDeparted && !hasSkipped) {
        activeIndex = i;
        break;
      }
    }
    const effectiveActiveIndex = activeIndex === -1 ? segments.length - 1 : activeIndex;

    this.locationOptions = segments.map((seg, idx) => {
      const locName = seg.location || this.getRouteSegmentName(seg);
      return {
        label: `${seg.sequence || idx + 1}. ${locName}`,
        value: `${idx}_${locName}`,
        sequence: seg.sequence || idx + 1,
        segment: seg,
        isCurrent: idx === effectiveActiveIndex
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
      const hasDeparted = !!seg.vehicleDepartedAt || (seg.operationEvents || []).some(e => e.eventType === 'DEPARTURE');
      const hasSkipped = (seg.operationEvents || []).some(e => e.eventType === 'SKIP');
      
      if (!hasDeparted && !hasSkipped) {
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
    if (!current) return 0;
    return this.routeSegments.findIndex(s => this.getRouteSegmentId(s) === this.getRouteSegmentId(current));
  }

  // Departed / Dispatched history locations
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
    const loads = seg.loadCns || [];
    const unloads = seg.unloadCns || [];
    // Combine unique CNs
    const map = new Map<string, TripExecutionConsignment>();
    [...loads, ...unloads].forEach(cn => {
      const num = this.getConsignmentNumber(cn);
      if (!map.has(num)) map.set(num, cn);
    });
    return Array.from(map.values());
  }

  isLastSegment(routeSegment: TripRouteSegment | null = this.selectedSegment()): boolean {
    if (!routeSegment || this.routeSegments.length === 0) return false;
    const lastSeg = this.routeSegments[this.routeSegments.length - 1];
    return this.getRouteSegmentId(routeSegment) === this.getRouteSegmentId(lastSeg);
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

  getGhuObjectsForConsignment(consignment: TripExecutionConsignment, routeSegment?: TripRouteSegment | null): Array<{ id: string; number: string; name: string; nameCode: string }> {
    const cnNum = this.getConsignmentNumber(consignment);
    let details: any[] = [];
    let serials: any[] = [];
    let rootGhuName = '';
    let rootGhuCode = '';
    let rootGhuNameCode = '';

    if (typeof consignment === 'object' && consignment !== null) {
      const rec = consignment as any;
      details = rec.labelSerialDetails || rec.ghuDetails || rec.serialDetails || [];
      serials = rec.labelSerials || rec.labelSerialNumbers || rec.serials || rec.serialNumbers || rec.ghus || rec.ghuList || [];
      rootGhuName = rec.ghuName || '';
      rootGhuCode = rec.ghuCode || '';
      rootGhuNameCode = rec.ghuNameCode || (rootGhuName && rootGhuCode ? `${rootGhuName} (${rootGhuCode})` : rootGhuName);
    }

    if (!details?.length && !serials?.length && routeSegment) {
      const segDetails = (routeSegment as any).loadCnsDetails || (routeSegment as any).unloadCnsDetails || [];
      const matched = segDetails.find((d: any) => d?.cnNumber === cnNum || d?.cnId === cnNum);
      if (matched) {
        details = matched.labelSerialDetails || matched.ghuDetails || matched.serialDetails || [];
        serials = matched.labelSerials || matched.labelSerialNumbers || matched.serials || matched.serialNumbers || matched.ghus || matched.ghuList || [];
        if (!rootGhuName) rootGhuName = matched.ghuName || '';
        if (!rootGhuCode) rootGhuCode = matched.ghuCode || '';
        if (!rootGhuNameCode) rootGhuNameCode = matched.ghuNameCode || (rootGhuName && rootGhuCode ? `${rootGhuName} (${rootGhuCode})` : rootGhuName);
      }
    }

    if (Array.isArray(details) && details.length > 0) {
      return details.map(d => {
        const num = d?.serialNo || d?.serialNumber || d?.serNo || d?.ghuNumber || '-';
        const ghuName = d?.ghuName || rootGhuName || d?.name || d?.serialName || num;
        const ghuCode = d?.ghuCode || rootGhuCode || '';
        const nameCode = d?.ghuNameCode || (ghuName && ghuCode ? `${ghuName} (${ghuCode})` : (rootGhuNameCode || ghuName));
        return { id: d?.ghuId || d?.id || '', number: num, name: nameCode, nameCode };
      });
    }

    if (Array.isArray(serials) && serials.length > 0) {
      return serials.map(s => {
        if (typeof s === 'string') {
          const nameCode = rootGhuNameCode || rootGhuName || s;
          return { id: '', number: s, name: nameCode, nameCode };
        }
        const num = s?.serialNo || s?.serialNumber || s?.serNo || s?.ghuNumber || '-';
        const ghuName = s?.ghuName || rootGhuName || s?.name || s?.serialName || num;
        const ghuCode = s?.ghuCode || rootGhuCode || '';
        const nameCode = s?.ghuNameCode || (ghuName && ghuCode ? `${ghuName} (${ghuCode})` : (rootGhuNameCode || ghuName));
        return { id: s?.ghuId || s?.id || '', number: num, name: nameCode, nameCode };
      });
    }

    return [];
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
    const sourceList = mode === 'LOAD' ? (seg.loadCns || []) : (seg.unloadCns || []);
    
    // Combine unique CNs for the selected mode
    const map = new Map<string, TripExecutionConsignment>();
    sourceList.forEach(cn => {
      const num = this.getConsignmentNumber(cn);
      if (!map.has(num)) map.set(num, cn);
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
      } else {
        // Fallback row if no GHUs exist
        ghuRows.push({
          ghuId: '',
          ghuNumber: '-',
          ghuName: '-',
          ghuNameCode: '-',
          cnId,
          cnNumber,
          totalPackages,
          consignment: cn,
          routeSegment: seg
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
    if (!tripId || !routeSegment) return;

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
  isSegmentActionEnabled(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, rowIndex: number): boolean {
    const hasArrived = !!routeSegment.vehicleArrivedAt || (routeSegment.operationEvents || []).some(e => e.eventType === 'ARRIVE');
    if (actionType === 'ARRIVE') {
      if (rowIndex === 0) return true;
      const previousSegment = this.routeSegments[rowIndex - 1];
      const prevDeparted = !!previousSegment?.vehicleDepartedAt || (previousSegment?.operationEvents || []).some(e => e.eventType === 'DEPARTURE');
      const prevSkipped = (previousSegment?.operationEvents || []).some(e => e.eventType === 'SKIP');
      return prevDeparted || prevSkipped;
    }
    if (!hasArrived) return false;
    if (actionType === 'LOAD') return (routeSegment.loadCns?.length || 0) > 0;
    if (actionType === 'UNLOAD') return (routeSegment.unloadCns?.length || 0) > 0;
    if (actionType === 'DEPARTURE') return rowIndex < this.routeSegments.length - 1;
    return true;
  }

  isSkipVisible(routeSegment: TripRouteSegment, rowIndex: number): boolean {
    const hasSkipped = (routeSegment.operationEvents || []).some(e => e.eventType === 'SKIP');
    if (hasSkipped) return false;
    if (rowIndex === 0 || rowIndex === (this.routeSegments?.length || 0) - 1) return false;
    if (!this.isSegmentActionEnabled(routeSegment, 'ARRIVE', rowIndex)) return false;
    const hasArrived = !!routeSegment.vehicleArrivedAt || (routeSegment.operationEvents || []).some(e => e.eventType === 'ARRIVE');
    return !hasArrived;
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

    if (actionType === 'LOAD') {
      if (!!routeSegment.loadStartAt || !!routeSegment.loadEndAt) return true;
      const consignments = routeSegment.loadCns || [];
      if (!consignments.length) return false;
      return consignments.every(cn => {
        const cnNum = typeof cn === 'string' ? cn : cn.cnNumber;
        return events.some(e => e.eventType === 'LOAD' && (e.cnNumber === cnNum || e.cnNumber === null));
      }) || events.some(e => e.eventType === 'LOAD');
    }

    if (actionType === 'UNLOAD') {
      if (!!routeSegment.unloadStartAt || !!routeSegment.unloadEndAt) return true;
      const consignments = routeSegment.unloadCns || [];
      if (!consignments.length) return false;
      return consignments.every(cn => {
        const cnNum = typeof cn === 'string' ? cn : cn.cnNumber;
        return events.some(e => e.eventType === 'UNLOAD' && (e.cnNumber === cnNum || e.cnNumber === null));
      }) || events.some(e => e.eventType === 'UNLOAD');
    }

    return false;
  }

  isSegmentActionVisible(routeSegment: TripRouteSegment, actionType: TripExecutionActionType, rowIndex: number): boolean {
    const hasSkipped = (routeSegment.operationEvents || []).some(e => e.eventType === 'SKIP');
    if (hasSkipped) return false;
    if (!this.isSegmentActionEnabled(routeSegment, actionType, rowIndex)) {
      return false;
    }
    if (this.isSegmentActionSaved(routeSegment, actionType)) {
      return false;
    }
    return true;
  }

  // Row-level CN Load / Unload visibility
  isCnRowActionVisible(cnItem: TripExecutionConsignment, actionType: 'LOAD' | 'UNLOAD'): boolean {
    const seg = this.selectedSegment();
    if (!seg) return false;

    // Load action is only enabled/visible if vehicle has arrived at current segment
    const hasArrived = !!seg.vehicleArrivedAt || (seg.operationEvents || []).some(e => e.eventType === 'ARRIVE');
    if (!hasArrived) return false;

    const cnNumber = this.getConsignmentNumber(cnItem);
    const events: any[] = seg.operationEvents || [];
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
      
      if (actionType === 'DEPARTURE') {
        const events = (routeSegment as any).operationEvents || [];
        const hasLoadOrUnload = events.some((e: any) => e.eventType === 'LOAD' || e.eventType === 'UNLOAD');
        if (!hasLoadOrUnload) {
          this.tripExecutionActionForm.controls.remarks.setValidators([Validators.required]);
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

    const isSegmentLevelAction = actionInput.actionType === 'ARRIVE' || actionInput.actionType === 'DEPARTURE';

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
    const cnNum = this.getConsignmentNumber(consignment);
    let serials: any[] = [];

    if (typeof consignment === 'object' && consignment !== null) {
      serials = (consignment as any).serials || (consignment as any).serialNumbers || (consignment as any).ghus || (consignment as any).ghuList || [];
    }

    if ((!serials || !serials.length) && routeSegment) {
      const details = (routeSegment as any).loadCnsDetails || (routeSegment as any).unloadCnsDetails || [];
      const matched = details.find((d: any) => d?.cnNumber === cnNum || d?.cnId === cnNum);
      if (matched) {
        serials = matched.serials || matched.serialNumbers || matched.ghus || matched.ghuList || [];
      }
    }

    return (Array.isArray(serials) ? serials : []).map(s =>
      String(typeof s === 'string' ? s : (s?.serialNumber || s?.serNo || s?.ghuNumber || '-'))
    );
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

  openDepsDialog(ghu: string, cnNumber: string, type: 'Damage' | 'Pilferage'): void {
    this.maxDate = new Date();
    console.log('openDepsDialog called with:', { ghu, cnNumber, type });
    this.selectedGhuForDamage.set(ghu);
    this.selectedCnForDamage.set(cnNumber);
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
    this.fetchGhuDepsHistory(ghu, cnNumber);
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
    const ghu = this.selectedGhuForDamage();
    const type = this.depsType();
    
    if (!cnNumber || !ghu) return;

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
      if (item.cnNumber === cnNumber) return item;
    }
    return null;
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

    if (actionInput.actionType === 'ARRIVE' || actionInput.actionType === 'DEPARTURE') {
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

    if (actionType === 'ARRIVE' || actionType === 'DEPARTURE') {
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

    if (actionType === 'DEPARTURE') {
      const enteredDate = formValue.eventDateTime ? new Date(formValue.eventDateTime) : null;
      if (!enteredDate) return true;

      const arrivedAt = this.toOptionalDate(routeSegment.vehicleArrivedAt);
      if (arrivedAt && enteredDate <= arrivedAt) {
        this.tripExecutionActionForm.controls.eventDateTime.setErrors({ dateOrder: true });
        this.tripExecutionActionForm.controls.eventDateTime.markAsTouched();
        this.utilityService.showWarn(
          this.t('errorMessages.departureMustBeAfterArrival', 'Departure time must be after the arrival time.')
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

    if (actionType === 'ARRIVE' || actionType === 'DEPARTURE') {
      return {
        eventDateTime: this.toIsoDateTime(formValue.eventDateTime),
        remarks: formValue.remarks?.trim() || ''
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

  onPodFilePreview(_file: UploadedFile): void {}
  onPodFileDownload(_file: UploadedFile): void {}
  onPodFileDelete(_fileId: string): void {}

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
          let cnDetails = (segment.loadCnsDetails || []).find((cn: any) => cn.cnNumber === event.cnNumber);
          if (!cnDetails) {
            cnDetails = (segment.loadCns || []).find((cn: any) => cn.cnNumber === event.cnNumber);
          }
          if (cnDetails) {
            const arr = cnDetails.labelSerialDetails || cnDetails.serialDetails || cnDetails.ghuDetails || [];
            if (Array.isArray(arr)) {
              for (const serial of arr) {
                const serialNum = serial.serialNo || serial.serialNumber;
                const key = `${event.cnNumber}_${serialNum}`;
                loadedGhus.set(key, {
                  cnNumber: event.cnNumber,
                  ghuSl: serialNum,
                  ghuName: serial.ghuNameCode || serial.ghuName
                });
              }
            }
          }
        } else if (event.eventType === 'UNLOAD' && event.cnNumber) {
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

    this.vehicleBalanceItems.set(Array.from(loadedGhus.values()));
  }
}
