import { TranslationService } from '@/core/i18n/translation.service';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal, Input, Output, EventEmitter } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, FormArray, Validators, FormControl } from '@angular/forms';
import { BookingRequestCreateComponent } from '../../booking-request/booking-request-create/booking-request-create.component';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { HubManagementService } from '../hub-management/hub.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environment/environment';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from '@/layout/service/utility.service';
import { UomService } from '@/shared/services/uom.service';
import { ListStateService } from '@/shared/services/list-state.service';
import { primeNgModules } from '@/importPrimeNg';
import { DynamicMapPoint, DynamicMapVehicleMarker, DynamicMapViewerComponent } from '@/shared/components/dynamic-map-viewer/dynamic-map-viewer.component';
import { OlaMapsService } from '@/core/ola-maps/ola-maps.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import {
  VEHICLE_TYPE_ENDPOINTS,
  BOOKING_ENDPOINTS,
  SHIP_POINT_ENDPOINTS,
  GHU_ENDPOINTS,
  GN,
  CUSTOMER_ENDPOINTS,
  CONSIGNOR_CONSIGNEE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  LOCATION_ENDPOINTS,
  TRIPSHEET_ENDPOINTS,
  VEHICLE_ENDPOINTS,
  TRIP_ENDPOINTS,
  UTILITIES_ENDPOINTS
} from '../../../apiEndPoint';
import { Router } from '@angular/router';
import { AdminService } from '@/pages/masterData/admin/admin.service';

interface bookingJob {
  packageType: string;
  id?: string;
  selected?: boolean;
  mode: string;
  vehicleType: string;
  startDate: string;
  from: string;
  legBehavior: string;
  jobName: string;
  routeName: string;
  routeId: string;
  routeKm: number;
  packageNumber: string;
  to: string;
  destination: string;
  ghu: string;
  br: string;
  cnId?: string;
  cnNumber?: string;
  customer?: string;
  consignee?: string;
  totalWeight?: number;
  totalVolume?: number;
  totalDistance?: number;
  maxWeight?: number;
  cnType?: string;
  loadWeightUom?: string;
  sourceWeightUom?: string;
  loadVolumeUom?: string;
  sourceVolumeUom?: string;
  volumeUom?: string;
  sourceLatitude?: number;
  sourceLongitude?: number;
  destinationLatitude?: number;
  destinationLongitude?: number;
  sourceLocation?: {
    name?: string;
    nameCode?: string;
    locationName?: string;
    latitude?: number;
    longitude?: number;
    address: string;
  };
  destinationLocation?: {
    name?: string;
    nameCode?: string;
    locationName?: string;
    latitude?: number;
    longitude?: number;
    address: string;
  };
  goodsConsignment?: {
    cnType?: string;
    loadWeightUom?: string;
    loadVolumeUom?: string;
    volumeUom?: string;
  };
  bookingRequest?: {
    bookingNo?: string;
    gcNumber?: string;
    cnType?: string;
    loadWeightUom?: string;
    loadVolumeUom?: string;
    volumeUom?: string;
    totalWeight?: number;
    totalVolume?: number;
    totalDistance?: number;
    gc?: {
      cnType?: string;
      loadWeightUom?: string;
      loadVolumeUom?: string;
      volumeUom?: string;
    };
    consignor?: {
      name?: string;
      nameCode?: string;
      locationName?: string;
      latitude?: number;
      longitude?: number;
    };
    consignee?: {
      name?: string;
      nameCode?: string;
      locationName?: string;
      latitude?: number;
      longitude?: number;
    };
  };
}

interface RouteLocationPoint {
  location: string;
  lat: number;
  lng: number;
  pickupWeight: number;
  deliveryWeight: number;
  distance: number; // in meters
  duration: number; // in seconds
  loadCns: any[];
  unloadCns: any[];
}

interface RouteSegmentRow extends RouteLocationPoint {
  rowKey: string;
  balanceWeight: number;
}

interface RouteOrderRow {
  location?: string;
  label?: string;
  lat: number;
  lng: number;
  pickupWeight?: number;
  distance?: number; // in meters
  duration?: number; // in seconds
  deliveryWeight?: number;
  loadCns?: string[];
  unloadCns?: string[];
}

interface OlaRouteLegSummary {
  distance: number;
  duration: number;
}

interface OlaRouteSummary {
  distanceKm: number;
  durationSeconds: number;
  legs: OlaRouteLegSummary[];
}

interface RouteSegmentViewRow extends RouteSegmentRow {
  sequenceCode: string;
  loadCnsText: string;
  unloadCnsText: string;
  etaKmText: string;
  balanceWeightText: string;
  isMaxBalanceWeight: boolean;
}

@Component({
  selector: 'app-transport-job-planning',
  standalone: true,
  imports: [
    InputTextModule,
    ButtonModule,
    TableModule,
    CommonModule,
    CardModule,
    FormsModule,
    ReactiveFormsModule,
    DialogModule,
    DropdownModule,
    CalendarModule,
    CheckboxModule,
    SelectModule,
    MultiSelectModule,
    LazyDropdownComponent,
    DynamicMapViewerComponent,
    BookingRequestCreateComponent,
    ConfirmDialogModule,
    primeNgModules
  ],
  providers: [
    ConfirmationService,
    MessageService
  ],
  templateUrl: './transport-job-planning.component.html',
  styleUrl: './transport-job-planning.component.scss'
})
export class TransportJobPlanningComponent implements OnInit {
  constructor(private fb: FormBuilder, private hubService: HubManagementService) { }
  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);
  private uomService = inject(UomService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private adminService = inject(AdminService);
  private route = inject(Router);
  private http = inject(HttpClient);
  private olaMapsService = inject(OlaMapsService);
  private confirmationService = inject(ConfirmationService);
  private listStateService = inject(ListStateService);
  @Input() isDialog: boolean = false;
  @Input() initialJobs: any[] = [];
  @Input() initialFilters: any = null;
  @Output() saveSuccess = new EventEmitter<any>();
  @Output() cancel = new EventEmitter<void>();

  activeTab: string = '0';
  layoutMode: 'tabs' | 'list' = 'tabs';

  toggleLayoutMode(): void {
    this.layoutMode = this.layoutMode === 'tabs' ? 'list' : 'tabs';
  }

  toggleTableViewMode(): void {
    this.tableViewMode = this.tableViewMode === 'side' ? 'focus' : 'side';
  }

  quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  vehicleTypeEndpoint = VEHICLE_TYPE_ENDPOINTS.GET_ALL;
  vehicleEndpoint = VEHICLE_ENDPOINTS.GET_ALL;
  tripsheetEndpoint = TRIPSHEET_ENDPOINTS.GET_ALL;
  bookingJobEndpoint = BOOKING_ENDPOINTS.GET_ALL_BOOKINGJOBS;
  customerEndpoint = CUSTOMER_ENDPOINTS.GET_ALL;
  consigneeEndpoint = SHIP_POINT_ENDPOINTS.GET_ALL;

  get modePayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'TransportMode' }
    };
  }

  get ownershipPayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'OwnershipType' }
    };
  }

  get locationPayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { branchName: true, latitude: true, longitude: true }
    };
  }

  get vehicleTypePayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'vehicleType',
      sortOrder: 'asc',
      select: { vehicleType: true, id: true, capacity: true, capacityUom: true }
    };
  }

  get vehiclePayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'vehicleNumber',
      sortOrder: 'asc',
      include: {
        drivers: { select: { id: true, nameCode: true } },
        currentGPSStatus:true,
        vehicleType: { select: { id: true, vehicleType: true, capacity: true, capacityUom: true } }
      },
      ...(this.vehicleOwnershipType ? { filters: { ownershipType: this.vehicleOwnershipType } } : {})
    };
  }

  get ownVehiclePayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'vehicle.vehicleNumber',
      sortOrder: 'asc',
      filters: { vehicle: { ownershipType: 'Own' }, status: { codeValue: 'Created' } },
      include: {
        vehicle: { select: { vehicleNumber: true, id: true, currentGPSStatus:true, vehicleType: { select: { id: true, vehicleType: true, capacity: true, capacityUom: true } } } },
        driver: { select: { nameCode: true, id: true } },
        status: { select: { codeValue: true, id: true } },
        branch: { select: { nameCode: true, id: true } }
      }
    };
  }

  get vehicleDropdownEndpoint(): string {
    return this.vehicleOwnershipType === 'Own' ? this.tripsheetEndpoint : this.vehicleEndpoint;
  }

  get vehicleDropdownPayload(): any {
    return this.vehicleOwnershipType === 'Own' ? this.ownVehiclePayload : this.vehiclePayload;
  }

  get vehicleDropdownOptionLabel(): string {
    return this.vehicleOwnershipType === 'Own' ? 'vehicle.vehicleNumber' : 'vehicleNumber';
  }

  get vehicleDropdownOptionValue(): string {
    return this.vehicleOwnershipType === 'Own' ? 'vehicleId' : 'id';
  }

  get vehicleDropdownLabelField(): string {
    return this.vehicleOwnershipType === 'Own' ? 'vehicle.vehicleNumber' : 'vehicleNumber';
  }

  get jobNamePayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'jobName',
      sortOrder: 'asc',
      filters: { jobType: 'TRANSPORT', status: 'Due' }
    };
  }

  get customerPayload(): any {
    return {
      page: 1,
      limit: 50,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      include: { country: { select: { id: true, name: true, code: true } } }
    };
  }

  get consigneePayload(): any {
    return {
      page: 1,
      limit: 50,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filter: {
        type: {
          codeValue: "Consignor-Consignee"
        }
      },
      include: {
        state: { select: { name: true } },
        city: { select: { name: true } },
        postalCode: { select: { code: true } }
      }
    };
  }

  fromPage: string = '';
  isFilterVisible = signal(false);
  isAdvancedFilterVisible = false;
  searchText = '';
  tableViewMode: 'focus' | 'side' = 'focus';
  focusedTable: 'eligible' | 'planned' = 'eligible';
  expandedTable: 'eligible' | 'planned' | null = null;
  filterForm!: FormGroup;

  toggleFilter() {
    this.isFilterVisible.update(value => !value);
  }

  legBehaviourOptions = [
    { label: this.t('label.pickup', 'Pickup'), value: 'Pickup' },
    { label: this.t('label.linehaul', 'Linehaul'), value: 'Linehaul' },
    { label: this.t('label.delivery', 'Delivery'), value: 'Delivery' },
    { label: this.t('label.pickupAndDelivery', 'Pickup and Delivery'), value: 'Pickup and Delivery' }
  ];

  selectedBranch: string = '';
  selectedBranchId: string = '';
  userCompany: any[] = [];
  getBranchById = (arr: any[], id: string) => arr.flatMap(item => item.userBranch || []).find(b => b.branchId === id)?.branch || null;
  selectedBranchObject: any = {};
  locationOptions: any[] = [];
  vehicleTypeOptions: any[] = [];
  ownershipOptions: any[] = [];
  vehicleOptions: any[] = [];
  driverOptions: any[] = [];
  vehicleOwnershipType = '';
  jobNameOptions: any[] = [];
  viaOptions: any[] = [];
  destinationOptions: any[] = [];
  routeSegments: RouteSegmentRow[] = [];
  readonly routeSegmentsSignal = signal<RouteSegmentRow[]>([]);
  readonly routeSegmentView = computed<RouteSegmentViewRow[]>(() => {
    const segments = this.routeSegmentsSignal();
    const total = segments.length;
    const maxBalanceWeight = segments.reduce(
      (maxLoad, segment) => Math.max(maxLoad, Number(segment?.balanceWeight || 0)),
      0
    );

    return segments.map((segment, index) => {
      const balanceWeight = Number(segment.balanceWeight || 0);
      const isMaxBalanceWeight = maxBalanceWeight > 0 && balanceWeight === maxBalanceWeight;
      const hasCoords = this.isValidCoordinatePair(segment.lat, segment.lng);
      const isLast = index === total - 1;
      const etaKmText = !isLast && hasCoords && (segment.duration || segment.distance)
        ? this.formatSegmentEtaKm(segment.duration, segment.distance)
        : '-';
      const sequenceCode = total <= 1 || index === 0 ? 'S' : index === total - 1 ? 'D' : `${index}`;
      return {
        ...segment,
        sequenceCode,
        loadCnsText: this.formatCnList(segment.loadCns),
        unloadCnsText: this.formatCnList(segment.unloadCns),
        etaKmText,
        balanceWeightText: `${balanceWeight.toFixed(3)}${isMaxBalanceWeight ? ' Max' : ''}`,
        isMaxBalanceWeight
      };
    });
  });
  routePath: RouteLocationPoint[] = [];
  hasOptimizedRoute = false;
  isRouteLoading = false;
  enableRouteOptimizationApi = false;
  private routeOptimizationRequestId = 0;
  ghuOptions: any[] = [];
  brOptions: any[] = [];
  cnOptions: any[] = [];
  customerOptions: any[] = [];
  consigneeOptions: any[] = [];
  filteredEligibleJobs: bookingJob[] = [];
  selectedJobs: bookingJob[] = [];
  selectedPlannedJobs: bookingJob[] = [];
  plannedJobs: bookingJob[] = [];
  latestScannedConsignment: bookingJob | null = null;
  eligibleJobs: bookingJob[] = [];
  selectedVehicleType: any = {};
  openBookingDialog: boolean = false;
  selectedBookingRequest: any = null;
  selectedMode: string = 'Road';
  selectedFrom: string = '';
  selectedTo: string = '';
  selectedRouteSummary = '';
  routeMapVisible = false;
  routeSegmentCollapsed = false;
  planningParamsCollapsed = false;
  tablesCollapsed = false;
  routeMapPoints: DynamicMapPoint[] = [];
  routeVehicleMarker: DynamicMapVehicleMarker | null = null;
  routeKm = 0;
  routeEtaSeconds = 0;
  hubLoadingForm!: FormGroup;
  isEditMode = false;
  editTripId = '';
  tripNumber = '';
  isSaving = false;
  source = { lat: 0, lng: 0 };
  destination = { lat: 0, lng: 0 };
  selectedSourceObject: any = null;
  selectedDestinationObject: any = null;
  selectedOwnershipOption: any = null;
  selectedTransportModeOption: any = null;
  selectedVehicleTypeOption: any = null;
  selectedVehicleOption: any = null;
  selectedDriverOption: any = null;
  private waypointRequestId = 0;
  private prefillSelectionMeta: {
    sourceLabel: string;
    destinationLabel: string;
    viaLabels: string[];
    ownershipLabel: string;
    vehicleTypeLabel: string;
    vehicleLabel: string;
    driverLabel: string;
  } = {
      sourceLabel: '',
      destinationLabel: '',
      viaLabels: [],
      ownershipLabel: '',
      vehicleTypeLabel: '',
      vehicleLabel: '',
      driverLabel: ''
    };

  get maxWeight(): number {
    return this.plannedMaxLoad;
  }

  get totalWeight(): number {
    return this.sumWeightInTon(this.plannedJobs || []);
  }
  get totalVolume(): number {
    return (this.plannedJobs || [])?.reduce((sum: number, c: bookingJob) => sum + (c.totalVolume || 0), 0);
  }
  get eligibleTotalWeight(): number {
    return this.sumWeightInTon(this.filteredEligibleJobs || []);
  }
  get eligibleTotalVolume(): number {
    return this.sumJobs(this.filteredEligibleJobs, 'totalVolume');
  }
  get eligibleTotalDistance(): number {
    return this.sumJobs(this.filteredEligibleJobs, 'routeKm');
  }
  get plannedTotalDistance(): number {
    return this.sumJobs(this.plannedJobs, 'routeKm');
  }
  get routeMapDialogTitle(): string {
    const baseTitle = this.t('dialogs.routeMap', 'Route Map');
    const selectedVehId = this.hubLoadingForm?.get('vehicleId')?.value;
    if (!selectedVehId && !this.selectedVehicleOption && !this.routeVehicleMarker) {
      return baseTitle;
    }

    let vehicleNumber =
      this.routeVehicleMarker?.vehicleNumber ||
      this.selectedVehicleOption?.vehicleNumber ||
      this.selectedVehicleOption?.vehicle?.vehicleNumber ||
      this.selectedVehicleOption?.label ||
      this.prefillSelectionMeta?.vehicleLabel;

    if (!vehicleNumber && selectedVehId && this.vehicleOptions?.length) {
      const match = this.vehicleOptions.find((o) =>
        o.vehicleId === selectedVehId ||
        o.id === selectedVehId ||
        o.value === selectedVehId ||
        o.data?.vehicleId === selectedVehId ||
        o.data?.id === selectedVehId
      );
      const data = match?.data || match;
      vehicleNumber = data?.vehicleNumber || data?.vehicle?.vehicleNumber || data?.label;
    }

    vehicleNumber = vehicleNumber ? String(vehicleNumber).trim() : '';

    return vehicleNumber ? `${baseTitle} (${vehicleNumber})` : baseTitle;
  }

  get routeSummaryText(): string {
    const labels = (this.routePath || []).map((point) => point.location).filter(Boolean);
    return labels.length ? labels.join(' -> ') : '-';
  }
  get routeSummaryPoints(): string[] {
    return (this.routePath || []).map((point) => point.location).filter(Boolean);
  }
  get routeKmLabel(): string {
    const kmValue = Number(this.routeKm);
    if (!(kmValue > 0)) {
      return '0';
    }
    return Number.isInteger(kmValue)
      ? `${kmValue}`
      : kmValue.toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  }
  get routePlanningSummaryText(): string {
    return this.routeSummaryText;
  }

  get routeEtaLabel(): string {
    return this.formatEta(this.routeEtaSeconds);
  }

  get vehicleCapacityKg(): number {
    const capacity = this.selectedVehicleType?.data?.capacity ?? this.selectedVehicleType?.capacity ?? this.selectedVehicleType?.vehicleTypeData?.capacity;
    const capacityUom = this.selectedVehicleType?.data?.capacityUom ?? this.selectedVehicleType?.capacityUom ?? this.selectedVehicleType?.data?.uom ?? this.selectedVehicleType?.uom ?? this.selectedVehicleType?.vehicleTypeData?.capacityUom;
    return this.convertWeightToTon(capacity, capacityUom);
  }

  get weightUomLabel(): string {
    return 'Ton';
  }

  get volumeUomLabel(): string {
    return 'CFT';
  }

  get plannedMaxLoad(): number {
    return (this.routeSegments || []).reduce(
      (maxLoad, row) => Math.max(maxLoad, Number(row?.balanceWeight || 0)),
      0
    );
  }
  get showOwnVehicleFields(): boolean {
    return this.vehicleOwnershipType === 'Own';
  }
  get showVehicleFields(): boolean {
    if (!this.vehicleOwnershipType) {
      return false;
    }
    const type = this.vehicleOwnershipType.trim().toLowerCase();
    return type === 'own' || type === 'dedicated';
  }

  private sumJobs(rows: bookingJob[], field: keyof bookingJob | 'routeKm'): number {
    return (rows || []).reduce((sum: number, row: bookingJob) => sum + Number(row?.[field] || 0), 0);
  }

  private sumWeightInTon(rows: bookingJob[]): number {
    return (rows || []).reduce((sum: number, row: bookingJob) => sum + this.getJobWeightTon(row), 0);
  }

  resolveJobCnType(job: bookingJob): string {
    return this.normalizeToLabelString(
      job?.cnType
      || job?.goodsConsignment?.cnType
      || job?.bookingRequest?.cnType
      || job?.bookingRequest?.gc?.cnType
    ) || '-';
  }

  resolveJobWeightUom(job: bookingJob): string {
    return this.weightUomLabel;
  }

  private extractJobWeightUom(job: bookingJob): string {
    return this.normalizeToLabelString(
      job?.loadWeightUom
      || job?.goodsConsignment?.loadWeightUom
      || job?.bookingRequest?.loadWeightUom
      || job?.bookingRequest?.gc?.loadWeightUom
    );
  }

  private normalizeWeightUom(uom: string | undefined): string {
    const normalized = this.normalizeToLabelString(uom).toUpperCase();
    if (!normalized) {
      return 'KG';
    }

    if (normalized === 'MG' || normalized === 'MILLIGRAM' || normalized === 'MILLIGRAMS') {
      return 'MG';
    }
    if (normalized === 'GM' || normalized === 'G' || normalized === 'GRAM' || normalized === 'GRAMS') {
      return 'GM';
    }
    if (normalized === 'KG' || normalized === 'KGS' || normalized === 'KILOGRAM' || normalized === 'KILOGRAMS') {
      return 'KG';
    }
    if (normalized === 'QTL' || normalized === 'QUINTAL' || normalized === 'QUINTALS') {
      return 'QTL';
    }
    if (normalized === 'TONN' || normalized === 'TON' || normalized === 'TONS' || normalized === 'MT' || normalized === 'M/T' || normalized === 'TONNE' || normalized === 'TONNES' || normalized === 'METRIC TON' || normalized === 'METRIC TONS') {
      return 'TONN';
    }
    if (normalized === 'LBS' || normalized === 'LB' || normalized === 'POUND' || normalized === 'POUNDS') {
      return 'LBS';
    }
    return 'KG';
  }

  private convertWeightToTon(value: number | string | undefined, uom: string | undefined): number {
    return this.uomService.getWeightInTon(value, uom);
  }

  private getJobWeightTon(job: bookingJob): number {
    const sourceUom = this.extractJobWeightUom(job) || job?.sourceWeightUom || job?.loadWeightUom;
    return this.convertWeightToTon(job?.totalWeight ?? job?.bookingRequest?.totalWeight ?? 0, sourceUom);
  }

  private extractJobVolumeUom(job: bookingJob): string {
    return this.normalizeToLabelString(
      job?.loadVolumeUom
      || job?.volumeUom
      || job?.goodsConsignment?.loadVolumeUom
      || job?.goodsConsignment?.volumeUom
      || job?.bookingRequest?.loadVolumeUom
      || job?.bookingRequest?.volumeUom
      || job?.bookingRequest?.gc?.loadVolumeUom
      || job?.bookingRequest?.gc?.volumeUom
    );
  }

  private normalizeVolumeUom(uom: string | undefined): string {
    const normalized = this.normalizeToLabelString(uom).toUpperCase();
    if (!normalized) {
      return 'CFT';
    }

    if (['CFT', 'FT3', 'CUFT', 'CUBIC FEET', 'CUBIC FEET.'].includes(normalized)) {
      return 'CFT';
    }
    if (['CM', 'CBM', 'M3', 'CUM', 'CUBIC METER', 'CUBIC METERS'].includes(normalized)) {
      return 'CM';
    }
    if (['CCM', 'CM3', 'CC', 'CUBIC CENTIMETER', 'CUBIC CENTIMETERS'].includes(normalized)) {
      return 'CCM';
    }
    return 'CFT';
  }

  private convertVolumeToCft(value: number | string | undefined, uom: string | undefined): number {
    const numericValue = Number(value || 0);
    if (!Number.isFinite(numericValue)) {
      return 0;
    }

    const normalizedUom = this.normalizeVolumeUom(uom);
    switch (normalizedUom) {
      case 'CM':
        return numericValue * 35.3146667215;
      case 'CCM':
        return numericValue / 28_316.846592;
      case 'CFT':
      default:
        return numericValue;
    }
  }

  private normalizeJobToTon(job: bookingJob): bookingJob {
    const sourceUom = this.extractJobWeightUom(job) || job?.loadWeightUom || 'Ton';
    const totalWeightInTon = Number(job?.totalWeight ?? job?.bookingRequest?.totalWeight ?? 0);
    const sourceVolumeUom = this.extractJobVolumeUom(job) || job?.sourceVolumeUom || job?.loadVolumeUom || job?.volumeUom || 'CFT';
    const totalVolumeInCft = Number(job?.totalVolume ?? job?.bookingRequest?.totalVolume ?? 0);
    const from = (job?.legBehavior === 'Pickup' || job?.legBehavior === 'Pickup and Delivery') ? (job?.sourceLocation?.address || job?.from) : job?.from;
    const to = (job?.legBehavior === 'Delivery' || job?.legBehavior === 'Pickup and Delivery') ? (job?.destinationLocation?.address || job?.to) : job?.to;
    return {
      ...job,
      routeKm: job?.totalDistance ?? job?.bookingRequest?.totalDistance ?? job?.routeKm ?? 0,
      sourceWeightUom: this.normalizeWeightUom(sourceUom),
      loadWeightUom: 'Ton',
      sourceVolumeUom: this.normalizeVolumeUom(sourceVolumeUom),
      loadVolumeUom: 'CFT',
      volumeUom: 'CFT',
      from,
      to,
      totalWeight: totalWeightInTon,
      totalVolume: totalVolumeInCft
    };
  }

  onOwnershipTypeOptionSelect(option: any): void {
    if (option) {
      const selectedData = option.data || option;
      this.vehicleOwnershipType = selectedData.codeValue || '';
      this.selectedOwnershipOption = { id: selectedData.id, codeValue: selectedData.codeValue };
      this.prefillSelectionMeta = {
        ...this.prefillSelectionMeta,
        ownershipLabel: selectedData.codeValue || ''
      };
      if (selectedData.id && selectedData.codeValue) {
        this.ownershipOptions = this.ensureOption(this.ownershipOptions, selectedData.id, selectedData.codeValue);
      }
    } else {
      this.vehicleOwnershipType = '';
      this.selectedOwnershipOption = null;
      this.prefillSelectionMeta = {
        ...this.prefillSelectionMeta,
        ownershipLabel: ''
      };
    }
    this.vehicleOptions = [];
    this.driverOptions = [];
    this.routeVehicleMarker = null;
    this.selectedVehicleOption = null;
    this.hubLoadingForm.patchValue({ vehicleId: null, driverId: null, settlementId: null });
  }

  onTransportModeOptionSelect(option: any): void {
    if (option) {
      const selectedData = option.data || option;
      this.selectedTransportModeOption = { id: selectedData.id, codeValue: selectedData.codeValue };
    } else {
      this.selectedTransportModeOption = null;
    }
  }

  onOwnershipTypeFilter(event: any): void {
    this.loadownershipType(event?.filter ?? '');
  }

  private loadownershipType(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + QUICK_CODE_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'OwnershipType' }
    };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    this.commonFunctionService.searchDropdown(endpoint, payload).subscribe(
      (response: any) => {
        this.ownershipOptions = this.dedupeOptions((response?.data?.data || []).map((item: any) => ({
          label: item.codeValue,
          value: item.id,
          data: item
        })));

        const matchedOwnership = this.reconcileControlValueWithOptions('ownershipType', this.ownershipOptions);
        if (matchedOwnership) {
          this.vehicleOwnershipType = matchedOwnership.label || this.vehicleOwnershipType;
          this.selectedOwnershipOption = {
            id: matchedOwnership.value,
            codeValue: matchedOwnership.label
          };
        }
        this.ensurePrefillSelectionsInOptions();
      },
      () => { this.ownershipOptions = []; }
    );
  }


  onVehicleTypeResponse(response: any): void {
    this.vehicleTypeOptions = response.map((item: any) => ({
      ...item,
      data: structuredClone(item)
    }));
  }

  onVehicleResponse(response: any): void {
    this.vehicleOptions = (response || []).map((item: any) => ({
      ...item,
      data: structuredClone(item)
    }));
    const currentVehicleId = this.hubLoadingForm?.get('vehicleId')?.value;
    if (currentVehicleId && !this.routeVehicleMarker) {
      const found = this.vehicleOptions.find((o) =>
        o.vehicleId === currentVehicleId ||
        o.id === currentVehicleId ||
        o.value === currentVehicleId ||
        o.data?.vehicleId === currentVehicleId ||
        o.data?.id === currentVehicleId
      );
      if (found) {
        const selectedData = found.data || found;
        this.routeVehicleMarker = this.extractVehicleMarker(selectedData);
      }
    }
  }

  onVehicleTypeOptionSelect(option: any): void {
    if (option) {
      const selectedData = option.data || option;
      this.selectedVehicleType = selectedData;
      this.selectedVehicleTypeOption = structuredClone(selectedData);
      this.checkVehicleTypeCapacityUom(selectedData);
    }
  }

  onVehicleTypeChange(event: any) {
    const selectedId = event?.value;
    if (!selectedId) {
      this.selectedVehicleType = {};
      this.selectedVehicleTypeOption = null;
      return;
    }
    const found = (this.vehicleTypeOptions || []).find(v => v.id === selectedId || v.value === selectedId);
    if (found) {
      const selectedData = found.data || found;
      this.selectedVehicleType = selectedData;
      this.selectedVehicleTypeOption = structuredClone(selectedData);
      this.checkVehicleTypeCapacityUom(selectedData);
    }
  }

  private checkVehicleTypeCapacityUom(selectedData: any): void {
    if (!selectedData) {
      return;
    }
    const capacityUom =
      selectedData?.capacityUom ??
      selectedData?.data?.capacityUom ??
      selectedData?.uom ??
      selectedData?.data?.uom ??
      selectedData?.capacityUOM ??
      selectedData?.vehicleTypeData?.capacityUom;

    if (!capacityUom || String(capacityUom).trim() === '') {
      this.utilityService.showWarn(
        this.t('errorMessages.capacityUomNotDefined', 'Capacity UOM is not defined for the selected vehicle type.'),
        this.t('buttons.close', 'Close')
      );
    }
  }

  onVehicleChange(event: any): void {
    const val = event?.value;
    if (!val) {
      this.applyVehicleSelection(null);
      this.selectedVehicleOption = null;
      return;
    }
    const found = (this.vehicleOptions || []).find((o) =>
      o.vehicleId === val ||
      o.id === val ||
      o.value === val ||
      o.data?.vehicleId === val ||
      o.data?.id === val
    );
    const selectedVehicle = found?.data || found;
    if (selectedVehicle) {
      this.applyVehicleSelection(selectedVehicle);
      this.selectedVehicleOption = selectedVehicle;
    } else if (this.selectedVehicleOption && (this.selectedVehicleOption.id === val || this.selectedVehicleOption.vehicleId === val)) {
      this.applyVehicleSelection(this.selectedVehicleOption);
    }
  }

  onVehicleOptionSelect(option: any): void {
    const selectedVehicle = option?.data || option;
    this.applyVehicleSelection(selectedVehicle);
    this.selectedVehicleOption = selectedVehicle || null;
  }

  private applyVehicleSelection(selectedVehicle: any): void {
    if (!selectedVehicle) {
      this.driverOptions = [];
      this.hubLoadingForm.patchValue({ driverId: null, settlementId: null });
      this.routeVehicleMarker = null;
      return;
    }

    this.routeVehicleMarker = this.extractVehicleMarker(selectedVehicle);
    if (!this.routeVehicleMarker) {
      const vehId = selectedVehicle?.vehicleId || selectedVehicle?.id || selectedVehicle?.vehicle?.id;
      if (vehId) {
        this.fetchVehicleGPS(vehId);
      }
    }

    const driverObj = selectedVehicle?.drivers?.length && selectedVehicle?.drivers[0] || {};
    const driverId = selectedVehicle?.driverId || driverObj?.id || '';
    const driverNameCode = selectedVehicle?.driver?.nameCode || driverObj?.nameCode || '';
    this.driverOptions = driverId ? [{ label: driverNameCode, value: driverId }] : [];
    this.selectedDriverOption = driverId ? { value: driverId, label: driverNameCode } : null;
    this.hubLoadingForm.patchValue({
      driverId: driverId || null,
      settlementId: this.vehicleOwnershipType === 'Own' ? selectedVehicle?.id : null
    });

    selectedVehicle.vehicleType = selectedVehicle?.vehicle?.vehicleType || selectedVehicle?.vehicleType || null;

    if (selectedVehicle?.vehicleType) {
      const vType = selectedVehicle.vehicleType;
      this.selectedVehicleType = vType;
      this.selectedVehicleTypeOption = structuredClone(vType);
      if (vType.id) {
        this.hubLoadingForm.patchValue({ vehicleType: vType.id }, { emitEvent: false });
      }
      this.checkVehicleTypeCapacityUom(vType);
    }
  }

  private extractVehicleMarker(rawVehicle: any): DynamicMapVehicleMarker | null {
    if (!rawVehicle) {
      return null;
    }
    const vehicleObj = rawVehicle.data || rawVehicle;
    const innerVehicle = vehicleObj.vehicle || vehicleObj;

    const gpsStatusRaw =
      innerVehicle?.currentGPSStatus ||
      vehicleObj?.currentGPSStatus ||
      rawVehicle?.currentGPSStatus;

    const gpsStatus = Array.isArray(gpsStatusRaw)
      ? (gpsStatusRaw.length > 0 ? gpsStatusRaw[0] : null)
      : (gpsStatusRaw || null);

    const lat = Number(
      gpsStatus?.lat ??
      gpsStatus?.latitude ??
      innerVehicle?.lat ??
      innerVehicle?.latitude ??
      vehicleObj?.lat ??
      vehicleObj?.latitude ??
      0
    );

    const lng = Number(
      gpsStatus?.lng ??
      gpsStatus?.long ??
      gpsStatus?.longitude ??
      innerVehicle?.lng ??
      innerVehicle?.long ??
      innerVehicle?.longitude ??
      vehicleObj?.lng ??
      vehicleObj?.long ??
      vehicleObj?.longitude ??
      0
    );

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return null;
    }

    const vehicleNumber =
      gpsStatus?.vehicleNumber ||
      innerVehicle?.vehicleNumber ||
      vehicleObj?.vehicleNumber ||
      rawVehicle?.vehicleNumber ||
      this.prefillSelectionMeta?.vehicleLabel ||
      '';

    const rawAddress =
      gpsStatus?.address ||
      innerVehicle?.address ||
      vehicleObj?.address ||
      '';
    const address = rawAddress ? (rawAddress.includes('_') ? rawAddress.replace(/_/g, ' ') : rawAddress) : '';

    const time =
      gpsStatus?.trackingTime ||
      gpsStatus?.time ||
      gpsStatus?.updatedAt ||
      innerVehicle?.trackingTime ||
      innerVehicle?.gpsLastLocationTime ||
      '';

    const driverName =
      gpsStatus?.driverName ||
      innerVehicle?.driverName ||
      innerVehicle?.drivers?.[0]?.nameCode ||
      vehicleObj?.driver?.nameCode ||
      this.prefillSelectionMeta?.driverLabel ||
      '';

    const driverMobile =
      gpsStatus?.driverContact ||
      gpsStatus?.driverMobile ||
      innerVehicle?.driverContact ||
      innerVehicle?.driverMobile ||
      '';

    const speed = gpsStatus?.speed != null ? Number(gpsStatus.speed) : undefined;

    return {
      lat,
      lng,
      vehicleNumber,
      address,
      time,
      driverName,
      driverMobile,
      speed
    };
  }

  private fetchVehicleGPS(vehicleId: string): void {
    if (!vehicleId) return;
    const endpoint = `${environment.baseUrls.api}${VEHICLE_ENDPOINTS.GET_ALL}`;
    const payload = {
      filters: { id: vehicleId },
      include: {
        currentGPSStatus: true,
        vehicleType: { select: { id: true, vehicleType: true, capacity: true, capacityUom: true } }
      },
      page: 1,
      limit: 1
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe({
      next: (res: any) => {
        const vehicles = res?.data?.data || res?.data || [];
        const veh = Array.isArray(vehicles) ? vehicles[0] : vehicles;
        if (veh) {
          const marker = this.extractVehicleMarker(veh);
          if (marker) {
            this.routeVehicleMarker = marker;
          }
        }
      },
      error: () => {}
    });
  }

  onOpenBookingDialog(event: any, bookingRequest: any) {
    this.fromPage = 'BR';
    event.stopPropagation();
    this.openBookingDialog = true;
    this.selectedBookingRequest = bookingRequest;
  }

  onOpenGcDialog(event: any, row: any) {
    this.fromPage = 'CN';
    event.stopPropagation();
    this.openBookingDialog = true;
    const targetId = row?.cnId || row?.gcId || row?.id || row?.bookingRequest?.gcId;
    const bookingReq = row?.bookingRequest || row;
    this.selectedBookingRequest = { ...bookingReq, id: targetId };
  }



  closeDialog(): void {
    this.openBookingDialog = false;
    this.selectedBookingRequest = null;
  }

  onSelectAllEligible(event: any) {
    if (event && event.checked) {
      this.selectedJobs = [...this.filteredEligibleJobs]; // Select all consignments
      this.filteredEligibleJobs.forEach(item => item.selected = true); // Update individual checkbox states
    } else {
      this.selectedJobs = []; // Deselect all
      this.filteredEligibleJobs.forEach(item => item.selected = false); // Update individual checkbox states
    }
  }

  onRowClick(event: any, row: any) {
    row.selected = !row.selected;
    event.checked = row.selected;
    this.onRowSelect(event, row);
  }

  onRowSelect(event: any, row: any) {
    // event?.stopPropagation();
    // event?.preventDefault();
    if (event.checked) {
      this.selectedJobs.push(row); // Add row to selected list
    } else {
      const index = this.selectedJobs.findIndex(x => x.id === row.id);
      if (index >= 0) {
        this.selectedJobs.splice(index, 1); // Remove row from selected list
      }
    }
    if (this.selectedJobs.length === this.filteredEligibleJobs.length) {
      this.onSelectAllEligible({ checked: true });
    } else {
      this.selectedJobs = [...this.selectedJobs];
      this.filteredEligibleJobs = [...this.filteredEligibleJobs];
    }
  }
  // Handles select all/deselect all from header checkbox in scanned consignment table

  onSelectAllScanned(event: any) {
    if (event && event.checked) {
      this.selectedPlannedJobs = [...this.plannedJobs]; // Select all consignments
      this.plannedJobs.forEach(item => item.selected = true); // Update individual checkbox states
    } else {
      this.selectedPlannedJobs = []; // Deselect all
      this.plannedJobs.forEach(item => item.selected = false); // Update individual checkbox states
    }
  }

  onRowClickScanned(event: any, row: any) {
    row.selected = !row.selected;
    event.checked = row.selected;
    this.onRowSelectScanned(event, row);
  }

  onRowSelectScanned(event: any, row: any) {
    // event?.stopPropagation();
    // event?.preventDefault();
    if (event.checked) {
      this.selectedPlannedJobs.push(row); // Add row to selected list
    } else {
      const index = this.selectedPlannedJobs.findIndex(x => x.id === row.id);
      if (index >= 0) {
        this.selectedPlannedJobs.splice(index, 1); // Remove row from selected list
      }
    }
    if (this.selectedPlannedJobs.length === this.plannedJobs.length) {
      this.onSelectAllScanned({ checked: true });
    } else {
      this.selectedPlannedJobs = [...this.selectedPlannedJobs];
      this.plannedJobs = [...this.plannedJobs];
    }
  }

  ngOnInit(): void {
    this.selectedBranch = localStorage['selectedBranch'] || '';
    this.selectedBranchId = localStorage['selectBranchId'] || '';
    this.userCompany = JSON.parse(localStorage['loginInfo'] || '[]')?.userData?.userCompany || [];
    this.selectedBranchObject = this.getBranchById(this.userCompany, this.selectedBranchId || '');
    // const label=this.selectedBranchObject?.city?.serviceOffice?.name || this.selectedBranchObject?.branchName || this.selectedBranch || '';

    // if(label){
    //   this.locationOptions = [
    //     { label: label, value: label},
    //   ];
    // }    

    this.hubLoadingForm = this.fb.group({
      mode: ['Road', [Validators.required]],
      from: [null, [Validators.required]],
      legBehavior: [null, [Validators.required]],
      to: [''],
      destination: [null, [Validators.required]],
      vehicleType: [''],
      ownershipType: [null],
      vehicleId: [null],
      driverId: [null],
      settlementId: [null],
      tripPlanStartDate: [new Date(), [Validators.required]]
    });
    this.filterForm = this.fb.group({
      jobName: [''],
      br: [''],
      cn: [''],
      customer: [''],
      consignee: ['']
    });
    this.plannedJobs = [];
    this.filteredEligibleJobs = [...this.eligibleJobs];
    this.selectedJobs = [];
    this.initializeNavigationContext();
    this.initializeInitialJobsAndFilters();
    this.initializeOptions();
  }

  private getUniqueLegBehaviors(data: any[]): string[] {
    return [...new Set(data.map(item => item.legBehavior).filter(Boolean))];
  }

  private initializeInitialJobsAndFilters(): void {
    if (this.initialFilters) {
      const modeVal = this.initialFilters.mode || this.hubLoadingForm.get('mode')?.value || 'Road';
      const sourceVal = this.normalizeToLabelString(this.initialFilters.source || this.initialFilters.from || '');
      const destVal = this.normalizeToLabelString(this.initialFilters.destination || '');
      const legBehaviour = this.getUniqueLegBehaviors(this.initialJobs || []);
      const legBehaviorVal = Array.isArray(this.initialFilters.legBehavior)
        ? this.initialFilters.legBehavior
        : (this.initialFilters.legBehavior ? [this.initialFilters.legBehavior] : legBehaviour);

      this.hubLoadingForm.patchValue({
        mode: modeVal,
        from: sourceVal || null,
        destination: destVal || null,
        legBehavior: legBehaviorVal
      }, { emitEvent: false });

      if (sourceVal) {
        this.selectedFrom = sourceVal;
        this.locationOptions = this.ensureOption(this.locationOptions, sourceVal, sourceVal);
        this.selectedSourceObject = {
          branchName: sourceVal,
          label: sourceVal,
          latitude: this.source.lat,
          longitude: this.source.lng
        };
      }
      if (destVal) {
        this.selectedTo = destVal;
        this.destinationOptions = this.ensureOption(this.destinationOptions, destVal, destVal);
        this.selectedDestinationObject = {
          branchName: destVal,
          label: destVal,
          latitude: this.destination.lat,
          longitude: this.destination.lng
        };
      }
      if (modeVal) {
        this.selectedMode = modeVal;
        this.selectedTransportModeOption = { codeValue: modeVal };
      }

      this.prefillSelectionMeta = {
        ...this.prefillSelectionMeta,
        sourceLabel: sourceVal,
        destinationLabel: destVal
      };
    }

    if (Array.isArray(this.initialJobs) && this.initialJobs.length > 0) {
      this.plannedJobs = this.initialJobs.map((job: any) => this.normalizeJobToTon({
        ...job,
        id: job?.id || job?.bookingJobId || job?.jobId,
        selected: false,
        jobName: job?.jobName || job?.bookingJob?.jobName || job?.bookingRequest?.jobName || '-',
        mode: job?.mode || this.selectedMode || 'Road',
        to: job?.to || job?.destination || this.selectedTo || '-',
        legBehavior: job?.legBehavior || []
      }));
      this.selectedPlannedJobs = [];
      this.focusedTable = 'planned';
      this.tableViewMode = 'focus';

      // If source and destination coordinates weren't set yet, attempt to infer from planned jobs
      if (!this.source.lat && !this.source.lng && this.plannedJobs.length > 0) {
        const firstJob: any = this.plannedJobs[0];
        const lat = Number(firstJob?.pickupLatitude ?? firstJob?.sourceLat ?? firstJob?.sourceLatitude ?? firstJob?.lat ?? 0);
        const lng = Number(firstJob?.pickupLongitude ?? firstJob?.sourceLng ?? firstJob?.sourceLongitude ?? firstJob?.lng ?? 0);
        if (lat && lng) {
          this.source = { lat, lng };
          if (this.selectedSourceObject) {
            this.selectedSourceObject.latitude = lat;
            this.selectedSourceObject.longitude = lng;
          }
        }
      }

      this.rebuildRoutePlan();
    }
  }

  private initializeNavigationContext(): void {
    const nav = this.route.getCurrentNavigation();
    const navState: any = nav?.extras?.state || window.history.state || {};
    const navInfo: any = navState?.['info'] || nav?.extras?.info || {};
    const initialValue = navInfo?.initialValue || {};
    this.editTripId = navInfo?.tripId || initialValue?.id || navState?.tripId || '';
    this.isEditMode = !!this.editTripId;

    if (this.isEditMode) {
      this.prefillFromTripDetails(this.editTripId);
    } else {
      if (!this.hubLoadingForm.get('tripPlanStartDate')?.value) {
        this.hubLoadingForm.patchValue({ tripPlanStartDate: new Date() }, { emitEvent: false });
      }
    }
  }

  private prefillFromTripDetails(tripId: string): void {
    const endpoint = `${environment.baseUrls.api}${TRIP_ENDPOINTS.GET_DETAIL}/${tripId}`;
    const payload = {
      include: {
        ownershipType: { select: { id: true, codeValue: true } },
        vehicleType: { select: { id: true, vehicleType: true, capacity: true, capacityUom: true } },
        vehicle: { select: { id: true, vehicleNumber: true, currentGPSStatus: true } },
        driver: { select: { id: true, nameCode: true } },
        bookingJobs: true,
        routeSegment: true
      }
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe({
      next: (res: any) => {
        const tripData = res?.data?.data || res?.data || {};
        if (!tripData || Object.keys(tripData).length === 0) {
          this.utilityService.showWarn(this.t('errorMessages.unableToPrefillTripDetails', 'Unable to prefill trip details'));
          return;
        }
        this.patchTripPlanningForm(tripData);
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.loadTripDetailsForEditFailed', 'Failed to load trip details for edit'));
      }
    });
  }

  private patchTripPlanningForm(tripData: any): void {
    if (tripData?.tripNumber) {
      this.tripNumber = tripData.tripNumber;
    }
    if (tripData.routeSegment?.length) {
      const firstSegment = tripData.routeSegment[0];
      this.source = {
        lat: Number(firstSegment?.lat ?? firstSegment?.latitude ?? 0),
        lng: Number(firstSegment?.lng ?? firstSegment?.longitude ?? 0)
      };
      // Seed selectedSourceObject from the first routeSegment so getBoundaryPoint
      // can resolve coordinates even when locationOptions have no lat/lng data.
      this.selectedSourceObject = {
        label: this.normalizeToLabelString(firstSegment?.location ?? tripData?.source ?? tripData?.from),
        latitude: this.source.lat,
        longitude: this.source.lng
      };
      const lastSegment = tripData.routeSegment[tripData.routeSegment.length - 1];
      this.destination = {
        lat: Number(lastSegment?.lat ?? lastSegment?.latitude ?? 0),
        lng: Number(lastSegment?.lng ?? lastSegment?.longitude ?? 0)
      };
      // Seed selectedDestinationObject from the last routeSegment.
      this.selectedDestinationObject = {
        label: this.normalizeToLabelString(lastSegment?.location ?? tripData?.destination),
        latitude: this.destination.lat,
        longitude: this.destination.lng
      };
    };
    const ownershipRaw = tripData?.ownershipType;
    const ownershipFallbackRaw = tripData?.ownershipTypeId;
    const sourceValue = this.normalizeToLabelString(tripData?.source || tripData?.from);
    const destinationValue = this.normalizeToLabelString(tripData?.destination);
    const legBehaviorValue = Array.isArray(tripData?.legBehavior)
      ? tripData.legBehavior
      : (tripData?.legBehavior ? [tripData.legBehavior] : []);
    const viaValue = this.normalizeToLabelArray(tripData?.via);
    const ownershipLabel = this.normalizeToLabelString(
      ownershipRaw?.codeValue || ownershipRaw?.label || ownershipRaw
    );
    const ownershipValue =
      (ownershipRaw && typeof ownershipRaw === 'object'
        ? (ownershipRaw?.id || ownershipRaw?.value || ownershipRaw?.codeValue)
        : ownershipRaw) ||
      ownershipFallbackRaw ||
      null;
    const vehicleTypeData = typeof tripData?.vehicleType === 'object' ? tripData.vehicleType : null;
    const vehicleTypeLabel = this.normalizeToLabelString(vehicleTypeData?.vehicleType || tripData?.vehicleType);
    const vehicleTypeValue =
      tripData?.vehicleTypeId ||
      vehicleTypeData?.id ||
      vehicleTypeLabel ||
      null;

    if (vehicleTypeData) {
      this.selectedVehicleType = {
        ...vehicleTypeData,
        capacity: vehicleTypeData.capacity,
        capacityUom: vehicleTypeData.capacityUom
      };
      this.selectedVehicleTypeOption = structuredClone(this.selectedVehicleType);
    } else if (vehicleTypeValue) {
      this.selectedVehicleTypeOption = { id: vehicleTypeValue, vehicleType: vehicleTypeLabel };
    }
    const vehicleLabel = this.normalizeToLabelString(tripData?.vehicle?.vehicleNumber || tripData?.vehicleNumber);
    const vehicleValue = tripData?.vehicleId || tripData?.vehicle?.id || vehicleLabel || null;
    const driverLabel = this.normalizeToLabelString(tripData?.driver?.nameCode || tripData?.driverName);
    const driverValue = tripData?.driverId || tripData?.driver?.id || driverLabel || null;

    this.prefillSelectionMeta = {
      sourceLabel: sourceValue,
      destinationLabel: destinationValue,
      viaLabels: viaValue,
      ownershipLabel,
      vehicleTypeLabel,
      vehicleLabel,
      driverLabel
    };

    this.vehicleOwnershipType = ownershipLabel || this.vehicleOwnershipType;

    this.selectedOwnershipOption = ownershipValue ? { id: ownershipValue, codeValue: ownershipLabel } : null;
    const prefillMode = tripData?.transportMode || tripData?.mode;
    this.selectedTransportModeOption = prefillMode ? { codeValue: prefillMode } : null;
    this.selectedVehicleTypeOption = vehicleTypeValue ? { id: vehicleTypeValue, vehicleType: vehicleTypeLabel } : null;
    const vehObj = typeof tripData?.vehicle === 'object' ? tripData.vehicle : null;
    const marker = this.extractVehicleMarker(vehObj || tripData);
    if (marker) {
      this.routeVehicleMarker = marker;
    } else if (vehicleValue) {
      this.fetchVehicleGPS(vehicleValue);
    }

    if (vehicleValue) {
      const vVal = vehicleValue;
      const vNum = vehicleLabel;
      this.selectedVehicleOption = {
        id: vVal,
        vehicleId: vVal,
        vehicleNumber: vNum,
        vehicle: {
          id: vVal,
          vehicleNumber: vNum,
          ...(vehObj || {})
        },
        ...(vehObj || {})
      };
    } else {
      this.selectedVehicleOption = null;
    }
    this.selectedDriverOption = driverValue ? { value: driverValue, label: driverLabel } : null;

    const tripPlanStartDateVal = tripData?.tripPlanStartDate
      ? new Date(tripData.tripPlanStartDate)
      : (tripData?.plannedStartDate ? new Date(tripData.plannedStartDate) : null);
    const resolvedTripPlanStartDate = tripPlanStartDateVal && !isNaN(tripPlanStartDateVal.getTime())
      ? tripPlanStartDateVal
      : new Date();

    this.hubLoadingForm.patchValue({
      mode: tripData?.transportMode || tripData?.mode || null,
      from: sourceValue || null,
      destination: destinationValue || null,
      to: viaValue,
      legBehavior: legBehaviorValue,
      vehicleType: vehicleTypeValue,
      ownershipType: ownershipValue,
      vehicleId: vehicleValue,
      driverId: driverValue,
      settlementId: tripData?.tripSheetId || null,
      tripPlanStartDate: resolvedTripPlanStartDate
    }, { emitEvent: false });

    this.ensurePrefillSelectionsInOptions();

    this.selectedMode = this.hubLoadingForm.get('mode')?.value || '';
    this.selectedFrom = this.hubLoadingForm.get('from')?.value || '';
    this.selectedTo = this.hubLoadingForm.get('destination')?.value || '';
    this.enforceViaSelectionConstraints();
    this.updateViaOptionState();

    const existingJobs = tripData?.bookingJobs || tripData?.jobs || tripData?.tripJobs || [];
    if (Array.isArray(existingJobs) && existingJobs.length > 0) {
      this.plannedJobs = existingJobs.map((job: any) => this.normalizeJobToTon({
        ...job,
        id: job?.id || job?.bookingJobId || job?.jobId,
        selected: false,
        jobName: job?.jobName || job?.bookingJob?.jobName || job?.bookingRequest?.jobName || '-',
        mode: job?.mode || tripData?.transportMode || '-',
        to: job?.to || job?.destination || this.selectedTo || '-',
        legBehavior: job?.legBehavior || tripData?.legBehavior || []
      }));
      this.selectedPlannedJobs = [];
      this.focusedTable = 'planned';
      this.tableViewMode = 'focus';
      if (!this.prefillSavedRoutePlan(tripData)) {
        this.rebuildRoutePlan();
      }
    } else {
      this.prefillSavedRoutePlan(tripData);
    }
  }

  private prefillSavedRoutePlan(tripData: any): boolean {
    const routeSegments = Array.isArray(tripData?.routeSegment) ? tripData.routeSegment : [];
    const savedRouteKm = Number(tripData?.routeKm);
    const savedEtaSeconds = this.resolveEtaSeconds(
      tripData?.routeEtaSeconds
      ?? tripData?.etaSeconds
      ?? tripData?.eta
      ?? tripData?.routeEta
      ?? tripData?.estimatedDuration
    );

    if (!routeSegments.length) {
      if (Number.isFinite(savedRouteKm) && savedRouteKm >= 0) {
        this.routeKm = Math.round(savedRouteKm * 100) / 100;
      }
      this.routeEtaSeconds = savedEtaSeconds;
      return false;
    }

    const savedPath = routeSegments
      .map((segment: any, index: number) => ({
        ...segment,
        sequence: Number(segment?.sequence ?? index + 1)
      }))
      .sort((a: any, b: any) => a.sequence - b.sequence)
      .map((segment: any): RouteLocationPoint => ({
        location: this.normalizeToLabelString(segment?.location),
        lat: Number(segment?.lat ?? segment?.latitude),
        lng: Number(segment?.lng ?? segment?.longitude),
        pickupWeight: Number(segment?.pickupWeight || 0),
        deliveryWeight: Number(segment?.deliveryWeight || 0),
        distance: Number(segment?.distance || 0), // in meters
        duration: Number(segment?.duration || 0), // in seconds
        loadCns: this.normalizeCnList(segment?.loadCns),
        unloadCns: this.normalizeCnList(segment?.unloadCns)
      }));

    this.setRoutePathAndSegments(savedPath);
    this.routeKm = Number.isFinite(savedRouteKm) && savedRouteKm >= 0
      ? Math.round(savedRouteKm * 100) / 100
      : this.calculateStraightLineKm(this.routePath);
    this.routeEtaSeconds = savedEtaSeconds;
    this.hasOptimizedRoute = this.routeSegments.length > 0;
    this.isRouteLoading = false;
    this.routeSegmentCollapsed = false;
    return this.routeSegments.length > 0;
  }

  private normalizeToLabelString(value: any): string {
    if (typeof value === 'string') {
      return value.trim();
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value).trim();
    }
    if (!value || typeof value !== 'object') {
      return '';
    }
    return String(
      value?.label ||
      value?.value ||
      value?.branchName ||
      value?.nameCode ||
      value?.name ||
      value?.codeValue ||
      ''
    ).trim();
  }

  private normalizeToLabelArray(value: any): string[] {
    if (Array.isArray(value)) {
      return Array.from(new Set(value.map((entry) => this.normalizeToLabelString(entry)).filter(Boolean)));
    }
    if (typeof value === 'string') {
      return Array.from(new Set(value.split(',').map((entry) => entry.trim()).filter(Boolean)));
    }
    if (!value) {
      return [];
    }
    const oneValue = this.normalizeToLabelString(value);
    return oneValue ? [oneValue] : [];
  }

  private ensureOption(options: any[], value: any, label: string): any[] {
    if (!value) {
      return this.dedupeOptions(options || []);
    }
    const normalizedValue = this.normalizeOptionToken(value);
    const normalizedLabel = this.normalizeOptionToken(label);
    const optionList = this.dedupeOptions(options || []);
    const exists = optionList.some((option: any) => {
      const optionValue = this.normalizeOptionToken(option?.value);
      const optionLabel = this.normalizeOptionToken(option?.label);
      return !!(
        (normalizedValue && (optionValue === normalizedValue || optionLabel === normalizedValue)) ||
        (normalizedLabel && (optionValue === normalizedLabel || optionLabel === normalizedLabel))
      );
    });
    if (exists) {
      return optionList;
    }
    return this.dedupeOptions([
      ...optionList,
      { label: label || String(value), value, __prefillFallback: true }
    ]);
  }

  private normalizeOptionToken(value: any): string {
    if (value === null || value === undefined) {
      return '';
    }
    return String(value).trim().toLowerCase();
  }

  private hasOptionIdentity(option: any): boolean {
    return !!this.normalizeOptionToken(option?.value) || !!this.normalizeOptionToken(option?.label);
  }

  private isSameOption(a: any, b: any): boolean {
    const aValue = this.normalizeOptionToken(a?.value);
    const aLabel = this.normalizeOptionToken(a?.label);
    const bValue = this.normalizeOptionToken(b?.value);
    const bLabel = this.normalizeOptionToken(b?.label);
    if (!aValue && !aLabel) {
      return false;
    }
    return !!(
      (aValue && (aValue === bValue || aValue === bLabel)) ||
      (aLabel && (aLabel === bValue || aLabel === bLabel))
    );
  }

  private optionQuality(option: any): number {
    const valueToken = this.normalizeOptionToken(option?.value);
    const labelToken = this.normalizeOptionToken(option?.label);
    const hasDistinctValue = !!valueToken && !!labelToken && valueToken !== labelToken;
    const isFallback = !!option?.__prefillFallback;
    return (hasDistinctValue ? 2 : 0) + (isFallback ? 0 : 1);
  }

  private dedupeOptions(options: any[]): any[] {
    const deduped: any[] = [];
    for (const rawOption of options || []) {
      const option = {
        ...rawOption,
        label: this.normalizeToLabelString(rawOption?.label || rawOption?.value),
        value: rawOption?.value ?? rawOption?.label
      };
      if (!this.hasOptionIdentity(option)) {
        continue;
      }
      const existingIndex = deduped.findIndex((existing) => this.isSameOption(existing, option));
      if (existingIndex === -1) {
        deduped.push(option);
        continue;
      }
      if (this.optionQuality(option) > this.optionQuality(deduped[existingIndex])) {
        deduped[existingIndex] = option;
      }
    }
    return deduped.map(({ __prefillFallback, ...option }) => option);
  }

  private reconcileControlValueWithOptions(controlName: string, options: any[]): any | null {
    const control = this.hubLoadingForm?.get(controlName);
    const currentValue = control?.value;
    if (!control || currentValue === null || currentValue === undefined || currentValue === '') {
      return null;
    }
    const currentToken = this.normalizeOptionToken(currentValue);
    const matchedOption = (options || []).find((option: any) => {
      const optionValue = this.normalizeOptionToken(option?.value);
      const optionLabel = this.normalizeOptionToken(option?.label);
      return currentToken === optionValue || currentToken === optionLabel;
    });
    if (!matchedOption) {
      return null;
    }
    if (matchedOption.value !== currentValue) {
      control.patchValue(matchedOption.value, { emitEvent: false });
    }
    return matchedOption;
  }

  private ensurePrefillSelectionsInOptions(): void {
    const sourceValue = this.hubLoadingForm?.get('from')?.value;
    const destinationValue = this.hubLoadingForm?.get('destination')?.value;
    const viaValues: string[] = this.hubLoadingForm?.get('to')?.value || [];
    const vehicleTypeValue = this.hubLoadingForm?.get('vehicleType')?.value;
    const ownershipValue = this.hubLoadingForm?.get('ownershipType')?.value;
    const vehicleValue = this.hubLoadingForm?.get('vehicleId')?.value;
    const driverValue = this.hubLoadingForm?.get('driverId')?.value;

    this.locationOptions = this.ensureOption(this.locationOptions, sourceValue, this.prefillSelectionMeta.sourceLabel || String(sourceValue || ''));
    this.destinationOptions = this.ensureOption(this.destinationOptions, destinationValue, this.prefillSelectionMeta.destinationLabel || String(destinationValue || ''));

    (viaValues || []).forEach((via) => {
      this.viaOptions = this.ensureOption(this.viaOptions, via, via);
    });

    this.vehicleTypeOptions = this.ensureOption(
      this.vehicleTypeOptions,
      vehicleTypeValue,
      this.prefillSelectionMeta.vehicleTypeLabel || String(vehicleTypeValue || '')
    );

    const resolvedOwnershipLabel =
      this.prefillSelectionMeta.ownershipLabel ||
      this.selectedOwnershipOption?.codeValue ||
      '';

    if (ownershipValue && resolvedOwnershipLabel) {
      this.ownershipOptions = this.ensureOption(
        this.ownershipOptions,
        ownershipValue,
        resolvedOwnershipLabel
      );
    }

    this.vehicleOptions = this.ensureOption(
      this.vehicleOptions,
      vehicleValue,
      this.prefillSelectionMeta.vehicleLabel || String(vehicleValue || '')
    );

    this.driverOptions = this.ensureOption(
      this.driverOptions,
      driverValue,
      this.prefillSelectionMeta.driverLabel || String(driverValue || '')
    );

    const matchedVehicleType = this.reconcileControlValueWithOptions('vehicleType', this.vehicleTypeOptions);
    if (matchedVehicleType) {
      const vData = matchedVehicleType.data || matchedVehicleType;
      this.selectedVehicleType = {
        ...this.selectedVehicleType,
        ...vData,
        capacity: vData?.capacity ?? this.selectedVehicleType?.capacity,
        capacityUom: vData?.capacityUom ?? this.selectedVehicleType?.capacityUom
      };
      this.selectedVehicleTypeOption = structuredClone(this.selectedVehicleType);
    }
    const matchedOwnership = this.reconcileControlValueWithOptions('ownershipType', this.ownershipOptions);
    if (matchedOwnership && matchedOwnership.label && String(matchedOwnership.label) !== String(matchedOwnership.value)) {
      this.vehicleOwnershipType = matchedOwnership.label || this.vehicleOwnershipType;
      this.selectedOwnershipOption = {
        id: matchedOwnership.value,
        codeValue: matchedOwnership.label
      };
    }
    const matchedVehicle = this.reconcileControlValueWithOptions('vehicleId', this.vehicleOptions);
    if (matchedVehicle) {
      const vehicleData = matchedVehicle.data || matchedVehicle;
      const vVal = vehicleData?.value || vehicleData?.id || null;
      const vNum = vehicleData?.label || vehicleData?.vehicleNumber || null;
      this.selectedVehicleOption = vVal ? {
        id: vVal,
        vehicleId: vVal,
        vehicleNumber: vNum,
        vehicle: {
          id: vVal,
          vehicleNumber: vNum,
          ...(vehicleData?.vehicle || {})
        },
        ...(vehicleData || {})
      } : null;
      if (!this.routeVehicleMarker) {
        this.routeVehicleMarker = this.extractVehicleMarker(vehicleData);
      }
    }
    const matchedDriver = this.reconcileControlValueWithOptions('driverId', this.driverOptions);
    if (matchedDriver) {
      this.selectedDriverOption = matchedDriver;
    }
  }


  initializeOptions(): void {
    // Dropdowns manage their own API calls via app-lazy-dropdown.
    // Via is a p-multiselect so load its branch options here.
    this.loadBranchOptions('', 'via');
  }

  clearFilters(): void {
    this.searchText = '';
    this.filterForm.reset();
    ['jobName', 'br', 'cn', 'customer', 'consignee'].forEach(field => this.filterForm.get(field)?.reset());
  }

  clearFormFilters(): void {
    this.searchText = '';
    this.filterForm.reset();
    this.eligibleJobs = [];
    this.filteredEligibleJobs = [];
    this.tableViewMode = 'focus';
    this.focusedTable = this.plannedJobs.length ? 'planned' : 'eligible';
    this.expandedTable = null;
  }

  clearPlanning(): void {
    this.hubLoadingForm.reset({
      mode: 'Road',
      from: null,
      legBehavior: null,
      to: [],
      destination: null,
      vehicleType: '',
      ownershipType: null,
      vehicleId: null,
      driverId: null,
      settlementId: null,
      tripPlanStartDate: new Date()
    });
    this.filterForm.reset();
    this.searchText = '';
    this.selectedMode = 'Road';
    this.selectedFrom = '';
    this.selectedTo = '';
    this.clearRouteState();
    this.routeVehicleMarker = null;
    this.selectedVehicleType = {};
    this.vehicleOwnershipType = '';
    this.vehicleOptions = [];
    this.driverOptions = [];
    this.selectedOwnershipOption = null;
    this.selectedTransportModeOption = null;
    this.selectedVehicleTypeOption = null;
    this.selectedVehicleOption = null;
    this.selectedDriverOption = null;
    this.eligibleJobs = [];
    this.filteredEligibleJobs = [];
    this.plannedJobs = [];
    this.selectedJobs = [];
    this.selectedPlannedJobs = [];
    this.expandedTable = null;
    this.tableViewMode = 'focus';
    this.focusedTable = 'eligible';
  }

  openAdvancedFilters(): void {
    this.isAdvancedFilterVisible = true;
    if (!this.brOptions || this.brOptions.length === 0) {
      this.loadBr();
    }
    if (!this.cnOptions || this.cnOptions.length === 0) {
      this.loadCn();
    }
  }

  applyAdvancedFilters(): void {
    if (!this.canSearchTransportationJobs) {
      return;
    }
    this.isAdvancedFilterVisible = false;
    this.getTransportationJobs(this.getSearchPayload());
  }

  get canSearchTransportationJobs(): boolean {
    const mode = this.hubLoadingForm?.get('mode')?.value;
    const from = this.hubLoadingForm?.get('from')?.value;
    const destination = this.hubLoadingForm?.get('destination')?.value;
    const legBehavior = this.hubLoadingForm?.get('legBehavior')?.value;
    const hasLegBehavior = Array.isArray(legBehavior)
      ? legBehavior.length > 0
      : !!legBehavior;

    return !!(mode && from && destination && hasLegBehavior);
  }

  triggerTransportationSearch(): void {
    if (!this.canSearchTransportationJobs) {
      return;
    }
    this.getTransportationJobs(this.getSearchPayload());
  }

  setTableViewMode(mode: 'focus' | 'side'): void {
    this.tableViewMode = mode;
    if (mode === 'focus') {
      this.expandedTable = null;
      this.focusedTable = this.plannedJobs.length ? 'planned' : 'eligible';
    }
  }

  toggleTableExpansion(table: 'eligible' | 'planned'): void {
    this.expandedTable = this.expandedTable === table ? null : table;
  }

  getTablePanelClass(table: 'eligible' | 'planned'): string {
    if (this.tableViewMode === 'focus') {
      return this.focusedTable === table
        ? 'trip-table-panel trip-table-panel--full'
        : 'trip-table-panel trip-table-panel--focus-hidden';
    }
    if (!this.expandedTable) {
      return 'trip-table-panel trip-table-panel--balanced';
    }
    return this.expandedTable === table
      ? 'trip-table-panel trip-table-panel--expanded'
      : 'trip-table-panel trip-table-panel--hidden';
  }

  getSearchPayload(): any {
    const viaValues: string[] = this.hubLoadingForm.get('to')?.value || [];
    return {
      ...this.filterForm.value,
      mode: this.hubLoadingForm.get('mode')?.value,
      from: this.hubLoadingForm.get('from')?.value,
      to: this.hubLoadingForm.get('destination')?.value,
      via: viaValues.length ? viaValues : undefined,
      legBehavior: this.hubLoadingForm.get('legBehavior')?.value
    };
  }

  onCnFilter(event: any): void {
    this.loadCn(event?.filter ?? '');
  }

  private loadCn(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + GN.GET_ALL;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'gcNumber',
      sortOrder: 'asc',
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    if (searchTerm) {
      payload.filters = { gcNumber: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.cnOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.gcNumber,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.cnOptions = [];
      });
  }

  onBrFilter(event: any): void {
    this.loadBr(event?.filter ?? '');
  }

  private loadBr(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'bookingNo',
      sortOrder: 'asc',
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    if (searchTerm) {
      payload.filters = { bookingNo: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.brOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.bookingNo,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.brOptions = [];
      });
  }


  onCustomerFilter(event: any): void {
    this.loadCustomer(event?.filter ?? '');
  }

  private loadCustomer(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + CUSTOMER_ENDPOINTS.GET_ALL; // Adjust if needed
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      include: { country: { select: { id: true, name: true, code: true } } },
    };
    if (searchTerm) {
      payload.filters = { name: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'name', payload)
      .subscribe((response: any) => {
        this.customerOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        console.error('Error loading customers:', error);
        this.customerOptions = [];
      });
  }

  onConsigneeFilter(event: any): void {
    this.loadConsignorConsignee(event?.filter ?? '');
  }

  private loadConsignorConsignee(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + CONSIGNOR_CONSIGNEE_ENDPOINTS.GET_ALL;
    const payload: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, name: { contains: searchTerm } };
    }
    payload.include = {
      state: { select: { name: true } },
      city: { select: { name: true } },
      postalCode: { select: { code: true } }
    }

    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'name', payload)
      .subscribe((response: any) => {
        this.consigneeOptions = (response?.data?.data || []).map((item: any) => ({
          label: item?.nameCode || item?.contactPerson || 'Unknown',
          value: item?.id,
          data: item
        }));

      }, (error: any) => {
        this.consigneeOptions = [];
      });
  }

  onGhuFilter(event: any): void {
    this.loadGhu(event?.filter ?? '');
  }

  loadGhu(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + GHU_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
    if (searchTerm) {
      payload.filters = { "ghuCode.itemName": { contains: searchTerm } };
    }
    payload.include = {
      ghuCode: { select: { itemName: true, serialNumber: true } }
    };
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, '', payload)
      .subscribe((response: any) => {
        this.ghuOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.ghuOptions = [];
      });
  }

  onLocationFilter(event: any): void {
    this.loadBranchOptions(event?.filter ?? '', 'location');
  }

  onDestinationFilter(event: any): void {
    this.loadBranchOptions(event?.filter ?? '', 'destination');
  }

  onViaFilter(event: any): void {
    this.loadBranchOptions(event?.filter ?? '', 'via');
  }

  onModeChange(event: any): void {
    this.selectedMode = event.value;
  }

  onSourceChange(event: any): void {
    // Update the display label and via constraints.
    // NOTE: rebuildRoutePlan is NOT called here because valueChange fires BEFORE
    // optionSelect in app-lazy-dropdown, so coordinates are not yet updated at this point.
    // rebuildRoutePlan is called in onSourceOptionSelect() after coordinates are stored.
    this.selectedFrom = event.value || '';
    this.enforceViaSelectionConstraints();
    this.updateViaOptionState();
  }

  onDestinationChange(event: any): void {
    // Same as onSourceChange — do NOT call rebuildRoutePlan here.
    // rebuildRoutePlan is called in onDestinationOptionSelect() after coordinates are stored.
    this.selectedTo = event.value || '';
    this.enforceViaSelectionConstraints();
    this.updateViaOptionState();
  }

  /**
   * Called by app-lazy-dropdown's (optionSelect) event which emits the full raw
   * API record — including latitude/longitude — at the moment the user selects.
   * optionSelect fires AFTER valueChange, so this is the right place to store
   * coordinates and then trigger rebuildRoutePlan.
   */
  onSourceOptionSelect(option: any): void {
    if (!option) {
      this.selectedSourceObject = null;
      this.source = { lat: 0, lng: 0 };
      // User cleared the source — rebuild (will clear route state).
      this.rebuildRoutePlan();
      return;
    }
    this.selectedSourceObject = option;
    this.source = {
      lat: Number(option?.latitude ?? option?.lat ?? 0),
      lng: Number(option?.longitude ?? option?.lng ?? 0)
    };
    // Rebuild AFTER coordinates are stored.
    this.rebuildRoutePlan();
  }

  /**
   * Called by app-lazy-dropdown's (optionSelect) event for the destination dropdown.
   */
  onDestinationOptionSelect(option: any): void {
    if (!option) {
      this.selectedDestinationObject = null;
      this.destination = { lat: 0, lng: 0 };
      // User cleared the destination — rebuild (will clear route state).
      this.rebuildRoutePlan();
      return;
    }
    this.selectedDestinationObject = option;
    this.destination = {
      lat: Number(option?.latitude ?? option?.lat ?? 0),
      lng: Number(option?.longitude ?? option?.lng ?? 0)
    };
    // Rebuild AFTER coordinates are stored.
    this.rebuildRoutePlan();
  }

  onViaChange(event: any): void {
    const selectedVia = event?.value || [];
    this.hubLoadingForm.patchValue({ to: selectedVia }, { emitEvent: false });
    this.enforceViaSelectionConstraints(true);
  }

  private enforceViaSelectionConstraints(showWarn: boolean = false): void {
    const from = this.hubLoadingForm.get('from')?.value;
    const destination = this.hubLoadingForm.get('destination')?.value;
    const selectedVia: string[] = this.hubLoadingForm.get('to')?.value || [];

    const sanitizedVia = selectedVia.filter((via) => via && via !== from && via !== destination);
    if (sanitizedVia.length !== selectedVia.length) {
      this.hubLoadingForm.patchValue({ to: sanitizedVia }, { emitEvent: false });
      if (showWarn) {
        this.utilityService.showWarn(this.t('errorMessages.sourceDestinationNotAllowedInVia', 'Source and Destination cannot be selected in Via'), this.t('buttons.close', 'Close'));
      }
    }
  }

  private updateViaOptionState(): void {
    const from = this.hubLoadingForm.get('from')?.value;
    const destination = this.hubLoadingForm.get('destination')?.value;
    this.viaOptions = (this.viaOptions || []).map((option) => ({
      ...option,
      disabled: !!option?.value && (option.value === from || option.value === destination)
    }));
  }

  private loadBranchOptions(searchTerm: string = '', type: 'location' | 'destination' | 'via' | '' = ''): void {
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) {
      payload.filters = { nameCode: { contains: searchTerm } };
    }

    this.adminService.getLocation(payload).subscribe((response: any) => {
      const options = this.dedupeOptions((response?.data?.data || []).map((branch: any) => ({
        label: branch.branchName || branch.nameCode || `${branch.branchName || ''} ${branch.branchCode || ''}`.trim(),
        value: branch.branchName || branch.nameCode || '',
        data: branch
      })));
      if (type === 'location') {
        this.locationOptions = options;
        const sourceValue = this.hubLoadingForm?.get('from')?.value;
        this.locationOptions = this.ensureOption(
          this.locationOptions,
          sourceValue,
          this.prefillSelectionMeta.sourceLabel || String(sourceValue || '')
        );
      } else if (type === 'destination') {
        this.destinationOptions = options;
        const destinationValue = this.hubLoadingForm?.get('destination')?.value;
        this.destinationOptions = this.ensureOption(
          this.destinationOptions,
          destinationValue,
          this.prefillSelectionMeta.destinationLabel || String(destinationValue || '')
        );
      } else if (type === 'via') {
        this.viaOptions = options;
        const viaValues: string[] = this.hubLoadingForm?.get('to')?.value || [];
        (viaValues || []).forEach((via) => {
          this.viaOptions = this.ensureOption(this.viaOptions, via, via);
        });
      } else {
        this.locationOptions = options;
        this.destinationOptions = options;
        this.viaOptions = options;
        this.ensurePrefillSelectionsInOptions();
      }
      this.updateViaOptionState();
    }, () => {
      if (type === 'location') {
        this.locationOptions = [];
      } else if (type === 'destination') {
        this.destinationOptions = [];
      } else if (type === 'via') {
        this.viaOptions = [];
      } else {
        this.locationOptions = [];
        this.destinationOptions = [];
        this.viaOptions = [];
      }
    });
  }

  onRouteLocationsReorder(event: { dragIndex?: number; dropIndex?: number; value?: RouteSegmentRow[] }): void {
    const dragIndex = event?.dragIndex;
    const dropIndex = event?.dropIndex;
    if (dragIndex === undefined || dropIndex === undefined || dragIndex === dropIndex) {
      return;
    }

    const lastIndex = (this.routePath?.length || 0) - 1;
    const touchesSourceOrDestination = [dragIndex, dropIndex].some((index) => index === 0 || index === lastIndex);
    if (touchesSourceOrDestination) {
      this.setRoutePathAndSegments([...this.routePath]);
      this.utilityService.showWarn(this.t('errorMessages.sourceDestinationCannotBeReordered', 'Source and Destination cannot be reordered.'), this.t('buttons.close', 'Close'));
      return;
    }

    const reorderedRows = (event?.value && event.value.length)
      ? event.value
      : this.reorderRowsByIndex(this.routePath || [], dragIndex, dropIndex);

    const applied = this.applyRouteOrder(reorderedRows);
    if (!applied) {
      this.setRoutePathAndSegments([...this.routePath]);
    }
  }

  private reorderRowsByIndex(rows: RouteOrderRow[], dragIndex: number, dropIndex: number): RouteOrderRow[] {
    const reordered = [...(rows || [])];
    if (
      dragIndex < 0
      || dropIndex < 0
      || dragIndex >= reordered.length
      || dropIndex >= reordered.length
    ) {
      return reordered;
    }

    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(dropIndex, 0, moved);
    return reordered;
  }

  onOpenRouteMap(): void {
    if (!this.routeSegments.length && !this.routeVehicleMarker) {
      this.utilityService.showWarn(this.t('errorMessages.noRouteLocationsForMap', 'No route locations available to show on map.'), this.t('buttons.close', 'Close'));
      return;
    }
    this.routeMapVisible = true;
  }

  onRouteMapPointsReordered(points: DynamicMapPoint[]): void {
    if (!(points || []).length) {
      return;
    }
    const applied = this.applyRouteOrder(points);
    if (!applied) {
      this.setRoutePathAndSegments([...this.routePath]);
    }
  }

  onRouteReorderError(message: string): void {
    if (!message) {
      return;
    }
    this.utilityService.showWarn(message, 'Close');
  }

  private applyRouteOrder(rows: RouteOrderRow[]): boolean {
    const existingByCoordinate = new Map<string, RouteLocationPoint>();
    const existingByLocation = new Map<string, RouteLocationPoint>();

    (this.routePath || []).forEach((point) => {
      existingByCoordinate.set(this.buildCoordinateKey(point.lat, point.lng), point);
      const locationKey = this.normalizeToLabelString(point.location).toLowerCase();
      if (locationKey && !existingByLocation.has(locationKey)) {
        existingByLocation.set(locationKey, point);
      }
    });

    const reordered = (rows || []).map((row) =>
      this.normalizeRouteOrderRow(row, existingByCoordinate, existingByLocation)
    );

    const previousOrderSignature = this.buildRouteOrderSignature(this.routePath || []);
    const nextOrderSignature = this.buildRouteOrderSignature(reordered);
    if (nextOrderSignature === previousOrderSignature) {
      return false;
    }

    const validation = this.validateRouteSequence(reordered);
    if (!validation.valid) {
      this.utilityService.showWarn(validation.message, this.t('buttons.close', 'Close'));
      return false;
    }

    this.setRoutePathAndSegments(reordered);
    this.syncRouteKmFromOlaDirections(this.routePath);
    return true;
  }

  private buildRouteOrderSignature(points: RouteOrderRow[]): string {
    return (points || [])
      .map((point) => `${this.buildCoordinateKey(Number(point?.lat), Number(point?.lng))}|${this.normalizeToLabelString(point?.location || point?.label).toLowerCase()}`)
      .join('>');
  }

  onReshuffleRoute(): void {
    if (this.isRouteLoading) {
      return;
    }
    if (!(this.plannedJobs || []).length) {
      this.utilityService.showWarn(this.t('errorMessages.scanJobsBeforeReshuffle', 'Please scan jobs before reshuffle.'), this.t('buttons.close', 'Close'));
      return;
    }

    let sourcePoint = this.getBoundaryPoint('source');
    let destinationPoint = this.getBoundaryPoint('destination');
    if (!sourcePoint || !destinationPoint) {
      this.utilityService.showWarn(this.t('errorMessages.selectValidSourceDestination', 'Please select valid source and destination.'), this.t('buttons.close', 'Close'));
      return;
    }

    const allPickupAndDelivery = this.plannedJobs.length > 0 && this.plannedJobs.every((job) => this.getNormalizedLegBehavior(job) === 'pickup and delivery');
    if (allPickupAndDelivery) {
      const firstJob = this.plannedJobs[0];
      const lastJob = this.plannedJobs[this.plannedJobs.length - 1];
      const jobFrom = this.extractPointFromJob(firstJob, 'from');
      if (jobFrom) {
        sourcePoint = { ...jobFrom, pickupWeight: 0, deliveryWeight: 0, distance: 0, duration: 0, loadCns: [], unloadCns: [] };
      }
      const jobTo = this.extractPointFromJob(lastJob, 'to');
      if (jobTo) {
        destinationPoint = { ...jobTo, pickupWeight: 0, deliveryWeight: 0, distance: 0, duration: 0, loadCns: [], unloadCns: [] };
      }
    }

    const groupedLocations = this.applyJobLoadsToRoute(this.plannedJobs, sourcePoint, destinationPoint);
    if (!groupedLocations.length) {
      this.setRoutePathAndSegments([sourcePoint, destinationPoint]);
      this.syncRouteKmFromOlaDirections(this.routePath);
      this.hasOptimizedRoute = true;
      return;
    }

    const allPointsHaveCoords = [sourcePoint, ...groupedLocations, destinationPoint].every(
      (p) => this.isValidCoordinatePair(p.lat, p.lng)
    );
    if (!allPointsHaveCoords) {
      const sequencedFallback = this.buildDefaultSequencedPath(sourcePoint, groupedLocations, destinationPoint) || [sourcePoint, ...groupedLocations, destinationPoint];
      this.setRoutePathAndSegments(sequencedFallback);
      this.hasOptimizedRoute = true;
      this.syncRouteKmFromOlaDirections(this.routePath);
      return;
    }

    this.optimizeRoute(groupedLocations, sourcePoint, destinationPoint);
  }

  private rebuildRoutePlan(): void {
    this.invalidatePendingRouteOptimization();

    let sourcePoint = this.getBoundaryPoint('source');
    let destinationPoint = this.getBoundaryPoint('destination');

    if (!sourcePoint || !destinationPoint || !(this.plannedJobs || []).length) {
      this.clearRouteState();
      return;
    }

    const allPickupAndDelivery = this.plannedJobs.length > 0 && this.plannedJobs.every((job) => this.getNormalizedLegBehavior(job) === 'pickup and delivery');
    if (allPickupAndDelivery) {
      const firstJob = this.plannedJobs[0];
      const lastJob = this.plannedJobs[this.plannedJobs.length - 1];
      const jobFrom = this.extractPointFromJob(firstJob, 'from');
      if (jobFrom) {
        sourcePoint = { ...jobFrom, pickupWeight: 0, deliveryWeight: 0, distance: 0, duration: 0, loadCns: [], unloadCns: [] };
      }
      const jobTo = this.extractPointFromJob(lastJob, 'to');
      if (jobTo) {
        destinationPoint = { ...jobTo, pickupWeight: 0, deliveryWeight: 0, distance: 0, duration: 0, loadCns: [], unloadCns: [] };
      }
    }

    const groupedLocations = this.applyJobLoadsToRoute(this.plannedJobs, sourcePoint, destinationPoint);
    if (!groupedLocations.length) {
      this.setRoutePathAndSegments([sourcePoint, destinationPoint]);
      this.syncRouteKmFromOlaDirections(this.routePath);
      this.hasOptimizedRoute = true;
      return;
    }

    const allPointsHaveCoords = [sourcePoint, ...groupedLocations, destinationPoint].every(
      (p) => this.isValidCoordinatePair(p.lat, p.lng)
    );
    if (!allPointsHaveCoords) {
      const sequencedFallback = this.buildDefaultSequencedPath(sourcePoint, groupedLocations, destinationPoint) || [sourcePoint, ...groupedLocations, destinationPoint];
      const validation = this.validateRouteSequence(sequencedFallback);
      if (!validation.valid) {
        this.utilityService.showWarn(validation.message, 'Close');
        this.clearRouteState();
        return;
      }
      this.setRoutePathAndSegments(sequencedFallback);
      this.hasOptimizedRoute = true;
      this.syncRouteKmFromOlaDirections(this.routePath);
      return;
    }

    this.optimizeRoute(groupedLocations, sourcePoint, destinationPoint);
  }

  private optimizeRoute(
    locations: RouteLocationPoint[],
    startPoint: RouteLocationPoint,
    endPoint: RouteLocationPoint
  ): void {
    if (!this.enableRouteOptimizationApi) {
      const fallbackPath = this.buildDefaultSequencedPath(startPoint, locations, endPoint) || [startPoint, ...locations, endPoint];
      const validation = this.validateRouteSequence(fallbackPath);
      if (!validation.valid) {
        this.utilityService.showWarn(validation.message, this.t('buttons.close', 'Close'));
        this.clearRouteState();
        this.isRouteLoading = false;
        this.hasOptimizedRoute = true;
        return;
      }
      this.setRoutePathAndSegments(fallbackPath);
      this.isRouteLoading = false;
      this.hasOptimizedRoute = true;
      this.syncRouteKmFromOlaDirections(this.routePath);
      return;
    }

    const endpoint = environment.baseUrls.api + UTILITIES_ENDPOINTS.ROUTE_OPTIMIZE;
    const requestId = ++this.routeOptimizationRequestId;
    const payload = {
      start_location: { lat: startPoint.lat, lng: startPoint.lng },
      end_location: { lat: endPoint.lat, lng: endPoint.lng },
      locations: locations.map((point) => ({ lat: point.lat, lng: point.lng }))
    };

    this.isRouteLoading = true;
    this.hasOptimizedRoute = false;

    this.commonFunctionService.postApi(endpoint, payload).subscribe({
      next: (response: any) => {
        if (requestId !== this.routeOptimizationRequestId) {
          return;
        }
        const orderedMiddle = this.resolveOptimizedMiddlePoints(response, locations);
        const optimizedPath = [startPoint, ...orderedMiddle, endPoint];
        const validation = this.validateRouteSequence(optimizedPath);
        if (!validation.valid) {
          const sequencedFallback = this.buildDefaultSequencedPath(startPoint, locations, endPoint);
          if (sequencedFallback) {
            const fallbackValidation = this.validateRouteSequence(sequencedFallback);
            if (!fallbackValidation.valid) {
              this.utilityService.showWarn(fallbackValidation.message, 'Close');
              this.clearRouteState();
              this.isRouteLoading = false;
              this.hasOptimizedRoute = true;
              return;
            }
            this.setRoutePathAndSegments(sequencedFallback);
            this.isRouteLoading = false;
            this.hasOptimizedRoute = true;
            this.syncRouteKmFromOlaDirections(this.routePath);
            this.utilityService.showWarn(this.t('errorMessages.optimizedRouteInvalidSequence', 'Optimized route had invalid load/unload sequence. Applied default pickup-delivery sequence.'), this.t('buttons.close', 'Close'));
            return;
          }
          this.utilityService.showWarn(validation.message, this.t('buttons.close', 'Close'));
          this.clearRouteState();
          this.isRouteLoading = false;
          this.hasOptimizedRoute = true;
          return;
        }
        this.setRoutePathAndSegments(optimizedPath);
        this.isRouteLoading = false;
        this.hasOptimizedRoute = true;
        this.syncRouteKmFromOlaDirections(this.routePath);
      },
      error: () => {
        if (requestId !== this.routeOptimizationRequestId) {
          return;
        }
        const fallbackPath = this.buildDefaultSequencedPath(startPoint, locations, endPoint) || [startPoint, ...locations, endPoint];
        const validation = this.validateRouteSequence(fallbackPath);
        if (!validation.valid) {
          this.utilityService.showWarn(validation.message, this.t('buttons.close', 'Close'));
          this.isRouteLoading = false;
          this.hasOptimizedRoute = true;
          return;
        }
        this.setRoutePathAndSegments(fallbackPath);
        this.isRouteLoading = false;
        this.hasOptimizedRoute = true;
        this.syncRouteKmFromOlaDirections(this.routePath);
        this.utilityService.showWarn(this.t('errorMessages.routeOptimizationFailed', 'Route optimization failed. Applied default order.'), this.t('buttons.close', 'Close'));
      }
    });
  }

  private invalidatePendingRouteOptimization(): void {
    this.routeOptimizationRequestId += 1;
    this.isRouteLoading = false;
  }

  private buildDefaultSequencedPath(
    startPoint: RouteLocationPoint,
    middlePoints: RouteLocationPoint[],
    endPoint: RouteLocationPoint
  ): RouteLocationPoint[] | null {
    const pending = [...(middlePoints || [])].map((point) => ({ ...point }));
    const ordered: RouteLocationPoint[] = [startPoint];
    const loadedCns = new Set<string>(this.normalizeCnList(startPoint.loadCns).map(cn => this.extractCnString(cn)));
    let runningBalance = Number(startPoint.pickupWeight || 0) - Number(startPoint.deliveryWeight || 0);
    if (Math.abs(runningBalance) < 0.0001) {
      runningBalance = 0;
    }

    while (pending.length) {
      let validCandidateIndexes = pending
        .map((point, index) => ({ point, index }))
        .filter(({ point }) => {
          const unloadCns = this.normalizeCnList(point.unloadCns);
          return !unloadCns.some((cn) => !loadedCns.has(this.extractCnString(cn)));
        })
        .map(({ index }) => index);

      if (!validCandidateIndexes.length) {
        // Fallback: pick any remaining pending point if strict candidate filtering has no matches
        validCandidateIndexes = pending.map((_, index) => index);
      }

      // Prioritize pickup points (points that load CNs or add weight) over delivery points
      const bestIndex = validCandidateIndexes.reduce((selectedIndex, candidateIndex) => {
        const selected = pending[selectedIndex];
        const candidate = pending[candidateIndex];

        const selectedIsPickup = (selected.loadCns || []).length > 0 || Number(selected.pickupWeight || 0) > 0;
        const candidateIsPickup = (candidate.loadCns || []).length > 0 || Number(candidate.pickupWeight || 0) > 0;

        if (candidateIsPickup && !selectedIsPickup) {
          return candidateIndex;
        }
        if (!candidateIsPickup && selectedIsPickup) {
          return selectedIndex;
        }

        const selectedNet = Number(selected.pickupWeight || 0) - Number(selected.deliveryWeight || 0);
        const candidateNet = Number(candidate.pickupWeight || 0) - Number(candidate.deliveryWeight || 0);
        return candidateNet > selectedNet ? candidateIndex : selectedIndex;
      }, validCandidateIndexes[0]);

      const [chosen] = pending.splice(bestIndex, 1);
      this.normalizeCnList(chosen.loadCns).forEach((cn) => loadedCns.add(this.extractCnString(cn)));
      runningBalance += Number(chosen.pickupWeight || 0) - Number(chosen.deliveryWeight || 0);
      if (Math.abs(runningBalance) < 0.0001) {
        runningBalance = 0;
      }
      ordered.push(chosen);
    }

    ordered.push(endPoint);
    return ordered;
  }

  private resolveOptimizedMiddlePoints(response: any, fallbackPoints: RouteLocationPoint[]): RouteLocationPoint[] {
    const candidateArrays = [
      response?.data?.locations,
      response?.locations,
      response?.data?.route,
      response?.route,
      response?.data?.optimized_locations,
      response?.optimized_locations,
      response?.data?.optimized_route,
      response?.optimized_route
    ].filter((entry) => Array.isArray(entry));

    const optimizedArray: any[] = candidateArrays.length ? candidateArrays[0] : [];
    if (!optimizedArray.length) {
      return [...fallbackPoints];
    }

    const pointsByCoordinate = new Map<string, RouteLocationPoint[]>();
    fallbackPoints.forEach((point) => {
      const key = this.buildCoordinateKey(point.lat, point.lng);
      if (!pointsByCoordinate.has(key)) {
        pointsByCoordinate.set(key, []);
      }
      pointsByCoordinate.get(key)!.push(point);
    });

    const ordered: RouteLocationPoint[] = [];

    optimizedArray.forEach((item: any) => {
      const lat = Number(item?.lat ?? item?.latitude);
      const lng = Number(item?.lng ?? item?.longitude);
      const key = this.buildCoordinateKey(lat, lng);

      const points = pointsByCoordinate.get(key);
      if (points && points.length > 0) {
        // Shift the first point that matches this coordinate and add it to ordered
        ordered.push(points.shift()!);
      }
    });

    // Any points that weren't matched in the API response (or if API response was partial)
    // are appended to the end of the route.
    fallbackPoints.forEach((point) => {
      const key = this.buildCoordinateKey(point.lat, point.lng);
      const points = pointsByCoordinate.get(key);
      if (points && points.length > 0) {
        // Find this exact point in the remaining points for this coordinate
        const index = points.findIndex(p => p.location === point.location);
        if (index !== -1) {
          ordered.push(points.splice(index, 1)[0]);
        }
      }
    });

    return ordered;
  }

  private setRoutePathAndSegments(path: RouteLocationPoint[]): void {
    const mergedPath = this.mergeIntermediateRoutePoints(path || []);
    const sanitizedPath = mergedPath.filter(
      (point) => !!point?.location
    );
    this.routePath = sanitizedPath.map((point) => ({
      ...point,
      loadCns: this.normalizeCnList(point.loadCns),
      unloadCns: this.normalizeCnList(point.unloadCns)
    }));

    let runningBalance = 0;
    this.routeSegments = this.routePath.map((point, index) => {
      runningBalance += Number(point.pickupWeight || 0) - Number(point.deliveryWeight || 0);
      if (Math.abs(runningBalance) < 0.0001) {
        runningBalance = 0;
      }
      const isLast = index === sanitizedPath.length - 1;
      return {
        rowKey: this.buildRouteRowKey(point, index),
        ...point,
        distance: isLast ? 0 : point.distance,
        duration: isLast ? 0 : point.duration,
        balanceWeight: runningBalance
      };
    });
    this.routeSegmentsSignal.set(this.routeSegments);

    const total = this.routeSegments.length;
    this.routeMapPoints = this.routeSegments.map((segment, index) => ({
      id: segment.rowKey || `${index}-${segment.location}`,
      label: segment.location,
      lat: Number(segment.lat),
      lng: Number(segment.lng),
      pickupWeight: Number(segment.pickupWeight || 0),
      deliveryWeight: Number(segment.deliveryWeight || 0),
      distance: index === total - 1 ? 0 : Number(segment.distance || 0), // in meters
      duration: index === total - 1 ? 0 : Number(segment.duration || 0), // in seconds
      balanceWeight: Number(segment.balanceWeight || 0),
      loadCns: this.normalizeCnList(segment.loadCns),
      unloadCns: this.normalizeCnList(segment.unloadCns),
      sequenceCode: index === 0 ? 'S' : index === total - 1 ? 'D' : `${index}`
    }));

    this.selectedRouteSummary = this.routeSummaryText;

  }

  private buildRouteRowKey(point: RouteLocationPoint, index: number): string {
    const location = this.normalizeToLabelString(point?.location).toLowerCase();
    return `${index}|${this.buildCoordinateKey(point?.lat, point?.lng)}|${location}`;
  }

  private clearRouteState(): void {
    this.invalidatePendingRouteOptimization();
    this.selectedRouteSummary = '';
    this.routeSegments = [];
    this.routeSegmentsSignal.set([]);
    this.routePath = [];
    this.routeMapPoints = [];
    this.routeKm = 0;
    this.routeEtaSeconds = 0;
    this.hasOptimizedRoute = false;
  }

  private normalizeRouteOrderRow(
    row: RouteOrderRow,
    existingByCoordinate: Map<string, RouteLocationPoint>,
    existingByLocation: Map<string, RouteLocationPoint>
  ): RouteLocationPoint {
    const location = this.normalizeToLabelString(row?.location || row?.label);
    const lat = Number(row?.lat);
    const lng = Number(row?.lng);
    const existing = this.findExistingRoutePoint(location, lat, lng, existingByCoordinate, existingByLocation);

    return {
      location,
      lat,
      lng,
      pickupWeight: this.resolveNumericRouteValue(row?.pickupWeight, existing?.pickupWeight),
      deliveryWeight: this.resolveNumericRouteValue(row?.deliveryWeight, existing?.deliveryWeight),
      distance: this.resolveNumericRouteValue(row?.distance, existing?.distance),
      duration: this.resolveNumericRouteValue(row?.duration, existing?.duration),
      loadCns: this.resolveCnListWithFallback(row?.loadCns, existing?.loadCns),
      unloadCns: this.resolveCnListWithFallback(row?.unloadCns, existing?.unloadCns)
    };
  }

  private findExistingRoutePoint(
    location: string,
    lat: number,
    lng: number,
    existingByCoordinate: Map<string, RouteLocationPoint>,
    existingByLocation: Map<string, RouteLocationPoint>
  ): RouteLocationPoint | undefined {
    if (this.isValidCoordinatePair(lat, lng)) {
      const coordinateMatch = existingByCoordinate.get(this.buildCoordinateKey(lat, lng));
      if (coordinateMatch) {
        return coordinateMatch;
      }
    }
    const locationKey = this.normalizeToLabelString(location).toLowerCase();
    return locationKey ? existingByLocation.get(locationKey) : undefined;
  }

  private resolveNumericRouteValue(value: number | undefined, fallback: number | undefined): number {
    const numericValue = Number(value);
    if (Number.isFinite(numericValue)) {
      return numericValue;
    }
    const fallbackValue = Number(fallback);
    return Number.isFinite(fallbackValue) ? fallbackValue : 0;
  }

  private resolveCnListWithFallback(primary: string[] | undefined, fallback: string[] | undefined): string[] {
    if (Array.isArray(primary)) {
      return this.normalizeCnList(primary);
    }
    return this.normalizeCnList(fallback);
  }

  private formatCnList(cns: any[] | undefined): string {
    const normalized = this.normalizeCnList(cns);
    return normalized.length ? normalized.map(cn => this.extractCnString(cn)).join(', ') : '-';
  }

  private formatSegmentEtaKm(durationSeconds: number | undefined, distanceMeters: number | undefined): string {
    const eta = this.formatEta(Number(durationSeconds || 0));
    const distanceKm = Number(distanceMeters || 0) / 1000;
    const distanceLabel = distanceKm > 0
      ? distanceKm.toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1')
      : '0';
    return `${eta} (${distanceLabel})`;
  }

  private mergeIntermediateRoutePoints(path: RouteLocationPoint[]): RouteLocationPoint[] {
    const points = (path || []).map((point) => ({
      ...point,
      location: this.normalizeToLabelString(point?.location),
      lat: Number(point?.lat || 0),
      lng: Number(point?.lng || 0),
      pickupWeight: Number(point?.pickupWeight || 0),
      deliveryWeight: Number(point?.deliveryWeight || 0),
      distance: Number(point?.distance || 0),
      duration: Number(point?.duration || 0),
      loadCns: this.normalizeCnList(point?.loadCns),
      unloadCns: this.normalizeCnList(point?.unloadCns)
    })).filter((point) => !!point.location);

    if (points.length <= 2) {
      return points;
    }

    const startPoint = { ...points[0] };
    const endPoint = { ...points[points.length - 1] };
    const startLocationKey = this.normalizeToLabelString(startPoint.location).toLowerCase();
    const endLocationKey = this.normalizeToLabelString(endPoint.location).toLowerCase();

    const middlePoints = points.slice(1, -1);
    const mergedMiddlePoints: RouteLocationPoint[] = [];
    const middleIndexByLocation = new Map<string, number>();

    middlePoints.forEach((point) => {
      const locationKey = this.normalizeToLabelString(point.location).toLowerCase();
      if (!locationKey) {
        return;
      }

      if (startLocationKey && locationKey === startLocationKey && (point.unloadCns || []).length === 0 && Number(point.deliveryWeight || 0) === 0) {
        startPoint.pickupWeight = Number(startPoint.pickupWeight || 0) + Number(point.pickupWeight || 0);
        startPoint.deliveryWeight = Number(startPoint.deliveryWeight || 0) + Number(point.deliveryWeight || 0);
        startPoint.loadCns = this.normalizeCnList([...(startPoint.loadCns || []), ...(point.loadCns || [])]);
        startPoint.unloadCns = this.normalizeCnList([...(startPoint.unloadCns || []), ...(point.unloadCns || [])]);

        if (this.isValidCoordinatePair(Number(point.lat), Number(point.lng))) {
          startPoint.lat = point.lat;
          startPoint.lng = point.lng;
        }
        return;
      }

      if (endLocationKey && locationKey === endLocationKey && (point.loadCns || []).length === 0 && Number(point.pickupWeight || 0) === 0) {
        endPoint.pickupWeight = Number(endPoint.pickupWeight || 0) + Number(point.pickupWeight || 0);
        endPoint.deliveryWeight = Number(endPoint.deliveryWeight || 0) + Number(point.deliveryWeight || 0);
        endPoint.loadCns = this.normalizeCnList([...(endPoint.loadCns || []), ...(point.loadCns || [])]);
        endPoint.unloadCns = this.normalizeCnList([...(endPoint.unloadCns || []), ...(point.unloadCns || [])]);

        if (this.isValidCoordinatePair(Number(point.lat), Number(point.lng))) {
          endPoint.lat = point.lat;
          endPoint.lng = point.lng;
        }
        return;
      }

      const existingIndex = middleIndexByLocation.get(locationKey);
      if (existingIndex === undefined) {
        middleIndexByLocation.set(locationKey, mergedMiddlePoints.length);
        mergedMiddlePoints.push({ ...point });
        return;
      }

      const existing = mergedMiddlePoints[existingIndex];
      mergedMiddlePoints[existingIndex] = {
        ...existing,
        pickupWeight: Number(existing.pickupWeight || 0) + Number(point.pickupWeight || 0),
        deliveryWeight: Number(existing.deliveryWeight || 0) + Number(point.deliveryWeight || 0),
        loadCns: this.normalizeCnList([...(existing.loadCns || []), ...(point.loadCns || [])]),
        unloadCns: this.normalizeCnList([...(existing.unloadCns || []), ...(point.unloadCns || [])])
      };
    });

    return [startPoint, ...mergedMiddlePoints, endPoint];
  }

  private getBoundaryPoint(type: 'source' | 'destination'): RouteLocationPoint | null {
    const controlName = type === 'source' ? 'from' : 'destination';
    const selectedValue = this.hubLoadingForm.get(controlName)?.value;
    const selectedValueLabel = this.normalizeToLabelString(selectedValue);

    // Primary: use the saved full option object captured at selection time or seeded from routeSegment.
    // This avoids relying on the options list which may not always carry lat/lng.
    const savedObj = type === 'source' ? this.selectedSourceObject : this.selectedDestinationObject;
    let lat = Number(savedObj?.latitude ?? savedObj?.lat ?? 0);
    let lng = Number(savedObj?.longitude ?? savedObj?.lng ?? 0);
    let locationLabel = this.normalizeToLabelString(savedObj?.label ?? savedObj?.branchName ?? savedObj?.nameCode ?? '');

    // Secondary: look up from current options list (may have full data when freshly loaded).
    if (!this.isValidCoordinatePair(lat, lng)) {
      const options = type === 'source' ? this.locationOptions : this.destinationOptions;
      const selectedOption = (options || []).find((option: any) => {
        const optionValue = this.normalizeToLabelString(option?.value);
        const optionLabel = this.normalizeToLabelString(option?.label);
        return option?.value === selectedValue ||
          (selectedValueLabel && (optionValue === selectedValueLabel || optionLabel === selectedValueLabel));
      });
      const optionData = selectedOption?.data || {};
      locationLabel = locationLabel || selectedOption?.label || selectedValueLabel || optionData?.branchName || '';
      lat = Number(optionData?.latitude ?? optionData?.lat ?? selectedOption?.latitude ?? selectedOption?.lat ?? 0);
      lng = Number(optionData?.longitude ?? optionData?.lng ?? selectedOption?.longitude ?? selectedOption?.lng ?? 0);
    } else {
      locationLabel = locationLabel || selectedValueLabel;
    }

    // Tertiary: fall back to this.source / this.destination (populated in edit mode from routeSegment).
    if (!this.isValidCoordinatePair(lat, lng)) {
      if (type === 'source') {
        lat = Number(this.source.lat);
        lng = Number(this.source.lng);
      } else {
        lat = Number(this.destination.lat);
        lng = Number(this.destination.lng);
      }
    }

    locationLabel = locationLabel || selectedValueLabel;

    const fallbackBoundary = this.getRoutePathBoundaryPoint(type);
    const effectiveLocation = locationLabel || fallbackBoundary?.location || '';
    const effectiveLat = this.isValidCoordinatePair(lat, lng)
      ? lat
      : (fallbackBoundary && this.isValidCoordinatePair(fallbackBoundary.lat, fallbackBoundary.lng) ? Number(fallbackBoundary.lat) : 0);
    const effectiveLng = this.isValidCoordinatePair(lat, lng)
      ? lng
      : (fallbackBoundary && this.isValidCoordinatePair(fallbackBoundary.lat, fallbackBoundary.lng) ? Number(fallbackBoundary.lng) : 0);

    if (!effectiveLocation) {
      return null;
    }

    return {
      location: effectiveLocation,
      lat: effectiveLat,
      lng: effectiveLng,
      pickupWeight: 0,
      deliveryWeight: 0,
      distance: Number(fallbackBoundary?.distance || 0),
      duration: Number(fallbackBoundary?.duration || 0),
      loadCns: [],
      unloadCns: []
    };
  }

  private getRoutePathBoundaryPoint(type: 'source' | 'destination'): RouteLocationPoint | null {
    const path = this.routePath || [];
    if (!path.length) {
      return null;
    }

    const boundary = type === 'source'
      ? path[0]
      : path[path.length - 1];

    if (!boundary) {
      return null;
    }

    return {
      location: this.normalizeToLabelString(boundary.location),
      lat: Number(boundary.lat || 0),
      lng: Number(boundary.lng || 0),
      pickupWeight: Number(boundary.pickupWeight || 0),
      deliveryWeight: Number(boundary.deliveryWeight || 0),
      distance: Number(boundary.distance || 0),
      duration: Number(boundary.duration || 0),
      loadCns: this.normalizeCnList(boundary.loadCns),
      unloadCns: this.normalizeCnList(boundary.unloadCns)
    };
  }

  private getTotalWeightForBehavior(behaviors: string[]): number {
    const behaviorSet = new Set((behaviors || []).map((item) => item.toLowerCase()));
    return (this.plannedJobs || []).reduce((total: number, job: bookingJob) => {
      const behavior = this.getNormalizedLegBehavior(job);
      if (!behaviorSet.has(behavior)) {
        return total;
      }
      return total + this.getJobWeightTon(job);
    }, 0);
  }

  private getCnNumbersForBehavior(behaviors: string[]): string[] {
    const behaviorSet = new Set((behaviors || []).map((item) => item.toLowerCase()));
    const cns = (this.plannedJobs || []).reduce((result: string[], job: bookingJob) => {
      const behavior = this.getNormalizedLegBehavior(job);
      if (!behaviorSet.has(behavior)) {
        return result;
      }
      const cn = this.getCnNumber(job);
      if (cn) {
        result.push(cn);
      }
      return result;
    }, []);
    return this.normalizeCnList(cns);
  }

  private getViaPoints(): RouteLocationPoint[] {
    const viaValues: string[] = this.hubLoadingForm.get('to')?.value || [];
    return viaValues.map((via) => {
      const option = (this.viaOptions || []).find((opt: any) =>
        this.normalizeToLabelString(opt?.value) === this.normalizeToLabelString(via) ||
        this.normalizeToLabelString(opt?.label) === this.normalizeToLabelString(via)
      );
      const data = option?.data || {};
      const locLabel = option?.label || data?.branchName || via;
      return {
        location: this.normalizeToLabelString(locLabel),
        lat: Number(data.latitude ?? data.lat ?? option?.latitude ?? option?.lat ?? 0),
        lng: Number(data.longitude ?? data.lng ?? option?.longitude ?? option?.lng ?? 0),
        pickupWeight: 0,
        deliveryWeight: 0,
        distance: 0,
        duration: 0,
        loadCns: [],
        unloadCns: []
      };
    }).filter(p => !!p.location);
  }

  private applyJobLoadsToRoute(
    jobs: bookingJob[],
    sourcePoint: RouteLocationPoint,
    destinationPoint: RouteLocationPoint
  ): RouteLocationPoint[] {
    const middlePointsGrouped = new Map<string, RouteLocationPoint>();
    const topSourceKey = this.normalizeToLabelString(sourcePoint.location).toLowerCase();
    const topDestKey = this.normalizeToLabelString(destinationPoint.location).toLowerCase();
    const viaPoints = this.getViaPoints();

    const allTopLevelDestinations = [...viaPoints, destinationPoint].filter(Boolean) as RouteLocationPoint[];
    const allTopLevelSources = [sourcePoint, ...viaPoints].filter(Boolean) as RouteLocationPoint[];

    const isMatchingLocation = (loc1: string | undefined, loc2: string | undefined) => {
      if (!loc1 || !loc2) return false;
      const t1 = this.normalizeToLabelString(loc1).toLowerCase();
      const t2 = this.normalizeToLabelString(loc2).toLowerCase();
      return t1 === t2 || t1.includes(t2) || t2.includes(t1);
    };

    const findMatchingPoint = (targetLoc: string | undefined, candidates: RouteLocationPoint[], defaultPoint: RouteLocationPoint | null, originalPoint: Partial<RouteLocationPoint> | null, fallbackToDefault = false) => {
      if (!targetLoc) return defaultPoint;

      const targetNormalized = this.normalizeToLabelString(targetLoc).toLowerCase();
      // 1. Try exact match first
      let match = candidates.find(c => this.normalizeToLabelString(c.location).toLowerCase() === targetNormalized);

      // 2. Fallback to substring match
      if (!match) {
        match = candidates.find(c => isMatchingLocation(c.location, targetLoc));
      }

      if (match) return match;
      if (fallbackToDefault) return defaultPoint;
      return (originalPoint as RouteLocationPoint) || defaultPoint;
    };

    const mergePointCoords = (matched: RouteLocationPoint, original: Partial<RouteLocationPoint> | null): RouteLocationPoint => {
      if (!original) return matched;
      const hasValidCoords = this.isValidCoordinatePair(Number(original.lat), Number(original.lng));
      return {
        ...matched,
        lat: hasValidCoords ? Number(original.lat) : matched.lat,
        lng: hasValidCoords ? Number(original.lng) : matched.lng
      };
    };

    const processPoint = (point: Partial<RouteLocationPoint> | null, isSource: boolean, isDest: boolean, weight: number, cn: string) => {
      if (!point) return;
      const key = this.normalizeToLabelString(point.location).toLowerCase();
      if (!key) return;

      let assignedToBoundary = false;

      if (isSource && key === topSourceKey) {
        sourcePoint.pickupWeight = Number(sourcePoint.pickupWeight || 0) + weight;
        if (cn) sourcePoint.loadCns = this.normalizeCnList([...(sourcePoint.loadCns || []), cn]);
        if (this.isValidCoordinatePair(Number(point.lat), Number(point.lng))) {
          sourcePoint.lat = Number(point.lat);
          sourcePoint.lng = Number(point.lng);
        }
        assignedToBoundary = true;
      }

      if (isDest && key === topDestKey) {
        destinationPoint.deliveryWeight = Number(destinationPoint.deliveryWeight || 0) + weight;
        if (cn) destinationPoint.unloadCns = this.normalizeCnList([...(destinationPoint.unloadCns || []), cn]);
        if (this.isValidCoordinatePair(Number(point.lat), Number(point.lng))) {
          destinationPoint.lat = Number(point.lat);
          destinationPoint.lng = Number(point.lng);
        }
        assignedToBoundary = true;
      }

      if (assignedToBoundary) {
        return;
      }

      const existing = middlePointsGrouped.get(key);
      if (!existing) {
        middlePointsGrouped.set(key, {
          ...(point as RouteLocationPoint),
          distance: point.distance || 0,
          duration: point.duration || 0,
          pickupWeight: isSource ? weight : 0,
          deliveryWeight: isDest ? weight : 0,
          loadCns: isSource && cn ? [cn] : [],
          unloadCns: isDest && cn ? [cn] : []
        });
      } else {
        if (isSource) {
          existing.pickupWeight = Number(existing.pickupWeight || 0) + weight;
          if (cn) existing.loadCns = this.normalizeCnList([...(existing.loadCns || []), cn]);
        }
        if (isDest) {
          existing.deliveryWeight = Number(existing.deliveryWeight || 0) + weight;
          if (cn) existing.unloadCns = this.normalizeCnList([...(existing.unloadCns || []), cn]);
        }
        if (this.isValidCoordinatePair(Number(point.lat), Number(point.lng))) {
          existing.lat = Number(point.lat);
          existing.lng = Number(point.lng);
        }
      }
    };

    (jobs || []).forEach((job) => {
      const weight = this.getJobWeightTon(job) || 0;
      const behavior = this.getNormalizedLegBehavior(job);
      const cn = this.getCnNumber(job);

      const jobSourcePoint = this.extractPointFromJob(job, 'from');
      const jobDestPoint = this.extractPointFromJob(job, 'to');

      if (behavior === 'pickup') {
        const pPoint = jobSourcePoint;
        const dPoint = findMatchingPoint(jobDestPoint?.location, allTopLevelDestinations, destinationPoint, jobDestPoint, true);
        const mergedDPoint = dPoint ? mergePointCoords(dPoint, jobDestPoint) : null;

        processPoint(pPoint, true, false, weight, cn);
        processPoint(mergedDPoint, false, true, weight, cn);
      } else if (behavior === 'linehaul') {
        const pPoint = findMatchingPoint(jobSourcePoint?.location, allTopLevelSources, sourcePoint, jobSourcePoint);
        const mergedPPoint = pPoint ? mergePointCoords(pPoint, jobSourcePoint) : null;
        const dPoint = findMatchingPoint(jobDestPoint?.location, allTopLevelDestinations, destinationPoint, jobDestPoint);
        const mergedDPoint = dPoint ? mergePointCoords(dPoint, jobDestPoint) : null;

        processPoint(mergedPPoint, true, false, weight, cn);
        processPoint(mergedDPoint, false, true, weight, cn);
      } else if (behavior === 'delivery') {
        const pPoint = findMatchingPoint(jobSourcePoint?.location, allTopLevelSources, sourcePoint, jobSourcePoint, true);
        const mergedPPoint = pPoint ? mergePointCoords(pPoint, jobSourcePoint) : null;
        const dPoint = jobDestPoint;

        processPoint(mergedPPoint, true, false, weight, cn);
        processPoint(dPoint, false, true, weight, cn);
      } else {
        const pPoint = jobSourcePoint;
        const dPoint = jobDestPoint;

        processPoint(pPoint, true, false, weight, cn);
        processPoint(dPoint, false, true, weight, cn);
      }
    });

    // Safety net: Guarantee all loaded CNs are unloaded, and all unloaded CNs are loaded.
    const allLoaded = new Set<string>();
    const allUnloaded = new Set<string>();

    const collectCns = (cns: any[] | undefined, set: Set<string>) => {
      (cns || []).forEach(cnObj => {
        const cn = this.extractCnString(cnObj);
        if (cn && cn.trim()) set.add(cn.trim());
      });
    };

    collectCns(sourcePoint.loadCns, allLoaded);
    collectCns(destinationPoint.unloadCns, allUnloaded);
    middlePointsGrouped.forEach(point => {
      collectCns(point.loadCns, allLoaded);
      collectCns(point.unloadCns, allUnloaded);
    });

    (jobs || []).forEach((job) => {
      const cn = this.getCnNumber(job);
      const weight = this.getJobWeightTon(job) || 0;
      if (!cn) return;

      if (allLoaded.has(cn) && !allUnloaded.has(cn)) {
        destinationPoint.deliveryWeight = Number(destinationPoint.deliveryWeight || 0) + weight;
        destinationPoint.unloadCns = this.normalizeCnList([...(destinationPoint.unloadCns || []), cn]);
        allUnloaded.add(cn);
      } else if (allUnloaded.has(cn) && !allLoaded.has(cn)) {
        sourcePoint.pickupWeight = Number(sourcePoint.pickupWeight || 0) + weight;
        sourcePoint.loadCns = this.normalizeCnList([...(sourcePoint.loadCns || []), cn]);
        allLoaded.add(cn);
      }
    });

    return Array.from(middlePointsGrouped.values());
  }

  private getCnNumber(job: bookingJob): string {
    return this.normalizeToLabelString(
      job?.cnNumber ||
      job?.bookingRequest?.gcNumber ||
      job?.bookingRequest?.bookingNo ||
      ''
    );
  }

  private extractCnString(cn: any): string {
    return typeof cn === 'string' ? cn : this.normalizeToLabelString(cn?.cnNumber || cn?.cnId || cn);
  }

  private normalizeCnList(cns: any[] | undefined): any[] {
    if (!cns || !cns.length) return [];
    const map = new Map<string, any>();
    for (const cn of cns) {
      if (!cn) continue;
      const key = this.extractCnString(cn);
      if (key && !map.has(key)) {
        map.set(key, cn);
      } else if (key && typeof cn === 'object' && typeof map.get(key) === 'string') {
        map.set(key, cn);
      }
    }
    return Array.from(map.values());
  }

  private validateRouteSequence(path: RouteLocationPoint[]): { valid: boolean; message: string } {
    const points = path || [];
    let runningBalance = 0;
    const loadedCns = new Set<string>();

    for (const segment of points) {
      const segmentLoadCns = this.normalizeCnList(segment.loadCns);
      const segmentUnloadCns = this.normalizeCnList(segment.unloadCns);

      segmentLoadCns.forEach((cn) => loadedCns.add(this.extractCnString(cn)));

      for (const cnObj of segmentUnloadCns) {
        const cn = this.extractCnString(cnObj);
        if (!loadedCns.has(cn)) {
          return {
            valid: false,
            message: this.t(
              'errorMessages.cannotUnloadBeforeLoad',
              `Invalid route sequence: CN ${cn} cannot be unloaded before it is loaded.`,
              { cn }
            )
          };
        }
      }

      const pickupWeight = Number(segment.pickupWeight || 0);
      const deliveryWeight = Number(segment.deliveryWeight || 0);
      const availableLoad = runningBalance + pickupWeight;

      runningBalance = availableLoad - deliveryWeight;
      if (Math.abs(runningBalance) < 0.0001) {
        runningBalance = 0;
      }
      if (runningBalance < -0.0001) {
        const unloadCnNames = segmentUnloadCns.map((cn) => this.extractCnString(cn)).filter(Boolean);
        const cnStr = unloadCnNames.join(', ');
        const locationStr = segment.location || `Stop #${points.indexOf(segment) + 1}`;
        const weightStr = runningBalance.toFixed(3);

        if (availableLoad <= 0 && deliveryWeight > 0) {
          return {
            valid: false,
            message: cnStr
              ? this.t(
                  'errorMessages.unloadingWithoutLoadingWithCn',
                  `Without loading, unloading cannot be done at ${locationStr} for CN: ${cnStr}.`,
                  { cn: cnStr, location: locationStr }
                )
              : this.t(
                  'errorMessages.unloadingWithoutLoading',
                  `Without loading, unloading cannot be done at ${locationStr}.`,
                  { location: locationStr }
                )
          };
        }

        return {
          valid: false,
          message: cnStr
            ? this.t(
                'errorMessages.balanceWeightNegativeWithCn',
                `Balance weight cannot be negative (${weightStr}) at ${locationStr} for CN: ${cnStr}.`,
                { cn: cnStr, weight: weightStr, location: locationStr }
              )
            : this.t(
                'errorMessages.balanceWeightNegative',
                `Balance weight cannot be negative (${weightStr}) at ${locationStr}.`,
                { weight: weightStr, location: locationStr }
              )
        };
      }
    }

    return { valid: true, message: '' };
  }

  private syncRouteKmFromOlaDirections(path: RouteLocationPoint[]): void {
    const validPath = (path || []).filter((point) => this.isValidCoordinatePair(point.lat, point.lng));
    if (validPath.length < 2) {
      this.routeKm = 0;
      this.routeEtaSeconds = 0;
      return;
    }

    // Deduplicate adjacent points with identical coordinates to avoid BAD_REQUEST
    const dedupedPath = validPath.filter((point, index) => {
      if (index === 0) return true;
      const prev = validPath[index - 1];
      return !(prev.lat === point.lat && prev.lng === point.lng);
    });

    if (dedupedPath.length < 2) {
      this.routeKm = this.calculateStraightLineKm(validPath);
      this.routeEtaSeconds = 0;
      return;
    }

    const origin = this.formatLatLng(dedupedPath[0]);
    const destination = this.formatLatLng(dedupedPath[dedupedPath.length - 1]);
    // Intermediate waypoints only (no origin/destination) — getDirectionsBasic sends
    // waypoints exactly as-is without the withBoundaryWaypoints wrapping that
    // getDirections() uses, which was causing origin+destination to be duplicated
    // in the waypoints param and triggering BAD_REQUEST from the OLA Maps API.
    const intermediateWaypoints = dedupedPath.slice(1, -1).map((point) => this.formatLatLng(point));

    const requestId = ++this.waypointRequestId;
    this.olaMapsService.getDirectionsBasic({
      origin,
      destination,
      waypoints: intermediateWaypoints.length > 0 ? intermediateWaypoints : undefined,
      mode: 'driving',
      alternatives: false
    }).subscribe({
      next: (response: unknown) => {
        if (requestId !== this.waypointRequestId) {
          return;
        }
        const routeSummary = this.extractOlaRouteSummary(response);
        if (routeSummary?.legs?.length) {
          const routeLegs = this.normalizeOlaLegsForPath(routeSummary.legs, validPath.length);
          const distanceMeters = routeLegs.reduce((sum: number, leg: OlaRouteLegSummary) => sum + Number(leg.distance || 0), 0);
          const durationSeconds = routeLegs.reduce((sum: number, leg: OlaRouteLegSummary) => sum + Number(leg.duration || 0), 0);

          const legByPathIndex = new Map<number, OlaRouteLegSummary>();

          let olaLegIndex = 0;
          const sourceOlaLegs = routeSummary.legs || [];

          // Compute legs for validPath
          const validLegs: OlaRouteLegSummary[] = [];
          validPath.forEach((point, validIndex) => {
            if (validIndex < validPath.length - 1) {
              const nextPoint = validPath[validIndex + 1];
              const isDuplicate = point.lat === nextPoint.lat && point.lng === nextPoint.lng;

              if (isDuplicate) {
                validLegs.push({ distance: 0, duration: 0 });
              } else {
                const olaLeg = sourceOlaLegs[olaLegIndex++];
                validLegs.push({
                  distance: Number(olaLeg?.distance || 0),
                  duration: Number(olaLeg?.duration || 0)
                });
              }
            }
          });

          let validIndexCounter = 0;
          const pathWithLegMetrics = this.routePath.map((point, i) => {
            if (!this.isValidCoordinatePair(point.lat, point.lng)) {
              return { ...point, distance: 0, duration: 0 };
            }

            // If this is the last valid point, it has no outgoing leg
            if (validIndexCounter >= validPath.length - 1) {
              validIndexCounter++;
              return { ...point, distance: 0, duration: 0 };
            }

            const leg = validLegs[validIndexCounter];
            validIndexCounter++;
            return {
              ...point,
              distance: Number(leg?.distance || 0),
              duration: Number(leg?.duration || 0)
            };
          });

          this.routeKm = routeSummary.distanceKm > 0
            ? routeSummary.distanceKm
            : (distanceMeters > 0 ? Math.round((distanceMeters / 1000) * 100) / 100 : this.calculateStraightLineKm(validPath));
          this.routeEtaSeconds = durationSeconds;
          this.setRoutePathAndSegments(pathWithLegMetrics);
          return;
        }

        this.routeKm = routeSummary?.distanceKm && routeSummary.distanceKm > 0
          ? routeSummary.distanceKm
          : this.calculateStraightLineKm(validPath);
        this.routeEtaSeconds = routeSummary?.durationSeconds || 0;
      },
      error: (e: any) => {
        if (requestId !== this.waypointRequestId) {
          return;
        }
        console.error('Failed to fetch route from Ola Maps API', e);
        this.routeKm = this.calculateStraightLineKm(validPath);
        this.routeEtaSeconds = 0;
      }
    });
  }

  private extractOlaRouteSummary(response: unknown): OlaRouteSummary | null {
    const payload = response as Record<string, any>;
    const route = payload?.['routes']?.[0]
      || payload?.['data']?.['routes']?.[0]
      || payload?.['data']?.['data']?.['routes']?.[0];
    if (!route) {
      return null;
    }

    const legs = Array.isArray(route?.legs) ? route.legs : [];
    const legSummaries: OlaRouteLegSummary[] = legs.map((leg: any): OlaRouteLegSummary => ({
      distance: this.resolveDistanceMeters(leg?.distance ?? leg?.distanceMeters ?? leg?.distance_meters),
      duration: this.resolveDurationSeconds(leg?.duration ?? leg?.durationSeconds ?? leg?.duration_seconds)
    }));
    const distanceMeters = legSummaries.reduce((sum: number, leg: OlaRouteLegSummary) => sum + Number(leg.distance || 0), 0)
      || this.resolveDistanceMeters(route?.distance)
      || this.resolveDistanceMeters(route?.distanceMeters)
      || this.resolveDistanceMeters(route?.summary?.distance)
      || this.resolveDistanceMeters(route?.summary?.totalDistance);
    const durationSeconds = legSummaries.reduce((sum: number, leg: OlaRouteLegSummary) => sum + Number(leg.duration || 0), 0)
      || this.resolveDurationSeconds(route?.duration)
      || this.resolveDurationSeconds(route?.durationSeconds)
      || this.resolveDurationSeconds(route?.summary?.duration)
      || this.resolveDurationSeconds(route?.summary?.totalDuration);

    if (!(distanceMeters > 0) && !(durationSeconds > 0)) {
      return null;
    }

    return {
      distanceKm: distanceMeters > 0 ? Math.round((distanceMeters / 1000) * 100) / 100 : 0,
      durationSeconds: durationSeconds > 0 ? durationSeconds : 0,
      legs: legSummaries
    };
  }

  private normalizeOlaLegsForPath(legs: OlaRouteLegSummary[], pathPointCount: number): OlaRouteLegSummary[] {
    const expectedLegCount = Math.max(Number(pathPointCount || 0) - 1, 0);
    if (!expectedLegCount) {
      return [];
    }

    const normalizedLegs = (legs || [])
      .map((leg) => ({
        distance: Number(leg?.distance || 0),
        duration: Number(leg?.duration || 0)
      }))
      .filter((leg) => Number.isFinite(leg.distance) || Number.isFinite(leg.duration));
    const nonZeroLegs = normalizedLegs.filter((leg) => Number(leg.distance || 0) > 0 || Number(leg.duration || 0) > 0);
    const sourceLegs = nonZeroLegs.length >= expectedLegCount ? nonZeroLegs : normalizedLegs;
    const alignedLegs = sourceLegs.slice(0, expectedLegCount);

    while (alignedLegs.length < expectedLegCount) {
      alignedLegs.push({ distance: 0, duration: 0 });
    }

    return alignedLegs;
  }

  private sumNumericFields(rows: any[], fields: string[]): number {
    return (rows || []).reduce((sum, row) => {
      const value = fields.reduce((matched, field) => matched || this.resolveNumericValue(row?.[field]), 0);
      return sum + value;
    }, 0);
  }

  private resolveNumericValue(value: any): number {
    const rawValue = typeof value === 'object' && value !== null
      ? value?.value ?? value?.text ?? value?.seconds ?? value?.meters
      : value;
    const numericValue = Number(rawValue);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }

  private resolveDistanceMeters(value: any): number {
    const rawValue = typeof value === 'object' && value !== null
      ? value?.value ?? value?.meters ?? value?.text
      : value;
    const numericValue = Number(rawValue);
    if (Number.isFinite(numericValue)) {
      return numericValue;
    }

    if (typeof rawValue !== 'string') {
      return 0;
    }
    const match = rawValue.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(km|kilometer|kilometers|m|meter|meters)?/i);
    if (!match) {
      return 0;
    }
    const valueNumber = Number(match[1]);
    const unit = String(match[2] || 'm').toLowerCase();
    if (!Number.isFinite(valueNumber)) {
      return 0;
    }
    return unit.startsWith('km') || unit.startsWith('kilometer')
      ? valueNumber * 1000
      : valueNumber;
  }

  private resolveDurationSeconds(value: any): number {
    const rawValue = typeof value === 'object' && value !== null
      ? value?.value ?? value?.seconds ?? value?.text
      : value;
    const numericValue = Number(rawValue);
    if (Number.isFinite(numericValue)) {
      return numericValue;
    }

    if (typeof rawValue !== 'string') {
      return 0;
    }
    const normalized = rawValue.toLowerCase();
    const hours = Number(normalized.match(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours)/)?.[1] || 0);
    const minutes = Number(normalized.match(/(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes)/)?.[1] || 0);
    const seconds = Number(normalized.match(/(\d+(?:\.\d+)?)\s*(s|sec|secs|second|seconds)/)?.[1] || 0);
    return Math.round((hours * 3600) + (minutes * 60) + seconds);
  }

  private resolveEtaSeconds(value: any): number {
    if (typeof value === 'string') {
      const directNumeric = Number(value);
      if (Number.isFinite(directNumeric)) {
        return directNumeric;
      }
      const hours = Number(value.match(/(\d+(?:\.\d+)?)\s*h/i)?.[1] || 0);
      const minutes = Number(value.match(/(\d+(?:\.\d+)?)\s*m/i)?.[1] || 0);
      return Math.round((hours * 3600) + (minutes * 60));
    }
    return this.resolveNumericValue(value);
  }

  private formatEta(seconds: number): string {
    const totalMinutes = Math.round(Number(seconds || 0) / 60);
    if (!(totalMinutes > 0)) {
      return '0';
    }
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) {
      return `${hours}h ${minutes}m`;
    }
    if (hours) {
      return `${hours}h`;
    }
    return `${minutes}m`;
  }

  private formatLatLng(point: RouteLocationPoint): string {
    return `${point.lat},${point.lng}`;
  }

  private calculateStraightLineKm(points: RouteLocationPoint[]): number {
    let distanceKm = 0;
    for (let index = 1; index < (points || []).length; index++) {
      const previous = points[index - 1];
      const current = points[index];
      distanceKm += this.getDistanceBetweenPointsKm(previous.lat, previous.lng, current.lat, current.lng);
    }
    return Math.round(distanceKm * 100) / 100;
  }

  private getDistanceBetweenPointsKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (value: number) => (value * Math.PI) / 180;
    const earthRadiusKm = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return earthRadiusKm * c;
  }

  private extractPointFromJob(job: bookingJob, pointType: 'from' | 'to'): Omit<RouteLocationPoint, 'pickupWeight' | 'deliveryWeight' | 'distance' | 'duration' | 'loadCns' | 'unloadCns'> | null {
    if (pointType === 'from') {
      const location =
        this.normalizeToLabelString(job?.from) ||
        this.normalizeToLabelString(job?.sourceLocation?.locationName) ||
        this.normalizeToLabelString(job?.sourceLocation?.nameCode) ||
        this.normalizeToLabelString(job?.sourceLocation?.name) ||
        this.normalizeToLabelString(job?.bookingRequest?.consignor?.locationName) ||
        this.normalizeToLabelString(job?.bookingRequest?.consignor?.nameCode) ||
        this.normalizeToLabelString(job?.bookingRequest?.consignor?.name);
      const lat = Number(job?.sourceLatitude ?? job?.sourceLocation?.latitude ?? job?.bookingRequest?.consignor?.latitude);
      const lng = Number(job?.sourceLongitude ?? job?.sourceLocation?.longitude ?? job?.bookingRequest?.consignor?.longitude);
      if (!location) {
        return null;
      }
      return { location, lat: Number.isFinite(lat) ? lat : 0, lng: Number.isFinite(lng) ? lng : 0 };
    }

    const location =
      this.normalizeToLabelString(job?.to) ||
      this.normalizeToLabelString(job?.destinationLocation?.locationName) ||
      this.normalizeToLabelString(job?.destinationLocation?.nameCode) ||
      this.normalizeToLabelString(job?.destinationLocation?.name) ||
      this.normalizeToLabelString(job?.bookingRequest?.consignee?.locationName) ||
      this.normalizeToLabelString(job?.bookingRequest?.consignee?.nameCode) ||
      this.normalizeToLabelString(job?.bookingRequest?.consignee?.name);
    const lat = Number(job?.destinationLatitude ?? job?.destinationLocation?.latitude ?? job?.bookingRequest?.consignee?.latitude);
    const lng = Number(job?.destinationLongitude ?? job?.destinationLocation?.longitude ?? job?.bookingRequest?.consignee?.longitude);
    if (!location) {
      return null;
    }
    return { location, lat: Number.isFinite(lat) ? lat : 0, lng: Number.isFinite(lng) ? lng : 0 };
  }

  private getNormalizedLegBehavior(job: bookingJob): string {
    const behavior = String(job?.legBehavior || '').trim().toLowerCase();
    const hasPickup = behavior.includes('pickup');
    const hasDelivery = behavior.includes('delivery');
    const hasLinehaul = behavior.includes('linehaul');
    if (hasPickup && hasDelivery) {
      return 'pickup and delivery';
    }
    if (hasLinehaul) {
      return 'linehaul';
    }
    if (hasPickup) {
      return 'pickup';
    }
    if (hasDelivery) {
      return 'delivery';
    }
    return '';
  }

  private buildLocationKey(location: string, lat: number, lng: number): string {
    return `${String(location || '').trim().toLowerCase()}|${this.buildCoordinateKey(lat, lng)}`;
  }

  private buildCoordinateKey(lat: number, lng: number): string {
    return `${Number(lat).toFixed(6)}|${Number(lng).toFixed(6)}`;
  }

  private isValidCoordinate(value: number): boolean {
    return Number.isFinite(Number(value));
  }

  private isValidCoordinatePair(lat: number, lng: number): boolean {
    if (!this.isValidCoordinate(lat) || !this.isValidCoordinate(lng)) {
      return false;
    }
    const latitude = Number(lat);
    const longitude = Number(lng);
    const inRange = latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
    const isZeroCoordinate = latitude === 0 && longitude === 0;
    return inRange && !isZeroCoordinate;
  }

  onJobNameFilter(event: any): void {
    this.loadJobName(event?.filter ?? '');
  }

  private loadJobName(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.GET_ALL_BOOKINGJOBS;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'jobName',
      sortOrder: 'asc',
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    payload.filters = { jobType: 'TRANSPORT', status: "Due" };
    if (searchTerm) {
      payload.filters = { ...payload.filters, jobName: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.jobNameOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.jobName,
          labelGcNumber: item.jobName + '(' + item?.bookingRequest?.bookingNo + ')',
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.jobNameOptions = [];
      });
  }


  cleanObject(obj: any): any {
    return Object.fromEntries(
      Object.entries(obj).filter(([_, value]) => value)
    );
  }

  getTransportationJobs(f: any) {
    if (!this.canSearchTransportationJobs) {
      return;
    }
    const { jobName, mode, from, to, via, legBehavior, br, cn, consignee, customer } = this.cleanObject(f);
    const hasToFilters = Array.isArray(to) && to.length > 0;
    let filters: any = {
      jobName: jobName,
      mode: mode,
      source: from,
      destination: to,
      via: via,
      legBehavior: legBehavior
    };

    if (br) {
      filters["bookingRequest"] = { id: { in: br } };
    }

    if (cn) {
      filters["bookingRequest"] = { ...filters.bookingRequest, gcId: { in: cn } };
    }

    if (customer) {
      filters["bookingRequest"] = { ...filters.bookingRequest, customerId: { equals: customer } };
    }

    if (consignee) {
      filters["bookingRequest"] = { ...filters.bookingRequest, consigneeId: { equals: consignee } };
    }

    Object.keys(filters).forEach(
      key => filters[key] === undefined && delete filters[key]
    );
    this.searchBookingJobs(filters, this.searchText?.trim());

  }


  private searchBookingJobs(filters: any = {}, quickSearch: string = ''): void {
    const endpoint = environment.baseUrls.api + TRIP_ENDPOINTS.FETCH_TRIP_JOBS;
    this.clearRouteState();
    let payload: any = {
      ...filters
    };
    if (quickSearch) {
      payload = {
        ...payload,
        OR: [
          { jobName: { contains: quickSearch } },
          { bookingRequest: { bookingNo: { contains: quickSearch } } },
          { bookingRequest: { gcNumber: { contains: quickSearch } } }
        ]
      };
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        const scannedIds = new Set((this.plannedJobs || []).map((job: any) => job.id));
        const allJobs = (response?.data || []).map((item: any) => this.normalizeJobToTon({
          ...item
        }));
        this.eligibleJobs = allJobs.filter((job: any) => !scannedIds.has(job.id));
        this.filteredEligibleJobs = [...this.eligibleJobs];
        this.tableViewMode = 'focus';
        this.focusedTable = 'eligible';
        this.expandedTable = null;
      }, (error: any) => {
        this.eligibleJobs = [];
        this.filteredEligibleJobs = [];
      });
  }

  onScanSelected(rows: bookingJob[] | bookingJob) {
    let toScan: bookingJob[] = [];
    if (Array.isArray(rows)) {
      toScan = rows;
    } else if (rows) {
      toScan = [rows];
    }
    toScan.forEach(row => {
      const idx = this.eligibleJobs.findIndex(c => c.id === row.id);
      if (idx !== -1) {
        const consignment = this.eligibleJobs.splice(idx, 1)[0];
        if (!this.plannedJobs.some(job => job.id === consignment.id)) {
          this.plannedJobs.push({ ...consignment, selected: false });
        }
      }
    });
    this.filteredEligibleJobs = [...this.eligibleJobs];
    this.selectedJobs = [];
    this.rebuildRoutePlan();
    if (this.plannedJobs.length && this.tableViewMode !== 'side') {
      this.tableViewMode = 'focus';
      this.focusedTable = 'planned';
      this.expandedTable = null;
    }
    if (this.layoutMode === 'tabs' && this.plannedJobs.length) {
      this.activeTab = '1';
    }
  }

  onUndoScanSelected(rows: bookingJob[] | bookingJob) {
    let toUndo: bookingJob[] = [];
    if (Array.isArray(rows)) {
      toUndo = rows;
    } else if (rows) {
      toUndo = [rows];
    }
    toUndo.forEach(row => {
      row.selected = false;
      const idx = this.plannedJobs.findIndex(c => c.id === row.id);
      if (idx !== -1) {
        const consignment = this.plannedJobs.splice(idx, 1)[0];
      }
    });
    const newItems = toUndo.filter(
      undoItem => !this.eligibleJobs.some(job => job.id === undoItem.id)
    );
    this.eligibleJobs = [...this.eligibleJobs, ...newItems];
    this.filteredEligibleJobs = [...this.eligibleJobs];
    this.selectedPlannedJobs = [];
    this.rebuildRoutePlan();
    if (!this.plannedJobs.length && this.tableViewMode !== 'side') {
      this.focusedTable = 'eligible';
    }
  }

  onFormSubmit() {
    if (this.isSaving) {
      return;
    }
    const tripPlanStartDateCtrl = this.hubLoadingForm.get('tripPlanStartDate');
    const tripPlanStartDateVal = tripPlanStartDateCtrl?.value;
    const isTripPlanStartDateValid = !!tripPlanStartDateVal && (
      tripPlanStartDateVal instanceof Date
        ? !isNaN(tripPlanStartDateVal.getTime())
        : !isNaN(new Date(tripPlanStartDateVal).getTime())
    );

    if (!isTripPlanStartDateValid || tripPlanStartDateCtrl?.invalid) {
      tripPlanStartDateCtrl?.setErrors({ required: true });
      tripPlanStartDateCtrl?.markAsTouched();
      tripPlanStartDateCtrl?.markAsDirty();
      this.planningParamsCollapsed = false;
      this.utilityService.showWarn(
        this.t('errorMessages.tripPlannedStartDateRequired', 'Trip Planned Start Date is required'),
        this.t('buttons.close', 'Close')
      );
      return;
    }

    if (this.hubLoadingForm.invalid) {
      this.hubLoadingForm.markAllAsTouched();
      this.planningParamsCollapsed = false;
      this.utilityService.showWarn(
        this.t('errorMessages.fillRequiredFields', 'Please fill all required fields'),
        this.t('buttons.close', 'Close')
      );
      return;
    }

    let { mode, vehicleType, vehicleId, legBehavior, from, to, destination, settlementId, tripPlanStartDate } = this.hubLoadingForm.value;
    const driverId = this.hubLoadingForm.get('driverId')?.value;
    if (mode && mode === 'Road' && !vehicleType) {
      this.utilityService.showWarn(this.t('errorMessages.selectVehicleTypeRoad', 'Please select vehicle type for Road transport mode'), this.t('buttons.close', 'Close'));
      return;
    }
    if (this.isRouteLoading) {
      this.utilityService.showWarn(this.t('errorMessages.routeOptimizationInProgress', 'Route optimization is in progress. Please wait.'), this.t('buttons.close', 'Close'));
      return;
    }
    if (!this.routeSegments.length) {
      this.utilityService.showWarn(this.t('errorMessages.routeSegmentNotAvailable', 'Route segment is not available. Please plan jobs first.'), this.t('buttons.close', 'Close'));
      return;
    }
    let runningBalance = 0;
    const routeSegment = [...(this.routeSegments || [])].map((segment, index) => {
      runningBalance += Number(segment.pickupWeight || 0) - Number(segment.deliveryWeight || 0);
      if (Math.abs(runningBalance) < 0.0001) {
        runningBalance = 0;
      }
      return {
        sequence: index + 1,
        location: segment.location,
        lat: segment.lat,
        lng: segment.lng,
        pickupWeight: Number(segment.pickupWeight || 0),
        distance: Number(segment.distance || 0),//in meters
        duration: Number(segment.duration || 0), // in seconds
        deliveryWeight: Number(segment.deliveryWeight || 0),
        loadCns: this.normalizeCnList(segment.loadCns).map(cn => this.extractCnString(cn)),
        unloadCns: this.normalizeCnList(segment.unloadCns).map(cn => this.extractCnString(cn)),
        balanceWeight: runningBalance
      };
    });
    const routeValidation = this.validateRouteSequence(this.routeSegments || []);
    if (!routeValidation.valid) {
      this.utilityService.showWarn(routeValidation.message, this.t('buttons.close', 'Close'));
      return;
    }
    const formattedTripPlanStartDate = tripPlanStartDate
      ? (tripPlanStartDate instanceof Date ? tripPlanStartDate.toISOString() : new Date(tripPlanStartDate).toISOString())
      : undefined;

    let Payload = {
      transportMode: mode,
      vehicleTypeId: vehicleType,
      vehicleId,
      driverId,
      ownershipType: this.vehicleOwnershipType || undefined,
      tripSheetId: this.vehicleOwnershipType === 'Own' ? settlementId : undefined,
      tripPlanStartDate: formattedTripPlanStartDate,
      loadStatus: "LOADED",
      source: from,
      destination: destination,
      routeName: this.routeSummaryText,
      routeKm: this.routeKm,
      routeEta: this.routeEtaLabel,
      routeEtaSeconds: this.routeEtaSeconds,
      routeSegment,
      via: to,
      legBehavior,
      jobIds: this.plannedJobs.map(j => j.id)
    }
    Payload = this.cleanObject(Payload);

    const maxLoadKg = Number(this.plannedMaxLoad || 0);
    const capacityKg = Number(this.vehicleCapacityKg || 0);

    if (capacityKg > 0 && maxLoadKg > capacityKg) {
      const diffKg = (maxLoadKg - capacityKg).toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
      const maxLoadStr = maxLoadKg.toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
      const capStr = capacityKg.toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');

      this.confirmationService.confirm({
        header: this.t('dialogs.vehicleCapacityWarning', 'Vehicle Capacity Exceeded Warning'),
        message: `Planned Max Load (${maxLoadStr} ${this.weightUomLabel}) exceeds Vehicle Capacity (${capStr} ${this.weightUomLabel}) by ${diffKg} ${this.weightUomLabel}. Do you want to proceed?`,
        icon: 'pi pi-exclamation-triangle',
        accept: () => {
          this.executeTripSave(Payload);
        }
      });
      return;
    }

    this.executeTripSave(Payload);
  }

  private executeTripSave(payload: any = {}): void {
    if (this.isEditMode && this.editTripId) {
      this.updateTripPlanning(this.editTripId, payload);
      return;
    }
    this.allocate(payload);
  }


  private navigateToTripListAfterSave(response: any, fallbackId?: string): void {
    const candidates = [
      response?.data?.data,
      response?.data?.trip,
      response?.data,
      response?.trip,
      response
    ];
    let tripNo = this.tripNumber || '';
    let tripId = fallbackId || '';
    for (const c of candidates) {
      if (!c) continue;
      const item = Array.isArray(c) ? c[0] : c;
      if (!item || typeof item !== 'object') continue;
      if (!tripNo && (item.tripNumber || item.tripNo)) {
        tripNo = String(item.tripNumber || item.tripNo).trim();
      }
      if (!tripId && (item.id || item.tripId)) {
        tripId = String(item.id || item.tripId).trim();
      }
      if (tripNo && tripId) break;
    }
    if (!tripNo && typeof response?.message === 'string') {
      const match = response.message.match(/Trip\s+([A-Za-z0-9\-_/]+)/i);
      if (match && match[1]) {
        tripNo = match[1].trim();
      }
    }

    if (tripNo || tripId) {
      this.listStateService.save('TRIP', {
        filterModel: null,
        sortModel: null,
        page: 1,
        searchString: tripNo || '',
        selectedRow: { id: tripId, tripNumber: tripNo, tripNo }
      });
    }

    this.route.navigate(['/masterData/fleet/trip'], {
      queryParams: {
        ...(tripNo ? { tripNumber: tripNo, search: tripNo } : {}),
        ...(tripId ? { tripId } : {})
      }
    });
  }
  private updateTripPlanning(tripId: string, payload: any = {}): void {
    const endpoint = `${environment.baseUrls.api}${TRIP_ENDPOINTS.UPDATE}/${tripId}`;
    this.isSaving = true;
    this.commonFunctionService.putApi(endpoint, payload)
      .subscribe((response: any) => {
        this.isSaving = false;
        this.utilityService.showSuccess(response?.message || this.t('info.tripUpdatedSuccess', 'Trip updated successfully'), this.t('buttons.close', 'Close'));
        this.saveSuccess.emit(response);
        if (!this.isDialog) {
          this.navigateToTripListAfterSave(response, tripId);
        }
      }, () => {
        this.isSaving = false;
      });
  }

  private allocate(payload: any = {}): void {
    const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.ALLOCATE_BOOKINGJOBS;
    this.isSaving = true;
    this.commonFunctionService.postApi(endpoint, payload)
      .subscribe((response: any) => {
        this.isSaving = false;
        this.utilityService.showSuccess(response?.message || this.t('info.tripAllocatedSuccess', 'Trip allocated successfully'), this.t('buttons.close', 'Close'));
        this.saveSuccess.emit(response);
        if (!this.isDialog) {
          this.navigateToTripListAfterSave(response);
        }
      }, (error: any) => {
        this.isSaving = false;
        // this.utilityService.showError(error.message||'Error allocating booking jobs',error.status || 'Unknown error');
      });
  }

}




