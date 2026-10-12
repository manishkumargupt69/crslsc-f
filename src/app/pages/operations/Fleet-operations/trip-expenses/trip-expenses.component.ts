import { Component, OnInit, inject, ViewEncapsulation, OnDestroy, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil, map } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import { MasterListComponent } from '@/shared/master-list.component';
import { MasterApiService } from '@/shared/services/master-api.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { TRIP_EXPENSES_ENDPOINTS } from '@/apiEndPoint';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';
import { TripExpensesService } from './trip-expenses.service';

@Component({
  selector: 'app-trip-expenses',
  standalone: true,
  providers: [ConfirmationService],
  imports: [CommonModule, MasterListComponent, ConfirmDialogModule],
  templateUrl: './trip-expenses.component.html',
  styleUrl: './trip-expenses.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class TripExpensesComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private masterApiService = inject(MasterApiService);
  private roleManagementService = inject(RoleManagementService);
  private tripExpensesService = inject(TripExpensesService);
  readonly translation = inject(TranslationService);
  readonly t = this.translation.translate.bind(this.translation);

  constructor() {
    effect(() => {
      this.translation.languageCode();
      this.initColumns();
    });
  }

  private destroy$ = new Subject<void>();

  /** Approval History config — calls the TRIP EXPENSE details endpoint and reads the nested approvals. */
  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${TRIP_EXPENSES_ENDPOINTS.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  // List view properties
  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  lastSelectedRows: any[] = [];

  // Permissions & Roles
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';

  masterKey = 'tripExpense';

  // Fallback Grid Columns
  columnDefs: any[] = [];

  defaultColDef = {
    resizable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      this.moduleName = params['moduleName'] || sessionStorage.getItem('currentModule') || '';
      this.componentName = params['componentName'] || sessionStorage.getItem('currentComponent') || '';
      if (this.moduleName) sessionStorage.setItem('currentModule', this.moduleName);
      if (this.componentName) sessionStorage.setItem('currentComponent', this.componentName);
    });

    this.initColumns();
    this.setToolbarPermissions();
    this.getData(this.lastPayload);
  }

  initColumns(): void {
    this.columnDefs = [
      {
        field: 'expenseRequestNo',
        headerName: this.t('label.expenseRequestNo', 'Expense Request No'),
        flex: 1,
        minWidth: 180,
        checkboxSelection: true,
        headerCheckboxSelection: true
      },
      {
        field: 'expenseDate',
        headerName: this.t('label.expenseDate', 'Expense Date'),
        flex: 1,
        minWidth: 150,
        valueGetter: (params: any) => params.data?.expenseDate || params.data?.requestDate || ''
      },
      {
        field: 'tripNumber',
        headerName: this.t('label.tripNumber', 'Trip Number'),
        flex: 1,
        minWidth: 150
      },
      {
        field: 'rtNumber',
        headerName: this.t('label.rtNumber', 'RT Number'),
        flex: 1,
        minWidth: 120
      },
      {
        field: 'vehicleNumber',
        headerName: this.t('label.vehicleNumber', 'Vehicle Number'),
        flex: 1,
        minWidth: 150
      },
      {
        field: 'driverCode',
        headerName: this.t('label.driverCode', 'Driver Code'),
        flex: 1,
        minWidth: 120
      },
      {
        field: 'driverName',
        headerName: this.t('label.driverName', 'Driver Name'),
        flex: 1,
        minWidth: 150
      },
      {
        field: 'expenseType',
        headerName: this.t('label.expenseType', 'Expense Type'),
        flex: 1,
        minWidth: 150,
        valueGetter: (params: any) => params.data?.expenseType?.codeValue || params.data?.expenseType || ''
      },
      {
        field: 'expenseAmount',
        headerName: this.t('label.expenseAmount', 'Expense Amount'),
        flex: 1,
        minWidth: 130
      },
      {
        field: 'approvedAmount',
        headerName: this.t('label.approvedAmount', 'Approved Amount'),
        flex: 1,
        minWidth: 140
      },
      {
        field: 'expenseStatus',
        headerName: this.t('label.expenseStatus', 'Expense Status'),
        flex: 1,
        minWidth: 130
      },
      {
        field: 'status',
        headerName: this.t('label.approvalStatus', 'Approval Status'),
        flex: 1,
        minWidth: 130,
        valueGetter: (params: any) => params.data?.status || params.data?.approvalStatus || ''
      },
      {
        field: 'fleet',
        headerName: this.t('label.fleetTraffic', 'Fleet Traffic'),
        flex: 1,
        minWidth: 140,
        valueGetter: (params: any) => params.data?.fleetTrafficName || params.data?.fleet || ''
      },
      {
        field: 'segment',
        headerName: this.t('label.segment', 'Segment'),
        flex: 1,
        minWidth: 120
      },
      {
        field: 'remarks',
        headerName: this.t('label.remarks', 'Remarks'),
        flex: 1,
        minWidth: 200
      }
    ];
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  private mapTripExpenses(list: any[]): any[] {
    return list.map((item: any) => {
      // Driver code resolution (direct, from trip, or parsed from nameCode)
      let driverCode = item.driverCode || item.trip?.driverCode || item.trip?.driver?.code || '';
      if (!driverCode) {
        const nameCode = item.driverNameCode || item.trip?.driver?.nameCode || item.trip?.driverName || '';
        const match = nameCode.match(/\(([^)]+)\)/);
        if (match) {
          driverCode = match[1];
        }
      }

      const driverName = item.driverName || item.trip?.driverName || item.trip?.driver?.name || '';
      const driverNameCode =
        item.driverNameCode ||
        item.trip?.driver?.nameCode ||
        (driverName && driverCode ? `${driverName} (${driverCode})` : driverName);

      const fleetTrafficName =
        item.fleetTrafficName ||
        item.fleet ||
        item.trip?.fleetTrafficName ||
        item.trip?.fleetTraffic?.fleetTrafficName ||
        item.trip?.vehicle?.fleetTraffic?.fleetTrafficName ||
        item.vehicle?.fleetTraffic?.fleetTrafficName ||
        '';

      const segment =
        item.segment ||
        item.trip?.segment?.codeValue ||
        item.trip?.segment ||
        item.trip?.vehicle?.segment?.codeValue ||
        item.vehicle?.segment?.codeValue ||
        '';

      const tripNumber = item.tripNumber || item.trip?.tripNumber || item.trip?.tripNo || '';
      const vehicleNumber =
        item.vehicleNumber ||
        item.trip?.vehicleNumber ||
        item.trip?.vehicle?.vehicleNumber ||
        item.vehicle?.vehicleNumber ||
        '';

      const expenseDate = item.expenseDate || item.requestDate || item.createdAt || '';
      const expenseTypeName =
        item.expenseType?.codeValue ||
        item.expenseType?.name ||
        (typeof item.expenseType === 'string' ? item.expenseType : '');

      const approvalStatus = item.approvalStatus || item.status?.codeValue || '';
      const expenseStatus = item.expenseStatus || '';
      const status = item.status?.codeValue || item.approvalStatus || item.expenseStatus || '';

      return {
        ...item,
        expenseRequestNo: item.expenseRequestNo || '',
        expenseDate: expenseDate,
        requestDate: expenseDate,
        tripNumber: tripNumber,
        rtNumber: item.rtNumber || item.trip?.rtNumber || '',
        vehicleNumber: vehicleNumber,
        driverCode: driverCode,
        driverName: driverName,
        driverNameCode: driverNameCode,
        expenseType: expenseTypeName,
        rawExpenseType: item.expenseType,
        expenseAmount: item.expenseAmount ?? null,
        approvedAmount: item.approvedAmount ?? null,
        status: status,
        rawStatus: item.status,
        approvalStatus: approvalStatus,
        expenseStatus: expenseStatus,
        fleet: fleetTrafficName,
        fleetTrafficName: fleetTrafficName,
        segment: segment,
        remarks: item.remarks || item.remark || '',
        tripStatus: item.tripStatus || item.trip?.previousStatus || item.trip?.status?.codeValue || '',
        routeName: item.routeName || item.trip?.routeName || '',
        source: item.trip?.source || '',
        destination: item.trip?.destination || ''
      };
    });
  }

  getData(payload: any) {
    const finalPayload = this.buildPayload();
    this.tripExpensesService
      .getTripExpenses(finalPayload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          const rawList = response?.data?.data || response?.data?.value || (Array.isArray(response?.data) ? response?.data : []);
          this.rowData = this.mapTripExpenses(rawList);
          this.totalItems = response?.data?.totalRecords ?? response?.data?.pagination?.total ?? response?.data?.total ?? rawList.length;
        },
        error: () => {
          this.rowData = [];
          this.totalItems = 0;
          this.utilityService.showError(this.t('errorMessages.failedToLoadData', 'Failed to load trip expenses data.'));
        }
      });
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page || 1,
      limit: this.lastPayload.limit || 25,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        expenseType: true,
        status: true,
        trip: {
          include: {
            driver: true,
            vehicle: {
              include: {
                fleetTraffic: true,
                segment: true
              }
            }
          }
        }
      },
      ...extra
    };
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onSelectionChange(event: any) {
    this.lastSelectedRows = Array.isArray(event) ? event : [];
  }

  exportFn = (payload: any) => {
    const selectedIds = this.lastSelectedRows.map((r: any) => r?.id).filter(Boolean);
    const extraFilters = selectedIds.length > 0 ? { filters: { id: { in: selectedIds } } } : {};
    const finalPayload = this.buildPayload({ ...payload, ...extraFilters });
    return this.tripExpensesService.getTripExpenses(finalPayload).pipe(
      map((response: any) => {
        if (response?.data) {
          const rawList = response.data.data || response.data.value || (Array.isArray(response.data) ? response.data : []);
          response.data.data = this.mapTripExpenses(rawList);
        }
        return response;
      })
    );
  };

  addData() {
    this.router.navigate(['/operations/fleet-operations/trip-expenses/trip-expenses-form'], {
      queryParams: { mode: 'add', returnUrl: this.router.url },
      info: { returnUrl: this.router.url }
    });
  }

  editData(row: any) {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected) return;

    this.router.navigate(['/operations/fleet-operations/trip-expenses/trip-expenses-form'], {
      queryParams: { returnUrl: this.router.url },
      state: { row: selected },
      info: { initialValue: selected, returnUrl: this.router.url }
    });
  }

  viewData(row: any) {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected) return;

    this.router.navigate(['/operations/fleet-operations/trip-expenses/trip-expenses-form'], {
      queryParams: { returnUrl: this.router.url },
      state: { row: selected, viewOnly: true },
      info: { initialValue: selected, viewOnly: true, returnUrl: this.router.url }
    });
  }

  confirmDelete(item: any) {
    const idArray = Array.isArray(item) ? item.map((row: any) => row.id).filter(Boolean) : [item?.id].filter(Boolean);

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.masterApiService.deleteMaster(this.masterKey, idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
