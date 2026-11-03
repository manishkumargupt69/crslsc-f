import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { SkeletonModule } from 'primeng/skeleton';
import { RippleModule } from 'primeng/ripple';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { Subject, Observable } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import type { ColDef } from 'ag-grid-community';
import { MasterListComponent } from '@/shared/master-list.component';
import { FleetOperationsService } from '../fleet-operations.service';
import { TranslationService } from '@/core/i18n/translation.service';

export type DateFilterType = 'all' | 'today' | 'yesterday' | 'week' | 'month';

export interface FilterChipOption {
  label: string;
  value: DateFilterType;
  icon: string;
}

@Component({
  selector: 'app-fleet-operations-dashboard',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    ButtonModule,
    DialogModule,
    TagModule,
    TooltipModule,
    SkeletonModule,
    RippleModule,
    ConfirmDialogModule,
    MasterListComponent
  ],
  templateUrl: './fleet-operations-dashboard.component.html',
  styleUrl: './fleet-operations-dashboard.component.scss'
})
export class FleetOperationsDashboardComponent implements OnInit, OnDestroy {
  private readonly fleetOperationsService = inject(FleetOperationsService);
  private readonly translationService = inject(TranslationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  // Translation helper
  readonly t = this.translationService.translate.bind(this.translationService);

  todayDate: string = new Date().toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  // Card summary state
  isCardLoading = false;
  cardError: string | null = null;
  totalWithoutChallan = 0;

  // Modal dialog state
  isModalOpen = false;
  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };

  moduleName = 'FLEET-OPERATIONS';
  componentName = 'FLEET-OPERATIONS-DASHBOARD';

  // Filter chips
  selectedFilter: DateFilterType = 'all';
  get filterChips(): FilterChipOption[] {
    return [
      { label: this.t('label.all', 'All'), value: 'all', icon: 'pi pi-th-large' },
      { label: this.t('label.today', 'Today'), value: 'today', icon: 'pi pi-calendar' },
      { label: this.t('label.yesterday', 'Yesterday'), value: 'yesterday', icon: 'pi pi-history' },
      { label: this.t('label.week', 'Week'), value: 'week', icon: 'pi pi-calendar-times' },
      { label: this.t('label.month', 'Month'), value: 'month', icon: 'pi pi-calendar-plus' }
    ];
  }

  columnDefs: ColDef[] = [
    {
      field: 'vehicleNumber',
      headerName: this.t('label.vehicleNumber', 'Vehicle Number'),
      sortable: true,
      filter: true,
      minWidth: 160
    },
    {
      field: 'tripSheetNo',
      headerName: this.t('label.tripSheetNo', 'Trip Sheet No'),
      sortable: true,
      filter: true,
      minWidth: 160
    },
    {
      field: 'driverName',
      headerName: this.t('label.driverName', 'Driver Name'),
      sortable: true,
      filter: true,
      minWidth: 180
    },
    {
      field: 'driverMobileNo',
      headerName: this.t('label.driverMobileNo', 'Driver Mobile No'),
      sortable: true,
      filter: true,
      minWidth: 150
    },
    {
      field: 'vehicleStatus',
      headerName: this.t('label.vehicleStatus', 'Vehicle Status'),
      sortable: true,
      filter: true,
      minWidth: 130
    },
    {
      field: 'speed',
      headerName: this.t('label.speed', 'Speed (km/h)'),
      sortable: true,
      filter: true,
      minWidth: 120
    },
    {
      field: 'address',
      headerName: this.t('label.address', 'Location / Address'),
      sortable: true,
      filter: true,
      minWidth: 260
    },
    {
      field: 'withoutChallanSince',
      headerName: this.t('label.withoutChallanSince', 'Without Challan Since'),
      sortable: true,
      filter: true,
      minWidth: 180
    },
    {
      field: 'lastSeenAt',
      headerName: this.t('label.lastSeenAt', 'Last Seen At'),
      sortable: true,
      filter: true,
      minWidth: 170
    },
    {
      field: 'createdAt',
      headerName: this.t('label.createdAt', 'Created Date'),
      sortable: true,
      filter: true,
      minWidth: 170
    }
  ];

  defaultColDef: ColDef = {
    resizable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 140
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  exportFn = (payload: any): Observable<any> => {
    const finalPayload = this.buildPayload(payload);
    return this.fleetOperationsService.getLatestVehicleWithoutChallan(finalPayload);
  };

  ngOnInit(): void {
    this.loadCardSummary();
  }

  /**
   * Loads total vehicle count without challan for the dashboard card.
   */
  loadCardSummary(): void {
    this.isCardLoading = true;
    this.cardError = null;

    const payload = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc'
    };

    this.fleetOperationsService
      .getLatestVehicleWithoutChallan(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.isCardLoading = false;
          if (response?.status === 'success' || response?.data) {
            const dataObj = response?.data;
            this.totalWithoutChallan =
              typeof dataObj?.totalRecords === 'number'
                ? dataObj.totalRecords
                : Array.isArray(dataObj?.data)
                  ? dataObj.data.length
                  : 0;
          } else {
            this.totalWithoutChallan = 0;
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isCardLoading = false;
          this.cardError = err?.error?.message || 'Failed to load vehicle data';
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * Opens the modal dialog and fetches initial master list table data.
   */
  openModal(): void {
    this.isModalOpen = true;
    this.selectedFilter = 'all';
    this.lastPayload = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };
    this.loadTableData();
  }

  /**
   * Closes the modal dialog.
   */
  closeModal(): void {
    this.isModalOpen = false;
  }

  /**
   * Handles filter chip selection change (All, Today, Yesterday, Week, Month).
   */
  onFilterChange(filterValue: DateFilterType): void {
    if (this.selectedFilter === filterValue) return;
    this.selectedFilter = filterValue;
    this.lastPayload = { ...this.lastPayload, page: 1 };
    this.loadTableData();
  }

  /**
   * Computes start and end timestamps based on selected filter.
   */
  private getDateRange(filter: DateFilterType): { start?: string; end?: string } {
    const now = new Date();
    const pad = (n: number) => (n < 10 ? '0' + n : n);
    const formatYMD = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (filter === 'today') {
      const todayStr = formatYMD(now);
      return {
        start: `${todayStr} 00:00:00`,
        end: `${todayStr} 23:59:59`
      };
    }

    if (filter === 'yesterday') {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const yestStr = formatYMD(yesterday);
      return {
        start: `${yestStr} 00:00:00`,
        end: `${yestStr} 23:59:59`
      };
    }

    if (filter === 'week') {
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - 7);
      return {
        start: `${formatYMD(weekStart)} 00:00:00`,
        end: `${formatYMD(now)} 23:59:59`
      };
    }

    if (filter === 'month') {
      const monthStart = new Date(now);
      monthStart.setDate(monthStart.getDate() - 30);
      return {
        start: `${formatYMD(monthStart)} 00:00:00`,
        end: `${formatYMD(now)} 23:59:59`
      };
    }

    return {};
  }

  /**
   * Builds request payload merging pagination, sorting, search, and date filters.
   */
  buildPayload(extra: any = {}): any {
    const dateRange = this.getDateRange(this.selectedFilter);
    const filters: any = { ...(this.lastPayload.filters || {}) };

    if (dateRange.start && dateRange.end) {
      filters.createdAt = {
        gte: dateRange.start,
        lte: dateRange.end
      };
    } else {
      delete filters.createdAt;
    }

    const payload: any = {
      page: this.lastPayload.page || 1,
      limit: this.lastPayload.limit || 25,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : { sortBy: 'createdAt' }),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : { sortOrder: 'desc' }),
      ...(Object.keys(filters).length > 0 ? { filters } : {}),
      ...extra
    };

    if (dateRange.start && dateRange.end) {
      payload.startDate = dateRange.start;
      payload.endDate = dateRange.end;
    }

    return payload;
  }

  /**
   * Loads vehicle list data for MasterListComponent.
   */
  loadTableData(): void {
    const payload = this.buildPayload();
    this.fleetOperationsService
      .getLatestVehicleWithoutChallan(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          if (response?.data) {
            const list = Array.isArray(response.data.data)
              ? response.data.data
              : Array.isArray(response.data)
                ? response.data
                : [];
            this.rowData = list;
            this.totalItems = response.data.totalRecords ?? list.length;
          } else {
            this.rowData = [];
            this.totalItems = 0;
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.rowData = [];
          this.totalItems = 0;
          console.error('Error loading vehicles without challan:', err);
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * Handles payload changes emitted by MasterListComponent (page, sort, filters, search).
   */
  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.loadTableData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
