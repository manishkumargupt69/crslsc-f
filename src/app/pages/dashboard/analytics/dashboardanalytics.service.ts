import { Injectable, inject } from '@angular/core';
import { Observable, of, forkJoin } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ApiClientService } from '@/core/api/api-client.service';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  JOB_SHEET_MANAGMENT_ENDPOINTS,
  GSRN_ENDPOINTS,
  BOOKING_ENDPOINTS,
  ORM_FLEET_MAINTENANCE,
  VEHICLE_ENDPOINTS,
  PROCUREMENT_FLOW_ENDPOINTS,
  TRIP_ADVANCE_ENDPOINTS
} from '@/apiEndPoint';

export interface DashboardFilterState {
  hub: string;
  fleetType: string;
  timeRange: 'today' | '7days' | 'month' | 'year';
}

export interface MetricCardStat {
  label: string;
  value: string | number;
  badgeClass?: string;
  color?: string;
  tooltip?: string;
}

export interface MetricCardData {
  title: string;
  titleKey?: string;
  subtitle: string;
  mainValue: string | number;
  mainLabel?: string;
  mainTooltip?: string;
  highlightBadge: string;
  badgeType: 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'warn' | 'secondary' | 'contrast';
  badgeTooltip?: string;
  icon: string;
  iconBoxClass?: string;
  trendText?: string;
  trendIcon?: string;
  trendTooltip?: string;
  accentColor: string;
  stats: MetricCardStat[];
  routeLink?: string;
  isLoading?: boolean;
}

export interface ExceptionRow {
  id: string;
  refNo: string;
  entityName: string;
  secondaryInfo: string;
  routeOrLocation: string;
  timeOrDate: string;
  badgeLabel: string;
  badgeSeverity: 'success' | 'warn' | 'danger' | 'info' | 'secondary' | 'contrast';
  actionLabel: string;
  actionRoute: string;
  queryParams?: Record<string, any>;
}

export interface DashboardAnalyticsState {
  filter: DashboardFilterState;
  kpiCards: {
    operations: MetricCardData;
    bookings: MetricCardData;
    jobSheets: MetricCardData;
    procurement: MetricCardData;
    financials?: MetricCardData;
  };
  charts: {
    tripFunnel: any;
    bookingCapacity: any;
    workshopSeverity: any;
    procurementVelocity: any;
    financialVariance: any;
  };
  workshopMaintenance?: WorkshopOrmMaintenanceData;
  procurementFlow?: ProcurementFlowStateData;
  tripAdvanceFinance?: TripAdvanceFinancialState;
  exceptions: {
    delayedTrips: ExceptionRow[];
    vehiclesWithoutChallan: ExceptionRow[];
    breakdownJobSheets: ExceptionRow[];
    pendingProcurement: ExceptionRow[];
    unsettledTrips: ExceptionRow[];
  };
}

export interface MaintenanceTypeItem {
  typeId?: string;
  typeName?: string;
  typeCode?: string;
  count?: number;
}

export interface MaintenanceTypeSummary {
  total?: number;
  byType?: MaintenanceTypeItem[];
}

export interface MaintenanceCategoryBreakdown {
  category: string;
  total: number;
  jobSheetCount: number;
  ormCount: number;
  percentage: number;
  color: string;
  icon: string;
}

export interface WorkshopOrmMaintenanceData {
  jobSheetTotal: number;
  ormTotal: number;
  grandTotal: number;
  jobSheetPercentage: number;
  ormPercentage: number;
  categories: MaintenanceCategoryBreakdown[];
  charts: {
    combined: any;
    jobSheets: any;
    orm: any;
  };
}

export interface OrmSearchPayload {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  select?: Record<string, boolean>;
  search?: string;
  filters?: Record<string, any>;
}

export interface OrmSearchResponse {
  status?: string;
  message?: string;
  data: {
    data?: any[];
    totalRecords?: number;
    totalPages?: number;
    currentPage?: number;
    typeSummary?: MaintenanceTypeSummary;
    statusSummary?: any;
  };
}

// Vehicle search payload & response contracts
export interface VehicleStatusItem {
  statusId?: string;
  statusName?: string;
  statusCode?: string;
  count?: number;
}

export interface VehicleStatusSummary {
  total?: number;
  byStatus?: VehicleStatusItem[];
}

export interface VehicleSearchPayload {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  filters?: Record<string, any>;
}

export interface VehicleSearchResponse {
  status: string;
  message?: string;
  data: {
    data?: any[];
    totalRecords?: number;
    totalPages?: number;
    currentPage?: number;
    statusSummary?: VehicleStatusSummary;
  };
}

// JobSheet search payload & response contracts
export interface JobSheetStatusItem {
  statusId?: string;
  statusName?: string;
  statusCode?: string;
  count?: number;
}

export interface JobSheetStatusSummary {
  total?: number;
  byStatus?: JobSheetStatusItem[];
}

export interface JobSheetSearchPayload {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  filters?: Record<string, any>;
  include?: Record<string, any>;
}

export interface JobSheetSearchResponse {
  status?: string;
  message?: string;
  data: {
    data?: any[];
    totalRecords?: number;
    totalPages?: number;
    currentPage?: number;
    statusSummary?: JobSheetStatusSummary;
    typeSummary?: MaintenanceTypeSummary;
  };
}

// Booking search payload & response contracts
export interface BookingStatusItem {
  statusId?: string;
  statusName?: string;
  statusCode?: string;
  count?: number;
}

export interface BookingStatusSummary {
  total?: number;
  byStatus?: BookingStatusItem[];
}

export interface BookingSearchPayload {
  page?: number;
  limit?: number;
  select?: Record<string, boolean>;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  filters?: Record<string, any>;
}

export interface BookingSearchResponse {
  status?: string;
  message?: string;
  data: {
    data?: any[];
    totalRecords?: number;
    totalPages?: number;
    currentPage?: number;
    statusSummary?: BookingStatusSummary;
  };
}

// GSRN search payload & response contracts
export interface GsrnStatusItem {
  statusId?: string;
  statusName?: string;
  statusCode?: string;
  count?: number;
}

export interface GsrnStatusSummary {
  total?: number;
  byStatus?: GsrnStatusItem[];
}

export interface GsrnSearchPayload {
  page?: number;
  limit?: number;
  select?: Record<string, boolean>;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  filters?: Record<string, any>;
}

export interface GsrnSearchResponse {
  status?: string;
  message?: string;
  data: {
    data?: any[];
    totalRecords?: number;
    totalPages?: number;
    currentPage?: number;
    statusSummary?: GsrnStatusSummary;
  };
}

// Procurement flow count payload & response contracts
export interface ProcurementFlowPayload {
  page?: number;
  limit?: number;
  fromDate?: string;
  toDate?: string;
  filters?: Record<string, any>;
}

export interface ProcurementFlowData {
  prCount?: number;
  rfqCount?: number;
  poCount?: number;
  gsrnCount?: number;
}

export interface ProcurementFlowResponse {
  status?: string;
  message?: string;
  data: ProcurementFlowData;
}

export interface ProcurementFlowStateData {
  prCount: number;
  rfqCount: number;
  poCount: number;
  gsrnCount: number;
  total: number;
}

// Trip Advance Summary payload & response contracts
export interface TripAdvanceOverallData {
  totalRequests: number;
  totalRequestedAmount: number;
  totalApprovedAmount: number;
  totalDisbursedAmount: number;
  totalBalanceAmount: number;
  totalRequestedLitre: number;
  totalDisbursedLitre: number;
  totalBalanceLitre: number;
}

export interface TripAdvanceTypeItem {
  advanceTypeId?: string;
  advanceTypeName?: string;
  advanceTypeCode?: string;
  totalRequests?: number;
  totalRequestedAmount?: number;
  totalApprovedAmount?: number;
  totalDisbursedAmount?: number;
  totalBalanceAmount?: number;
  totalRequestedLitre?: number;
  totalDisbursedLitre?: number;
  totalBalanceLitre?: number;
}

export interface TripAdvanceSummaryPayload {
  page?: number;
  limit?: number;
  fromDate?: string;
  toDate?: string;
  search?: string;
  filters?: Record<string, any>;
}

export interface TripAdvanceSummaryData {
  data: TripAdvanceOverallData;
  byAdvanceType: TripAdvanceTypeItem[];
}

export interface TripAdvanceSummaryResponse {
  status?: string;
  message?: string;
  data: TripAdvanceSummaryData;
}

export interface ProcessedAdvanceCategory {
  typeName: string;
  typeCode: string;
  requests: number;
  requestedAmount: number;
  approvedAmount: number;
  disbursedAmount: number;
  balanceAmount: number;
  requestedLitre: number;
  disbursedLitre: number;
  disbursedPercentage: number;
  color: string;
  icon: string;
}

export interface TripAdvanceFinancialState {
  overall: TripAdvanceOverallData;
  categories: ProcessedAdvanceCategory[];
  chartData: any;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardAnalyticsService {
  private readonly apiClient = inject(ApiClientService);
  private readonly translationService = inject(TranslationService);

  private readonly t = (key: string, fallback: string): string => {
    return this.translationService.translate(key, fallback);
  };

  /**
   * Search Vehicles and retrieve live fleet status summary
   * Endpoint: vehicle/search-vehicle
   */
  getVehicleStatusSummary(payload?: Partial<VehicleSearchPayload>): Observable<VehicleSearchResponse> {
    const defaultPayload: VehicleSearchPayload = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      ...payload
    };
    return this.apiClient.post<VehicleSearchResponse>(VEHICLE_ENDPOINTS.GET_ALL, defaultPayload);
  }

  /**
   * Search Job Sheets and retrieve live workshop status summary
   * Endpoint: jobSheet/search-jobSheet
   */
  getJobSheetStatusSummary(payload?: Partial<JobSheetSearchPayload>): Observable<JobSheetSearchResponse> {
    const defaultPayload: JobSheetSearchPayload = {
      page: 1,
      limit: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      search: '',
      filters: {},
      include: {
        status: {
          select: {
            codeValue: true
          }
        }
      },
      ...payload
    };
    return this.apiClient.post<JobSheetSearchResponse>(JOB_SHEET_MANAGMENT_ENDPOINTS.GET_ALL, defaultPayload);
  }

  /**
   * Search Bookings and retrieve live booking status summary
   * Endpoint: booking/search-booking
   */
  getBookingStatusSummary(payload?: Partial<BookingSearchPayload>): Observable<BookingSearchResponse> {
    const defaultPayload: BookingSearchPayload = {
      page: 1,
      limit: 1,
      select: {
        bookingNo: true
      },
      ...payload
    };
    return this.apiClient.post<BookingSearchResponse>(BOOKING_ENDPOINTS.GET_ALL, defaultPayload);
  }

  /**
   * Search GSRN and retrieve live procurement inward status summary
   * Endpoint: gsrn/search-gsrn
   */
  getGsrnStatusSummary(payload?: Partial<GsrnSearchPayload>): Observable<GsrnSearchResponse> {
    const defaultPayload: GsrnSearchPayload = {
      page: 1,
      limit: 1,
      select: {
        id: true
      },
      ...payload
    };
    return this.apiClient.post<GsrnSearchResponse>(GSRN_ENDPOINTS.GET_ALL, defaultPayload);
  }

  /**
   * Search On-Road Maintenance (ORM) and retrieve live roadside maintenance summary
   * Endpoint: onRoadMaintenance/search-onRoadMaintenance
   */
  getOrmStatusSummary(payload?: Partial<OrmSearchPayload>): Observable<OrmSearchResponse> {
    const defaultPayload: OrmSearchPayload = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        id: true
      },
      ...payload
    };
    return this.apiClient.post<OrmSearchResponse>(ORM_FLEET_MAINTENANCE.GET_ALL, defaultPayload);
  }

  /**
   * Search Procurement Flow and retrieve count across stages (PR, RFQ, PO, GSRN)
   * Endpoint: pr/procurement-flow-count
   */
  getProcurementFlowCount(payload?: Partial<ProcurementFlowPayload>): Observable<ProcurementFlowResponse> {
    const defaultPayload: ProcurementFlowPayload = {
      page: 1,
      limit: 1,
      ...payload
    };
    return this.apiClient.post<ProcurementFlowResponse>(PROCUREMENT_FLOW_ENDPOINTS.FLOW_COUNT, defaultPayload);
  }

  /**
   * Build chart dataset for Procurement Velocity Flow
   */
  buildProcurementVelocityChart(pr: number, rfq: number, po: number, gsrn: number): any {
    return {
      labels: [
        this.t('label.prRequisitions', 'PR Requisitions'),
        this.t('label.rfqBids', 'RFQ Bids'),
        this.t('label.poApproved', 'PO Approved'),
        this.t('label.gsrnInward', 'GSRN Inward')
      ],
      datasets: [
        {
          label: this.t('label.procurementItemsCount', 'Procurement Items Count'),
          backgroundColor: ['#0c3155', '#0f8f8e', '#10b981', '#f59e0b'],
          hoverBackgroundColor: ['#08223c', '#0c7372', '#059669', '#d97706'],
          data: [pr, rfq, po, gsrn],
          borderRadius: 6,
          barPercentage: 0.55,
          categoryPercentage: 0.7
        }
      ]
    };
  }

  /**
   * Search Trip Advance and retrieve live summary by advance type
   * Endpoint: tripAdvanceRequest/advance-type-summary
   */
  getTripAdvanceTypeSummary(payload?: Partial<TripAdvanceSummaryPayload>): Observable<TripAdvanceSummaryResponse> {
    const defaultPayload: TripAdvanceSummaryPayload = {
      page: 1,
      limit: 1,
      ...payload
    };
    return this.apiClient.post<TripAdvanceSummaryResponse>(TRIP_ADVANCE_ENDPOINTS.ADVANCE_TYPE_SUMMARY, defaultPayload);
  }

  /**
   * Build grouped bar chart for Trip Advance Financial Overview (Requested vs Approved vs Disbursed)
   */
  buildTripAdvanceChart(categories: ProcessedAdvanceCategory[]): any {
    return {
      labels: categories.map((c) => c.typeName),
      datasets: [
        {
          label: this.t('label.requestedAmount', 'Requested'),
          backgroundColor: '#0c3155',
          hoverBackgroundColor: '#08223c',
          data: categories.map((c) => c.requestedAmount),
          borderRadius: 6,
          barPercentage: 0.75,
          categoryPercentage: 0.65
        },
        {
          label: this.t('label.approvedAmount', 'Approved'),
          backgroundColor: '#0f8f8e',
          hoverBackgroundColor: '#0c7372',
          data: categories.map((c) => c.approvedAmount),
          borderRadius: 6,
          barPercentage: 0.75,
          categoryPercentage: 0.65
        },
        {
          label: this.t('label.disbursedAmount', 'Disbursed'),
          backgroundColor: '#10b981',
          hoverBackgroundColor: '#059669',
          data: categories.map((c) => c.disbursedAmount),
          borderRadius: 6,
          barPercentage: 0.75,
          categoryPercentage: 0.65
        }
      ]
    };
  }

  /**
   * Process and aggregate Trip Advance data by advance type
   */
  processTripAdvanceData(rawOverall?: any, rawTypes?: TripAdvanceTypeItem[]): TripAdvanceFinancialState {
    const summary = rawOverall?.data ? rawOverall.data : rawOverall;
    const overall: TripAdvanceOverallData = {
      totalRequests: Number(summary?.totalRequests ?? 0),
      totalRequestedAmount: Number(summary?.totalRequestedAmount ?? 0),
      totalApprovedAmount: Number(summary?.totalApprovedAmount ?? 0),
      totalDisbursedAmount: Number(summary?.totalDisbursedAmount ?? 0),
      totalBalanceAmount: Number(summary?.totalBalanceAmount ?? 0),
      totalRequestedLitre: Number(summary?.totalRequestedLitre ?? 0),
      totalDisbursedLitre: Number(summary?.totalDisbursedLitre ?? 0),
      totalBalanceLitre: Number(summary?.totalBalanceLitre ?? 0)
    };

    const extractedTypes = rawTypes?.length
      ? rawTypes
      : (rawOverall?.byAdvanceType?.length
        ? rawOverall.byAdvanceType
        : (summary?.byAdvanceType?.length ? summary.byAdvanceType : null));
    const typeList: TripAdvanceTypeItem[] = extractedTypes || [];

    const categoryMap = new Map<string, ProcessedAdvanceCategory>();

    const getIconAndColor = (name: string): { icon: string; color: string } => {
      const lower = name.toLowerCase();
      if (lower.includes('fuel') || lower.includes('diesel')) {
        return { icon: 'pi pi-bolt', color: '#f59e0b' };
      }
      if (lower.includes('route') || lower.includes('toll') || lower.includes('trip')) {
        return { icon: 'pi pi-map-marker', color: '#0f8f8e' };
      }
      if (lower.includes('driver') || lower.includes('bata') || lower.includes('salary')) {
        return { icon: 'pi pi-user', color: '#6366f1' };
      }
      if (lower.includes('repair') || lower.includes('maint')) {
        return { icon: 'pi pi-wrench', color: '#ef4444' };
      }
      return { icon: 'pi pi-tag', color: '#8b5cf6' };
    };

    for (const item of typeList) {
      const typeName = (item?.advanceTypeName || item?.advanceTypeCode || 'Advance').trim();
      const reqAmt = Number(item?.totalRequestedAmount) || 0;
      const appAmt = Number(item?.totalApprovedAmount) || 0;
      const disbAmt = Number(item?.totalDisbursedAmount) || 0;
      const balAmt = Number(item?.totalBalanceAmount) || 0;
      const reqLit = Number(item?.totalRequestedLitre) || 0;
      const disbLit = Number(item?.totalDisbursedLitre) || 0;
      const reqs = Number(item?.totalRequests) || 0;

      const existing = categoryMap.get(typeName);
      if (existing) {
        existing.requests += reqs;
        existing.requestedAmount += reqAmt;
        existing.approvedAmount += appAmt;
        existing.disbursedAmount += disbAmt;
        existing.balanceAmount += balAmt;
        existing.requestedLitre += reqLit;
        existing.disbursedLitre += disbLit;
        existing.disbursedPercentage = existing.approvedAmount > 0
          ? Math.round((existing.disbursedAmount / existing.approvedAmount) * 100)
          : 0;
      } else {
        const { icon, color } = getIconAndColor(typeName);
        categoryMap.set(typeName, {
          typeName,
          typeCode: item?.advanceTypeCode || typeName,
          requests: reqs,
          requestedAmount: reqAmt,
          approvedAmount: appAmt,
          disbursedAmount: disbAmt,
          balanceAmount: balAmt,
          requestedLitre: reqLit,
          disbursedLitre: disbLit,
          disbursedPercentage: appAmt > 0 ? Math.round((disbAmt / appAmt) * 100) : 0,
          color,
          icon
        });
      }
    }

    const categories = Array.from(categoryMap.values());
    const chartData = this.buildTripAdvanceChart(categories);

    return {
      overall,
      categories,
      chartData
    };
  }

  /**
   * Process and aggregate JobSheet (Workshop In-Bay) and ORM (On-Road Maintenance) type summaries
   */
  createWorkshopOrmData(
    jsTypeSummary?: MaintenanceTypeSummary,
    ormTypeSummary?: MaintenanceTypeSummary
  ): WorkshopOrmMaintenanceData {
    const jsTypes: MaintenanceTypeItem[] = jsTypeSummary?.byType?.length
      ? jsTypeSummary.byType
      : [];

    const ormTypes: MaintenanceTypeItem[] = ormTypeSummary?.byType?.length
      ? ormTypeSummary.byType
      : [];

    let jsTotal = jsTypeSummary?.total ?? 0;
    if (!jsTotal && jsTypes.length) {
      jsTotal = jsTypes.reduce((acc, curr) => acc + (Number(curr?.count) || 0), 0);
    }

    let ormTotal = ormTypeSummary?.total ?? 0;
    if (!ormTotal && ormTypes.length) {
      ormTotal = ormTypes.reduce((acc, curr) => acc + (Number(curr?.count) || 0), 0);
    }

    const grandTotal = jsTotal + ormTotal;

    let accidentJs = 0;
    let breakdownJs = 0;
    let preventiveJs = 0;

    for (const item of jsTypes) {
      const code = (item?.typeCode || '').trim().toUpperCase();
      const name = (item?.typeName || '').trim().toUpperCase();
      const count = Number(item?.count) || 0;

      if (code.includes('ACCIDENT') || name.includes('ACCIDENT')) {
        accidentJs += count;
      } else if (code.includes('BREAKDOWN') || name.includes('BREAKDOWN')) {
        breakdownJs += count;
      } else if (code.includes('PREVENT') || name.includes('PREVENT')) {
        preventiveJs += count;
      }
    }

    let accidentOrm = 0;
    let breakdownOrm = 0;
    let emergencyOrm = 0;

    for (const item of ormTypes) {
      const code = (item?.typeCode || '').trim().toUpperCase();
      const name = (item?.typeName || '').trim().toUpperCase();
      const count = Number(item?.count) || 0;

      if (code.includes('ACCIDENT') || name.includes('ACCIDENT')) {
        accidentOrm += count;
      } else if (code.includes('BREAKDOWN') || name.includes('BREAKDOWN')) {
        breakdownOrm += count;
      } else if (code.includes('EMERGENCY') || name.includes('EMERGENCY')) {
        emergencyOrm += count;
      }
    }

    const accidentTotal = accidentJs + accidentOrm;
    const breakdownTotal = breakdownJs + breakdownOrm;
    const preventiveTotal = preventiveJs;
    const emergencyTotal = emergencyOrm;

    const categories: MaintenanceCategoryBreakdown[] = [
      {
        category: this.t('label.accidentRepairs', 'Accident'),
        total: accidentTotal,
        jobSheetCount: accidentJs,
        ormCount: accidentOrm,
        percentage: grandTotal > 0 ? Math.round((accidentTotal / grandTotal) * 100) : 0,
        color: '#ef4444',
        icon: 'pi pi-exclamation-triangle'
      },
      {
        category: this.t('label.breakdowns', 'Breakdown'),
        total: breakdownTotal,
        jobSheetCount: breakdownJs,
        ormCount: breakdownOrm,
        percentage: grandTotal > 0 ? Math.round((breakdownTotal / grandTotal) * 100) : 0,
        color: '#f59e0b',
        icon: 'pi pi-wrench'
      },
      {
        category: this.t('label.preventiveMaintenanceType', 'Preventive'),
        total: preventiveTotal,
        jobSheetCount: preventiveJs,
        ormCount: 0,
        percentage: grandTotal > 0 ? Math.round((preventiveTotal / grandTotal) * 100) : 0,
        color: '#10b981',
        icon: 'pi pi-shield'
      },
      {
        category: this.t('label.emergencyRepairs', 'Emergency'),
        total: emergencyTotal,
        jobSheetCount: 0,
        ormCount: emergencyOrm,
        percentage: grandTotal > 0 ? Math.round((emergencyTotal / grandTotal) * 100) : 0,
        color: '#8b5cf6',
        icon: 'pi pi-bolt'
      }
    ];

    const combinedChart = {
      labels: categories.map((c) => `${c.category} (${c.total})`),
      datasets: [
        {
          data: categories.map((c) => c.total),
          backgroundColor: categories.map((c) => c.color),
          hoverBackgroundColor: ['#dc2626', '#d97706', '#059669', '#7c3aed'],
          borderWidth: 2
        }
      ]
    };

    const jobSheetsChart = {
      labels: jsTypes.map((t) => `${t.typeName || 'Type'} (${t.count || 0})`),
      datasets: [
        {
          data: jsTypes.map((t) => Number(t.count) || 0),
          backgroundColor: ['#10b981', '#ef4444', '#f59e0b', '#64748b'],
          hoverBackgroundColor: ['#059669', '#dc2626', '#d97706', '#475569'],
          borderWidth: 2
        }
      ]
    };

    const ormChart = {
      labels: ormTypes.map((t) => `${t.typeName || 'Type'} (${t.count || 0})`),
      datasets: [
        {
          data: ormTypes.map((t) => Number(t.count) || 0),
          backgroundColor: ['#ef4444', '#f59e0b', '#8b5cf6', '#0f8f8e'],
          hoverBackgroundColor: ['#dc2626', '#d97706', '#7c3aed', '#0d9488'],
          borderWidth: 2
        }
      ]
    };

    const jobSheetPercentage = grandTotal > 0 ? Math.round((jsTotal / grandTotal) * 100) : 0;
    const ormPercentage = grandTotal > 0 ? Math.round((ormTotal / grandTotal) * 100) : 0;

    return {
      jobSheetTotal: jsTotal,
      ormTotal: ormTotal,
      grandTotal,
      jobSheetPercentage,
      ormPercentage,
      categories,
      charts: {
        combined: combinedChart,
        jobSheets: jobSheetsChart,
        orm: ormChart
      }
    };
  }

  /**
   * Fetch unified dashboard analytics state combining live APIs with graceful fallbacks
   */
  getDashboardData(filter: DashboardFilterState): Observable<DashboardAnalyticsState> {
    return forkJoin({
      vehicleSummary: this.getVehicleStatusSummary().pipe(
        catchError(() => of(null))
      ),
      bookingSummary: this.getBookingStatusSummary().pipe(
        catchError(() => of(null))
      ),
      jobSheetSummary: this.getJobSheetStatusSummary().pipe(
        catchError(() => of(null))
      ),
      ormSummary: this.getOrmStatusSummary().pipe(
        catchError(() => of(null))
      ),
      gsrnSummary: this.getGsrnStatusSummary().pipe(
        catchError(() => of(null))
      ),
      procurementFlow: this.getProcurementFlowCount().pipe(
        catchError(() => of(null))
      )
    }).pipe(
      map((responses) => this.buildState(filter, responses)),
      catchError(() => of(this.buildDefaultState(filter)))
    );
  }

  private buildState(filter: DashboardFilterState, raw: any): DashboardAnalyticsState {
    const state = this.buildDefaultState(filter);

    // 1. Process Operations & Fleet (vehicle/search-vehicle statusSummary)
    const vSummary = raw?.vehicleSummary?.data?.statusSummary || raw?.vehicleSummary?.statusSummary;
    const vTotal = vSummary?.total ?? raw?.vehicleSummary?.data?.totalRecords ?? 0;
    const vStatusList: VehicleStatusItem[] = vSummary?.byStatus || [];

    let dndCount = 0;
    let inTripCount = 0;
    let availableCount = 0;
    let maintenanceCount = 0;

    for (const item of vStatusList) {
      const code = (item?.statusCode || '').trim().toUpperCase();
      const name = (item?.statusName || '').trim().toUpperCase();
      const count = Number(item?.count) || 0;

      if (code === 'DNA' || code === 'DND' || name === 'DNA' || name === 'DND' || name.includes('DO NOT')) {
        dndCount += count;
      } else if (code === 'IN TRIP' || code === 'IN_TRIP' || name === 'IN TRIP' || name.includes('TRIP')) {
        inTripCount += count;
      } else if (code === 'AVAILABLE' || name === 'AVAILABLE') {
        availableCount += count;
      } else if (code === 'MAINTENANCE' || name === 'MAINTENANCE') {
        maintenanceCount += count;
      }
    }

    state.kpiCards.operations = {
      title: 'Operations & Fleet',
      titleKey: 'label.operationsFleet',
      subtitle: 'Fleet Availability & On-Road Utilization',
      mainValue: vTotal.toLocaleString(),
      mainLabel: this.t('label.totalVehicles', 'Total Vehicles'),
      mainTooltip: `${this.t('label.totalVehiclesTooltip', 'Total registered fleet vehicles across all branches')}: ${vTotal.toLocaleString()}`,
      highlightBadge: `${inTripCount.toLocaleString()} ${this.t('label.inTrip', 'In Trip')}`,
      badgeType: 'info',
      badgeTooltip: `${inTripCount.toLocaleString()} ${this.t('label.inTripVehiclesTooltip', 'Vehicles currently on road in trip')}`,
      icon: 'pi pi-truck',
      iconBoxClass: 'bg-teal-50 text-teal-700',
      trendText: inTripCount > 0 ? `${inTripCount} In Trip • ${availableCount} Available` : '',
      trendIcon: 'pi pi-arrow-up-right text-emerald-600',
      trendTooltip: 'Weekly active fleet utilization and dispatch momentum',
      accentColor: '#0f8f8e',
      routeLink: '/masterData/fleet/vehicle',
      stats: [
        {
          label: this.t('label.availableVehicles', 'Available'),
          value: availableCount.toLocaleString(),
          badgeClass: 'stat-available',
          tooltip: `${availableCount.toLocaleString()} ${this.t('label.availableVehiclesTooltip', 'Vehicles ready and available for trip assignment')}`
        },
        {
          label: this.t('label.dnd', 'DND'),
          value: dndCount.toLocaleString(),
          badgeClass: 'stat-dnd',
          tooltip: `${dndCount.toLocaleString()} ${this.t('label.dndVehiclesTooltip', 'Vehicles marked as Do Not Assign / DNA')}`
        }
      ]
    };

    // 2. Process Fleet Maintenance & Job Sheets (jobSheet/search-jobSheet statusSummary)
    const jsSummary = raw?.jobSheetSummary?.data?.statusSummary || raw?.jobSheetSummary?.statusSummary;
    const jsTotal = jsSummary?.total ?? raw?.jobSheetSummary?.data?.totalRecords ?? 0;
    const jsStatusList: JobSheetStatusItem[] = jsSummary?.byStatus || [];

    let opClosedCount = 0;
    let submittedCount = 0;
    let draftCount = 0;
    let cancelledCount = 0;

    for (const item of jsStatusList) {
      const name = (item?.statusName || '').trim().toUpperCase();
      const code = (item?.statusCode || '').trim().toUpperCase();
      const count = Number(item?.count) || 0;

      if (name.includes('OPERATIONALLY CLOSED') || name.includes('CLOSED') || code.includes('CLOSED')) {
        opClosedCount += count;
      } else if (name.includes('SUBMITTED') || name.includes('WORKING') || name.includes('PROGRESS') || code.includes('SUBMITTED')) {
        submittedCount += count;
      } else if (name.includes('DRAFT') || code.includes('DRAFT')) {
        draftCount += count;
      } else if (name.includes('CANCEL') || code.includes('CANCEL')) {
        cancelledCount += count;
      }
    }

    state.kpiCards.jobSheets = {
      title: 'Fleet Maintenance & Job Sheets',
      titleKey: 'label.fleetMaintenanceJobSheets',
      subtitle: 'Active Repairs, ORM & Workshop Health',
      mainValue: jsTotal.toLocaleString(),
      mainLabel: this.t('label.totalJobSheets', 'Total Job Sheets'),
      mainTooltip: `${this.t('label.totalJobSheetsTooltip', 'Total maintenance job sheets generated in workshop')}: ${jsTotal.toLocaleString()}`,
      highlightBadge: `${submittedCount.toLocaleString()} ${this.t('label.inProgress', 'In Progress')}`,
      badgeType: 'warning',
      badgeTooltip: `${submittedCount.toLocaleString()} ${this.t('label.inProgressJobSheetTooltip', 'Active job sheets currently undergoing repair')}`,
      icon: 'pi pi-wrench',
      iconBoxClass: 'bg-amber-50 text-amber-700',
      trendText: '',
      trendIcon: 'pi pi-clock text-amber-600',
      trendTooltip: 'Average turnaround time per repair bay in workshop',
      accentColor: '#f59e0b',
      routeLink: '/fleet-maintenance/job-sheet',
      stats: [
        {
          label: this.t('label.operationallyClosed', 'Op. Closed'),
          value: opClosedCount.toLocaleString(),
          badgeClass: 'stat-closed',
          tooltip: `${opClosedCount.toLocaleString()} ${this.t('label.opClosedJobSheetTooltip', 'Job sheets completed and operationally closed')}`
        }
      ]
    };

    // Process Workshop Job Sheets & ORM Maintenance Severity
    const jsTypeSummary = raw?.jobSheetSummary?.data?.typeSummary || raw?.jobSheetSummary?.typeSummary;
    const ormTypeSummary = raw?.ormSummary?.data?.typeSummary || raw?.ormSummary?.typeSummary;
    const workshopData = this.createWorkshopOrmData(jsTypeSummary, ormTypeSummary);
    state.workshopMaintenance = workshopData;
    state.charts.workshopSeverity = workshopData.charts.combined;

    // 3. Process Booking & Consignments (booking/search-booking statusSummary)
    const bSummary = raw?.bookingSummary?.data?.statusSummary || raw?.bookingSummary?.statusSummary;
    const bTotal = bSummary?.total ?? raw?.bookingSummary?.data?.totalRecords ?? 0;
    const bStatusList: BookingStatusItem[] = bSummary?.byStatus || [];

    let confirmedCount = 0;
    let bSubmittedCount = 0;
    let bDraftCount = 0;

    for (const item of bStatusList) {
      const code = (item?.statusCode || '').trim().toUpperCase();
      const name = (item?.statusName || '').trim().toUpperCase();
      const count = Number(item?.count) || 0;

      if (code === 'CONFIRMED' || name === 'CONFIRMED' || name.includes('CONFIRM')) {
        confirmedCount += count;
      } else if (code === 'SUBMITTED' || name === 'SUBMITTED' || name.includes('SUBMIT')) {
        bSubmittedCount += count;
      } else if (code === 'DRAFT' || name === 'DRAFT' || name.includes('DRAFT')) {
        bDraftCount += count;
      }
    }

    state.kpiCards.bookings = {
      title: 'Booking & Consignments',
      titleKey: 'label.bookingConsignments',
      subtitle: 'Cargo Bookings & Shipment Status',
      mainValue: bTotal.toLocaleString(),
      mainLabel: this.t('label.totalBookings', 'Total Bookings'),
      mainTooltip: `${this.t('label.totalBookingsTooltip', 'Total bookings recorded in system')}: ${bTotal.toLocaleString()}`,
      highlightBadge: `${confirmedCount.toLocaleString()} ${this.t('label.confirmed', 'Confirmed')}`,
      badgeType: 'success',
      badgeTooltip: `${confirmedCount.toLocaleString()} ${this.t('label.confirmedBookingsTooltip', 'Confirmed bookings ready for trip execution')}`,
      icon: 'pi pi-box',
      iconBoxClass: 'bg-blue-50 text-blue-900',
      trendText: confirmedCount > 0 || bSubmittedCount > 0 ? `${confirmedCount} Confirmed • ${bSubmittedCount} Submitted` : '',
      trendIcon: 'pi pi-chart-bar text-blue-700',
      trendTooltip: 'Active booking lifecycle status breakdown',
      accentColor: '#0c3155',
      routeLink: '/operations/booking-request',
      stats: [
        {
          label: this.t('label.submitted', 'Submitted'),
          value: bSubmittedCount.toLocaleString(),
          badgeClass: 'stat-trip',
          tooltip: `${bSubmittedCount.toLocaleString()} ${this.t('label.submittedBookingsTooltip', 'Submitted bookings awaiting confirmation')}`
        },
        {
          label: this.t('label.draft', 'Draft'),
          value: bDraftCount.toLocaleString(),
          badgeClass: 'stat-draft',
          tooltip: `${bDraftCount.toLocaleString()} ${this.t('label.draftBookingsTooltip', 'Draft bookings in progress')}`
        }
      ]
    };

    // 4. Process Procurement & Inward Flow (gsrn/search-gsrn statusSummary)
    const gSummary = raw?.gsrnSummary?.data?.statusSummary || raw?.gsrnSummary?.statusSummary;
    const gTotal = gSummary?.total ?? raw?.gsrnSummary?.data?.totalRecords ?? 0;
    const gStatusList: GsrnStatusItem[] = gSummary?.byStatus || [];

    let approvedCount = 0;
    let gSubmittedCount = 0;
    let gDraftCount = 0;
    let rejectedCount = 0;

    for (const item of gStatusList) {
      const code = (item?.statusCode || '').trim().toUpperCase();
      const name = (item?.statusName || '').trim().toUpperCase();
      const count = Number(item?.count) || 0;

      if (code === 'APPROVED' || name === 'APPROVED' || name.includes('APPROV')) {
        approvedCount += count;
      } else if (code === 'SUBMITTED' || name === 'SUBMITTED' || name.includes('SUBMIT')) {
        gSubmittedCount += count;
      } else if (code === 'DRAFT' || name === 'DRAFT' || name.includes('DRAFT')) {
        gDraftCount += count;
      } else if (code === 'REJECTED' || name === 'REJECTED' || name.includes('REJECT')) {
        rejectedCount += count;
      }
    }

    state.kpiCards.procurement = {
      title: 'Procurement & Inward Flow',
      titleKey: 'label.procurementInwardFlow',
      subtitle: 'Inward GSRN Receipts & Verification',
      mainValue: gTotal.toLocaleString(),
      mainLabel: this.t('label.totalGsrn', 'Total GSRN'),
      mainTooltip: `${this.t('label.totalGsrnTooltip', 'Total Goods Store Receipt Notes recorded in store')}: ${gTotal.toLocaleString()}`,
      highlightBadge: `${approvedCount.toLocaleString()} ${this.t('label.approved', 'Approved')}`,
      badgeType: 'success',
      badgeTooltip: `${approvedCount.toLocaleString()} ${this.t('label.approvedGsrnTooltip', 'Approved GSRN received in store')}`,
      icon: 'pi pi-shopping-cart',
      iconBoxClass: 'bg-indigo-50 text-indigo-700',
      trendText: rejectedCount > 0
        ? `${approvedCount} Approved • ${gSubmittedCount} Submitted • ${rejectedCount} Rejected`
        : (approvedCount > 0 || gSubmittedCount > 0 ? `${approvedCount} Approved • ${gSubmittedCount} Submitted` : ''),
      trendIcon: 'pi pi-check-circle text-indigo-600',
      trendTooltip: 'Inward goods store receipt verification progress',
      accentColor: '#6366f1',
      routeLink: '/procurement/gsrn',
      stats: [
        {
          label: this.t('label.submitted', 'Submitted'),
          value: gSubmittedCount.toLocaleString(),
          badgeClass: 'stat-progress',
          tooltip: `${gSubmittedCount.toLocaleString()} ${this.t('label.submittedGsrnTooltip', 'Submitted GSRN awaiting inspection and approval')}`
        },
        {
          label: this.t('label.draft', 'Draft'),
          value: gDraftCount.toLocaleString(),
          badgeClass: 'stat-draft',
          tooltip: `${gDraftCount.toLocaleString()} ${this.t('label.draftGsrnTooltip', 'Draft GSRN in progress')}`
        }
      ]
    };

    // 5. Process Procurement Flow Count (pr/procurement-flow-count)
    const pData = raw?.procurementFlow?.data;
    const prCount = Number(pData?.prCount ?? 0);
    const rfqCount = Number(pData?.rfqCount ?? 0);
    const poCount = Number(pData?.poCount ?? 0);
    const gsrnCount = Number(pData?.gsrnCount ?? 0);
    const totalProcurement = prCount + rfqCount + poCount + gsrnCount;

    state.procurementFlow = {
      prCount,
      rfqCount,
      poCount,
      gsrnCount,
      total: totalProcurement
    };

    state.charts.procurementVelocity = this.buildProcurementVelocityChart(
      prCount,
      rfqCount,
      poCount,
      gsrnCount
    );

    return state;
  }

  buildDefaultState(filter: DashboardFilterState): DashboardAnalyticsState {
    const defaultWorkshopData = this.createWorkshopOrmData();
    const defaultTripAdvance = this.processTripAdvanceData();

    return {
      filter,
      kpiCards: {
        operations: {
          title: 'Operations & Fleet',
          titleKey: 'label.operationsFleet',
          subtitle: 'Fleet Availability & On-Road Utilization',
          mainValue: '0',
          mainLabel: this.t('label.totalVehicles', 'Total Vehicles'),
          mainTooltip: `${this.t('label.totalVehiclesTooltip', 'Total registered fleet vehicles across all branches')}: 0`,
          highlightBadge: '',
          badgeType: 'info',
          badgeTooltip: '',
          icon: 'pi pi-truck',
          iconBoxClass: 'bg-teal-50 text-teal-700',
          trendText: '',
          trendIcon: 'pi pi-arrow-up-right text-emerald-600',
          trendTooltip: '',
          accentColor: '#0f8f8e',
          routeLink: '/masterData/fleet/vehicle',
          stats: [
            {
              label: this.t('label.availableVehicles', 'Available'),
              value: '0',
              badgeClass: 'stat-available',
              tooltip: `${this.t('label.availableVehiclesTooltip', 'Vehicles ready and available for trip assignment')}: 0`
            },
            {
              label: this.t('label.dnd', 'DND'),
              value: '0',
              badgeClass: 'stat-dnd',
              tooltip: `${this.t('label.dndVehiclesTooltip', 'Vehicles marked as Do Not Assign / DNA')}: 0`
            }
          ]
        },
        bookings: {
          title: 'Booking & Consignments',
          titleKey: 'label.bookingConsignments',
          subtitle: 'Cargo Bookings & Shipment Status',
          mainValue: '0',
          mainLabel: this.t('label.totalBookings', 'Total Bookings'),
          mainTooltip: `${this.t('label.totalBookingsTooltip', 'Total bookings recorded in system')}: 0`,
          highlightBadge: '',
          badgeType: 'success',
          badgeTooltip: '',
          icon: 'pi pi-box',
          iconBoxClass: 'bg-blue-50 text-blue-900',
          trendText: '',
          trendIcon: 'pi pi-chart-bar text-blue-700',
          trendTooltip: '',
          accentColor: '#0c3155',
          routeLink: '/operations/booking-request',
          stats: [
            {
              label: this.t('label.submitted', 'Submitted'),
              value: '0',
              badgeClass: 'stat-trip',
              tooltip: `${this.t('label.submittedBookingsTooltip', 'Submitted bookings awaiting confirmation')}: 0`
            },
            {
              label: this.t('label.draft', 'Draft'),
              value: '0',
              badgeClass: 'stat-draft',
              tooltip: `${this.t('label.draftBookingsTooltip', 'Draft bookings in progress')}: 0`
            }
          ]
        },
        jobSheets: {
          title: 'Fleet Maintenance & Job Sheets',
          titleKey: 'label.fleetMaintenanceJobSheets',
          subtitle: 'Active Repairs, ORM & Workshop Health',
          mainValue: '0',
          mainLabel: this.t('label.totalJobSheets', 'Total Job Sheets'),
          mainTooltip: `${this.t('label.totalJobSheetsTooltip', 'Total maintenance job sheets generated in workshop')}: 0`,
          highlightBadge: '',
          badgeType: 'warning',
          badgeTooltip: '',
          icon: 'pi pi-wrench',
          iconBoxClass: 'bg-amber-50 text-amber-700',
          trendText: '',
          trendIcon: 'pi pi-clock text-amber-600',
          trendTooltip: '',
          accentColor: '#f59e0b',
          routeLink: '/fleet-maintenance/job-sheet',
          stats: [
            {
              label: this.t('label.operationallyClosed', 'Op. Closed'),
              value: '0',
              badgeClass: 'stat-closed',
              tooltip: `${this.t('label.opClosedJobSheetTooltip', 'Job sheets completed and operationally closed')}: 0`
            }
          ]
        },
        procurement: {
          title: 'Procurement & Inward Flow',
          titleKey: 'label.procurementInwardFlow',
          subtitle: 'Inward GSRN Receipts & Verification',
          mainValue: '0',
          mainLabel: this.t('label.totalGsrn', 'Total GSRN'),
          mainTooltip: `${this.t('label.totalGsrnTooltip', 'Total Goods Store Receipt Notes recorded in store')}: 0`,
          highlightBadge: '',
          badgeType: 'success',
          badgeTooltip: '',
          icon: 'pi pi-shopping-cart',
          iconBoxClass: 'bg-indigo-50 text-indigo-700',
          trendText: '',
          trendIcon: 'pi pi-check-circle text-indigo-600',
          trendTooltip: '',
          accentColor: '#6366f1',
          routeLink: '/procurement/gsrn',
          stats: [
            {
              label: this.t('label.submitted', 'Submitted'),
              value: '0',
              badgeClass: 'stat-progress',
              tooltip: `${this.t('label.submittedGsrnTooltip', 'Submitted GSRN awaiting inspection and approval')}: 0`
            },
            {
              label: this.t('label.draft', 'Draft'),
              value: '0',
              badgeClass: 'stat-draft',
              tooltip: `${this.t('label.draftGsrnTooltip', 'Draft GSRN in progress')}: 0`
            }
          ]
        }
      },
      charts: {
        tripFunnel: {
          labels: [],
          datasets: []
        },
        bookingCapacity: {
          labels: [],
          datasets: []
        },
        workshopSeverity: defaultWorkshopData.charts.combined,
        procurementVelocity: this.buildProcurementVelocityChart(0, 0, 0, 0),
        financialVariance: defaultTripAdvance.chartData
      },
      workshopMaintenance: defaultWorkshopData,
      procurementFlow: {
        prCount: 0,
        rfqCount: 0,
        poCount: 0,
        gsrnCount: 0,
        total: 0
      },
      tripAdvanceFinance: defaultTripAdvance,
      exceptions: {
        delayedTrips: [],
        vehiclesWithoutChallan: [],
        breakdownJobSheets: [],
        pendingProcurement: [],
        unsettledTrips: []
      }
    };
  }
}
