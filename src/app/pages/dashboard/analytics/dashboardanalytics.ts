import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectionStrategy,
  signal,
  computed,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

// PrimeNG 19 Modules
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { Popover, PopoverModule } from 'primeng/popover';
import { DatePickerModule } from 'primeng/datepicker';

import { TranslationService } from '@/core/i18n/translation.service';
import {
  DashboardAnalyticsService,
  DashboardFilterState,
  DashboardAnalyticsState,
  MetricCardData,
  ProcurementFlowPayload,
  TripAdvanceSummaryPayload
} from './dashboardanalytics.service';
import { DashboardKpiCardComponent } from './components/dashboard-kpi-card.component';

interface DropdownOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-dashboard-analytics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    ButtonModule,
    ChartModule,
    TagModule,
    TooltipModule,
    SelectModule,
    SkeletonModule,
    PopoverModule,
    DatePickerModule,
    DashboardKpiCardComponent
  ],
  templateUrl: './dashboardanalytics.component.html',
  styleUrl: './dashboardanalytics.component.scss'
})
export class DashboardAnalytics implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly dashboardService = inject(DashboardAnalyticsService);
  private readonly translationService = inject(TranslationService);
  private readonly destroy$ = new Subject<void>();

  // Translation helper
  readonly t = this.translationService.translate.bind(this.translationService);

  // Reactive State Signals
  readonly isLoading = signal<boolean>(false);
  readonly selectedHub = signal<string>('ALL');
  readonly selectedFleetType = signal<string>('ALL');
  readonly selectedTimeRange = signal<'today' | '7days' | 'month' | 'year'>('today');
  readonly dashboardData = signal<DashboardAnalyticsState | null>(null);
  readonly activeMaintenanceView = signal<'all' | 'jobsheet' | 'orm'>('all');

  // Independent Card Loading Signals (for progressive lazy rendering)
  readonly operationsLoading = signal<boolean>(true);
  readonly bookingsLoading = signal<boolean>(true);
  readonly jobSheetsLoading = signal<boolean>(true);
  readonly procurementKpiLoading = signal<boolean>(true);
  readonly workshopLoading = signal<boolean>(true);
  readonly procurementFlowLoading = signal<boolean>(true);
  readonly tripAdvanceLoading = signal<boolean>(true);

  // Procurement Date Range Filter Signals
  readonly todayDate = new Date();
  readonly procurementFromDate = signal<Date | null>(null);
  readonly procurementToDate = signal<Date | null>(null);
  readonly isProcurementLoading = signal<boolean>(false);

  // Trip Advance Date Range Filter Signals
  readonly advanceFromDate = signal<Date | null>(null);
  readonly advanceToDate = signal<Date | null>(null);
  readonly isAdvanceLoading = signal<boolean>(false);

  readonly hasAdvanceDateFilter = computed<boolean>(() => {
    return !!(this.advanceFromDate() || this.advanceToDate());
  });

  readonly advanceDateRangeLabel = computed<string>(() => {
    const from = this.advanceFromDate();
    const to = this.advanceToDate();
    if (from && to) {
      return `${from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${to.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }
    if (from) {
      return `From ${from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }
    if (to) {
      return `To ${to.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }
    return '';
  });

  readonly hasProcurementDateFilter = computed<boolean>(() => {
    return !!(this.procurementFromDate() || this.procurementToDate());
  });

  readonly procurementDateRangeLabel = computed<string>(() => {
    const from = this.procurementFromDate();
    const to = this.procurementToDate();
    if (from && to) {
      return `${from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${to.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }
    if (from) {
      return `From ${from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }
    if (to) {
      return `To ${to.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }
    return '';
  });

  // Today formatted date
  readonly todayDisplay = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  // Filter Dropdown Options
  readonly hubOptions: DropdownOption[] = [
    { label: 'All Hubs & Branches', value: 'ALL' },
    { label: 'Delhi Central Hub', value: 'DELHI' },
    { label: 'Mumbai Logistics Park', value: 'MUMBAI' },
    { label: 'Bengaluru Distribution Yard', value: 'BLR' },
    { label: 'Kolkata Regional Bay', value: 'KOLKATA' },
    { label: 'Ahmedabad Transshipment Hub', value: 'AHMEDABAD' }
  ];

  readonly fleetTypeOptions: DropdownOption[] = [
    { label: 'All Fleet Types', value: 'ALL' },
    { label: 'Company Owned Fleet', value: 'OWNED' },
    { label: 'Dedicated Attached', value: 'ATTACHED' },
    { label: 'Market / 3PL Hired', value: 'MARKET' }
  ];

  readonly timeRangeOptions = [
    { label: 'Today', value: 'today' as const },
    { label: 'Last 7 Days', value: '7days' as const },
    { label: 'This Month', value: 'month' as const }
  ];

  // Chart Configurations
  barChartOptions: any;
  lineBarChartOptions: any;
  doughnutOptions: any;

  // KPI Cards List Computed for template rendering
  readonly kpiCardList = computed<MetricCardData[]>(() => {
    const data = this.dashboardData();
    if (!data?.kpiCards) return [];

    const cards: (MetricCardData | null)[] = [
      data.kpiCards.operations ? { ...data.kpiCards.operations, isLoading: this.operationsLoading() } : null,
      data.kpiCards.bookings ? { ...data.kpiCards.bookings, isLoading: this.bookingsLoading() } : null,
      data.kpiCards.jobSheets ? { ...data.kpiCards.jobSheets, isLoading: this.jobSheetsLoading() } : null,
      data.kpiCards.procurement ? { ...data.kpiCards.procurement, isLoading: this.procurementKpiLoading() } : null
    ];

    return cards.filter((c): c is MetricCardData => c !== null);
  });

  // Maintenance Severity Dynamic Chart Computed
  readonly currentMaintenanceChart = computed(() => {
    const data = this.dashboardData();
    if (!data?.workshopMaintenance) {
      return data?.charts?.workshopSeverity || null;
    }
    const view = this.activeMaintenanceView();
    if (view === 'jobsheet') {
      return data.workshopMaintenance.charts.jobSheets;
    }
    if (view === 'orm') {
      return data.workshopMaintenance.charts.orm;
    }
    return data.workshopMaintenance.charts.combined;
  });

  setMaintenanceView(view: 'all' | 'jobsheet' | 'orm'): void {
    this.activeMaintenanceView.set(view);
  }

  getTagSeverity(type?: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' | undefined {
    if (!type) return 'info';
    if (type === 'warning') return 'warn';
    if (type === 'primary') return 'info';
    return type as any;
  }

  ngOnInit(): void {
    this.initChartTheme();
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onFilterChange(): void {
    this.loadData();
  }

  setTimeRange(range: 'today' | '7days' | 'month' | 'year'): void {
    this.selectedTimeRange.set(range);
    this.loadData();
  }

  loadData(): void {
    const filter: DashboardFilterState = {
      hub: this.selectedHub(),
      fleetType: this.selectedFleetType(),
      timeRange: this.selectedTimeRange()
    };

    // 1. Instantly seed default state so page shell and layout render in 0ms
    if (!this.dashboardData()) {
      this.dashboardData.set(this.dashboardService.buildDefaultState(filter));
    }
    this.isLoading.set(false);

    // 2. Set individual card loading indicators
    this.operationsLoading.set(true);
    this.bookingsLoading.set(true);
    this.jobSheetsLoading.set(true);
    this.procurementKpiLoading.set(true);
    this.workshopLoading.set(true);
    this.procurementFlowLoading.set(true);
    this.tripAdvanceLoading.set(true);

    // 3. Trigger each card API independently so cards lazy load without blocking each other
    this.loadVehicleStatusSummary();
    this.loadBookingStatusSummary();
    this.loadJobSheetStatusSummary();
    this.loadOrmStatusSummary();
    this.loadGsrnStatusSummary();
    this.loadProcurementFlowCount();
    this.loadTripAdvanceSummary();
  }

  /**
   * Separate API caller for vehicle status summary
   */
  loadVehicleStatusSummary(): void {
    this.operationsLoading.set(true);
    this.dashboardService
      .getVehicleStatusSummary()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.operationsLoading.set(false);
          const current = this.dashboardData();
          if (current) {
            const vSummary = res?.data?.statusSummary;
            const vTotal = vSummary?.total ?? res?.data?.totalRecords ?? 0;
            const vStatusList = vSummary?.byStatus || [];
            let dnd = 0;
            let trip = 0;
            let avail = 0;
            let maint = 0;

            for (const item of vStatusList) {
              const code = (item?.statusCode || '').trim().toUpperCase();
              const name = (item?.statusName || '').trim().toUpperCase();
              const count = Number(item?.count) || 0;
              if (code === 'DNA' || code === 'DND' || name === 'DNA' || name === 'DND' || name.includes('DO NOT')) {
                dnd += count;
              } else if (code === 'IN TRIP' || code === 'IN_TRIP' || name.includes('TRIP')) {
                trip += count;
              } else if (code === 'AVAILABLE' || name.includes('AVAILABLE')) {
                avail += count;
              } else if (code === 'MAINTENANCE' || name.includes('MAINTENANCE')) {
                maint += count;
              }
            }

            this.dashboardData.set({
              ...current,
              kpiCards: {
                ...current.kpiCards,
                operations: {
                  ...current.kpiCards.operations,
                  titleKey: 'label.operationsFleet',
                  mainValue: vTotal.toLocaleString(),
                  mainLabel: this.t('label.totalVehicles', 'Total Vehicles'),
                  mainTooltip: `${this.t('label.totalVehiclesTooltip', 'Total registered fleet vehicles across all branches')}: ${vTotal.toLocaleString()}`,
                  highlightBadge: `${trip.toLocaleString()} ${this.t('label.inTrip', 'In Trip')}`,
                  badgeType: 'info',
                  badgeTooltip: `${trip.toLocaleString()} ${this.t('label.inTripVehiclesTooltip', 'Vehicles currently on road in trip')}`,
                  iconBoxClass: 'bg-teal-50 text-teal-700',
                  trendText: trip > 0 ? `${trip} In Trip • ${avail} Available` : '',
                  trendIcon: 'pi pi-arrow-up-right text-emerald-600',
                  trendTooltip: 'Weekly active fleet utilization and dispatch momentum',
                  stats: [
                    {
                      label: this.t('label.availableVehicles', 'Available'),
                      value: avail.toLocaleString(),
                      badgeClass: 'stat-available',
                      tooltip: `${avail.toLocaleString()} ${this.t('label.availableVehiclesTooltip', 'Vehicles ready and available for trip assignment')}`
                    },
                    {
                      label: this.t('label.dnd', 'DND'),
                      value: dnd.toLocaleString(),
                      badgeClass: 'stat-dnd',
                      tooltip: `${dnd.toLocaleString()} ${this.t('label.dndVehiclesTooltip', 'Vehicles marked as Do Not Assign / DNA')}`
                    }
                  ]
                }
              }
            });
            this.cdr.markForCheck();
          }
        },
        error: () => {
          this.operationsLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * Separate API caller for job sheet status summary
   */
  loadJobSheetStatusSummary(): void {
    this.jobSheetsLoading.set(true);
    this.dashboardService
      .getJobSheetStatusSummary()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.jobSheetsLoading.set(false);
          const current = this.dashboardData();
          if (current) {
            const jsSummary = res?.data?.statusSummary;
            const jsTotal = jsSummary?.total ?? res?.data?.totalRecords ?? 0;
            const jsStatusList = jsSummary?.byStatus || [];
            let closed = 0;
            let progress = 0;
            let draft = 0;
            let cancel = 0;

            for (const item of jsStatusList) {
              const name = (item?.statusName || '').trim().toUpperCase();
              const code = (item?.statusCode || '').trim().toUpperCase();
              const count = Number(item?.count) || 0;
              if (name.includes('OPERATIONALLY CLOSED') || name.includes('CLOSED') || code.includes('CLOSED')) {
                closed += count;
              } else if (name.includes('SUBMITTED') || name.includes('WORKING') || name.includes('PROGRESS') || code.includes('SUBMITTED')) {
                progress += count;
              } else if (name.includes('DRAFT') || code.includes('DRAFT')) {
                draft += count;
              } else if (name.includes('CANCEL') || code.includes('CANCEL')) {
                cancel += count;
              }
            }

            const jsTypeSummary = res?.data?.typeSummary;
            const updatedWorkshop = jsTypeSummary
              ? this.dashboardService.createWorkshopOrmData(
                  jsTypeSummary,
                  current.workshopMaintenance ? { total: current.workshopMaintenance.ormTotal } : undefined
                )
              : current.workshopMaintenance;

            this.dashboardData.set({
              ...current,
              workshopMaintenance: updatedWorkshop,
              charts: {
                ...current.charts,
                workshopSeverity: updatedWorkshop?.charts.combined || current.charts.workshopSeverity
              },
              kpiCards: {
                ...current.kpiCards,
                jobSheets: {
                  ...current.kpiCards.jobSheets,
                  routeLink: '/fleet-maintenance/job-sheet',
                  titleKey: 'label.fleetMaintenanceJobSheets',
                  mainValue: jsTotal.toLocaleString(),
                  mainLabel: this.t('label.totalJobSheets', 'Total Job Sheets'),
                  mainTooltip: `${this.t('label.totalJobSheetsTooltip', 'Total maintenance job sheets generated in workshop')}: ${jsTotal.toLocaleString()}`,
                  highlightBadge: `${progress.toLocaleString()} ${this.t('label.inProgress', 'In Progress')}`,
                  badgeType: 'warning',
                  badgeTooltip: `${progress.toLocaleString()} ${this.t('label.inProgressJobSheetTooltip', 'Active job sheets currently undergoing repair')}`,
                  iconBoxClass: 'bg-amber-50 text-amber-700',
                  trendText: '',
                  trendIcon: 'pi pi-clock text-amber-600',
                  trendTooltip: 'Average turnaround time per repair bay in workshop',
                  stats: [
                    {
                      label: this.t('label.operationallyClosed', 'Op. Closed'),
                      value: closed.toLocaleString(),
                      badgeClass: 'stat-closed',
                      tooltip: `${closed.toLocaleString()} ${this.t('label.opClosedJobSheetTooltip', 'Job sheets completed and operationally closed')}`
                    }
                  ]
                }
              }
            });
            this.cdr.markForCheck();
          }
        },
        error: () => {
          this.jobSheetsLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * Separate API caller for On-Road Maintenance (ORM) status summary
   */
  loadOrmStatusSummary(): void {
    this.workshopLoading.set(true);
    this.dashboardService
      .getOrmStatusSummary()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.workshopLoading.set(false);
          const current = this.dashboardData();
          if (current) {
            const ormTypeSummary = res?.data?.typeSummary;
            const updatedWorkshop = this.dashboardService.createWorkshopOrmData(
              current.workshopMaintenance ? { total: current.workshopMaintenance.jobSheetTotal } : undefined,
              ormTypeSummary
            );
            this.dashboardData.set({
              ...current,
              workshopMaintenance: updatedWorkshop,
              charts: {
                ...current.charts,
                workshopSeverity: updatedWorkshop.charts.combined
              }
            });
            this.cdr.markForCheck();
          }
        },
        error: () => {
          this.workshopLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * Separate API caller for booking status summary
   */
  loadBookingStatusSummary(): void {
    this.bookingsLoading.set(true);
    this.dashboardService
      .getBookingStatusSummary()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.bookingsLoading.set(false);
          const current = this.dashboardData();
          if (current) {
            const bSummary = res?.data?.statusSummary;
            const bTotal = bSummary?.total ?? res?.data?.totalRecords ?? 0;
            const bStatusList = bSummary?.byStatus || [];
            let confirmed = 0;
            let submitted = 0;
            let draft = 0;

            for (const item of bStatusList) {
              const name = (item?.statusName || '').trim().toUpperCase();
              const code = (item?.statusCode || '').trim().toUpperCase();
              const count = Number(item?.count) || 0;
              if (code === 'CONFIRMED' || name === 'CONFIRMED' || name.includes('CONFIRM')) {
                confirmed += count;
              } else if (code === 'SUBMITTED' || name === 'SUBMITTED' || name.includes('SUBMIT')) {
                submitted += count;
              } else if (code === 'DRAFT' || name === 'DRAFT' || name.includes('DRAFT')) {
                draft += count;
              }
            }

            this.dashboardData.set({
              ...current,
              kpiCards: {
                ...current.kpiCards,
                bookings: {
                  ...current.kpiCards.bookings,
                  titleKey: 'label.bookingConsignments',
                  mainValue: bTotal.toLocaleString(),
                  mainLabel: this.t('label.totalBookings', 'Total Bookings'),
                  mainTooltip: `${this.t('label.totalBookingsTooltip', 'Total bookings recorded in system')}: ${bTotal.toLocaleString()}`,
                  highlightBadge: `${confirmed.toLocaleString()} ${this.t('label.confirmed', 'Confirmed')}`,
                  badgeType: 'success',
                  badgeTooltip: `${confirmed.toLocaleString()} ${this.t('label.confirmedBookingsTooltip', 'Confirmed bookings ready for trip execution')}`,
                  iconBoxClass: 'bg-blue-50 text-blue-900',
                  trendText: confirmed > 0 || submitted > 0 ? `${confirmed} Confirmed • ${submitted} Submitted` : '',
                  trendIcon: 'pi pi-chart-bar text-blue-700',
                  trendTooltip: 'Active booking lifecycle status breakdown',
                  stats: [
                    {
                      label: this.t('label.submitted', 'Submitted'),
                      value: submitted.toLocaleString(),
                      badgeClass: 'stat-trip',
                      tooltip: `${submitted.toLocaleString()} ${this.t('label.submittedBookingsTooltip', 'Submitted bookings awaiting confirmation')}`
                    },
                    {
                      label: this.t('label.draft', 'Draft'),
                      value: draft.toLocaleString(),
                      badgeClass: 'stat-draft',
                      tooltip: `${draft.toLocaleString()} ${this.t('label.draftBookingsTooltip', 'Draft bookings in progress')}`
                    }
                  ]
                }
              }
            });
            this.cdr.markForCheck();
          }
        },
        error: () => {
          this.bookingsLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * Separate API caller for procurement GSRN status summary
   */
  loadGsrnStatusSummary(): void {
    this.procurementKpiLoading.set(true);
    this.dashboardService
      .getGsrnStatusSummary()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.procurementKpiLoading.set(false);
          const current = this.dashboardData();
          if (current) {
            const gSummary = res?.data?.statusSummary;
            const gTotal = gSummary?.total ?? res?.data?.totalRecords ?? 0;
            const gStatusList = gSummary?.byStatus || [];
            let approved = 0;
            let submitted = 0;
            let draft = 0;
            let rejected = 0;

            for (const item of gStatusList) {
              const name = (item?.statusName || '').trim().toUpperCase();
              const code = (item?.statusCode || '').trim().toUpperCase();
              const count = Number(item?.count) || 0;
              if (code === 'APPROVED' || name === 'APPROVED' || name.includes('APPROV')) {
                approved += count;
              } else if (code === 'SUBMITTED' || name === 'SUBMITTED' || name.includes('SUBMIT')) {
                submitted += count;
              } else if (code === 'DRAFT' || name === 'DRAFT' || name.includes('DRAFT')) {
                draft += count;
              } else if (code === 'REJECTED' || name === 'REJECTED' || name.includes('REJECT')) {
                rejected += count;
              }
            }

            this.dashboardData.set({
              ...current,
              kpiCards: {
                ...current.kpiCards,
                procurement: {
                  ...current.kpiCards.procurement,
                  titleKey: 'label.procurementInwardFlow',
                  mainValue: gTotal.toLocaleString(),
                  mainLabel: this.t('label.totalGsrn', 'Total GSRN'),
                  mainTooltip: `${this.t('label.totalGsrnTooltip', 'Total Goods Store Receipt Notes recorded in store')}: ${gTotal.toLocaleString()}`,
                  highlightBadge: `${approved.toLocaleString()} ${this.t('label.approved', 'Approved')}`,
                  badgeType: 'success',
                  badgeTooltip: `${approved.toLocaleString()} ${this.t('label.approvedGsrnTooltip', 'Approved GSRN received in store')}`,
                  iconBoxClass: 'bg-indigo-50 text-indigo-700',
                  trendText: rejected > 0
                    ? `${approved} Approved • ${submitted} Submitted • ${rejected} Rejected`
                    : (approved > 0 || submitted > 0 ? `${approved} Approved • ${submitted} Submitted` : ''),
                  trendIcon: 'pi pi-check-circle text-indigo-600',
                  trendTooltip: 'Inward goods store receipt verification progress',
                  stats: [
                    {
                      label: this.t('label.submitted', 'Submitted'),
                      value: submitted.toLocaleString(),
                      badgeClass: 'stat-progress',
                      tooltip: `${submitted.toLocaleString()} ${this.t('label.submittedGsrnTooltip', 'Submitted GSRN awaiting inspection and approval')}`
                    },
                    {
                      label: this.t('label.draft', 'Draft'),
                      value: draft.toLocaleString(),
                      badgeClass: 'stat-draft',
                      tooltip: `${draft.toLocaleString()} ${this.t('label.draftGsrnTooltip', 'Draft GSRN in progress')}`
                    }
                  ]
                }
              }
            });
            this.cdr.markForCheck();
          }
        },
        error: () => {
          this.procurementKpiLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * Separate API caller for procurement flow count (PR, RFQ, PO, GSRN)
   */
  loadProcurementFlowCount(popover?: Popover): void {
    this.procurementFlowLoading.set(true);
    this.isProcurementLoading.set(true);

    const fromDateStr = this.formatDateToYMD(this.procurementFromDate());
    const toDateStr = this.formatDateToYMD(this.procurementToDate());

    const payload: Partial<ProcurementFlowPayload> = {
      page: 1,
      limit: 1
    };
    if (fromDateStr) payload.fromDate = fromDateStr;
    if (toDateStr) payload.toDate = toDateStr;

    this.dashboardService
      .getProcurementFlowCount(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.procurementFlowLoading.set(false);
          this.isProcurementLoading.set(false);
          const current = this.dashboardData();
          if (current) {
            const pData = res?.data;
            const pr = Number(pData?.prCount ?? 0);
            const rfq = Number(pData?.rfqCount ?? 0);
            const po = Number(pData?.poCount ?? 0);
            const gsrn = Number(pData?.gsrnCount ?? 0);
            const total = pr + rfq + po + gsrn;

            const updatedChart = this.dashboardService.buildProcurementVelocityChart(pr, rfq, po, gsrn);

            this.dashboardData.set({
              ...current,
              procurementFlow: {
                prCount: pr,
                rfqCount: rfq,
                poCount: po,
                gsrnCount: gsrn,
                total
              },
              charts: {
                ...current.charts,
                procurementVelocity: updatedChart
              }
            });
            this.cdr.markForCheck();
          }
          if (popover) {
            popover.hide();
          }
        },
        error: () => {
          this.procurementFlowLoading.set(false);
          this.isProcurementLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  clearProcurementDateFilter(popover?: Popover): void {
    this.procurementFromDate.set(null);
    this.procurementToDate.set(null);
    this.loadProcurementFlowCount(popover);
  }

  /**
   * Separate API caller for trip advance summary by advance type
   */
  loadTripAdvanceSummary(popover?: Popover): void {
    this.tripAdvanceLoading.set(true);
    this.isAdvanceLoading.set(true);

    const fromDateStr = this.formatDateToYMD(this.advanceFromDate());
    const toDateStr = this.formatDateToYMD(this.advanceToDate());

    const payload: Partial<TripAdvanceSummaryPayload> = {
      page: 1,
      limit: 1
    };
    if (fromDateStr) payload.fromDate = fromDateStr;
    if (toDateStr) payload.toDate = toDateStr;

    this.dashboardService
      .getTripAdvanceTypeSummary(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.tripAdvanceLoading.set(false);
          this.isAdvanceLoading.set(false);
          const current = this.dashboardData();
          if (current && res?.data) {
            const processed = this.dashboardService.processTripAdvanceData(res.data);
            this.dashboardData.set({
              ...current,
              tripAdvanceFinance: processed,
              charts: {
                ...current.charts,
                financialVariance: processed.chartData
              }
            });
            this.cdr.markForCheck();
          }
          if (popover) {
            popover.hide();
          }
        },
        error: () => {
          this.tripAdvanceLoading.set(false);
          this.isAdvanceLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  clearAdvanceDateFilter(popover?: Popover): void {
    this.advanceFromDate.set(null);
    this.advanceToDate.set(null);
    this.loadTripAdvanceSummary(popover);
  }

  private formatDateToYMD(d: Date | null): string | undefined {
    if (!d) return undefined;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  navigate(route: string | undefined, queryParams?: Record<string, any>): void {
    if (route) {
      this.router.navigate([route], { queryParams: queryParams || {} });
    }
  }

  private initChartTheme(): void {
    const textColor = '#475569';
    const gridColor = '#f1f5f9';

    this.barChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          backgroundColor: '#0c3155',
          titleFont: { size: 13, weight: 'bold' },
          bodyFont: { size: 12 },
          padding: 10,
          cornerRadius: 6
        }
      },
      scales: {
        x: {
          ticks: { color: textColor, font: { size: 11 } },
          grid: { display: false }
        },
        y: {
          ticks: { color: textColor, font: { size: 11 } },
          grid: { color: gridColor }
        }
      }
    };

    this.lineBarChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            color: textColor,
            font: { size: 12, weight: '600' },
            usePointStyle: true,
            boxWidth: 8
          }
        },
        tooltip: {
          backgroundColor: '#0c3155',
          titleFont: { size: 12, weight: 'bold' },
          bodyFont: { size: 12 },
          padding: 10,
          cornerRadius: 6,
          callbacks: {
            label: (context: any) => {
              const label = context.dataset.label || '';
              const val = Number(context.raw) || 0;
              return ` ${label}: ₹ ${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { color: textColor, font: { size: 11, weight: '500' } },
          grid: { display: false }
        },
        y: {
          ticks: {
            color: textColor,
            font: { size: 11 },
            callback: (val: any) => {
              const num = Number(val);
              if (num >= 100000) return `₹ ${(num / 100000).toFixed(1)} L`;
              if (num >= 1000) return `₹ ${(num / 1000).toFixed(0)} k`;
              return `₹ ${num}`;
            }
          },
          grid: { color: gridColor }
        }
      }
    };

    this.doughnutOptions = {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          backgroundColor: '#0c3155',
          padding: 10,
          cornerRadius: 6
        }
      }
    };
  }
}
