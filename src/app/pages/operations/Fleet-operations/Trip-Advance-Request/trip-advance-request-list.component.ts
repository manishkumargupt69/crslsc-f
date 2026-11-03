import { TripAdvanceRequestService } from './trip-advance-request.service';
import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { Subject, takeUntil, map } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { TRIP_ADVANCE_REQUEST_ENDPOINTS } from '@/apiEndPoint';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';

@Component({
  selector: 'app-trip-advance-request-list',
  standalone: true,
  imports: [CommonModule, FormsModule, MasterListComponent, DialogModule, TextareaModule, ButtonModule],
  templateUrl: './trip-advance-request-list.component.html'
})
export class TripAdvanceRequestListComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private utilityService = inject(UtilityService);
  private tripAdvanceRequestService = inject(TripAdvanceRequestService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${TRIP_ADVANCE_REQUEST_ENDPOINTS.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  lastSelectedRows: any[] = [];
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showCancel = true;

  showCancelDialog = false;
  cancelRemarks = '';
  cancelRemarksSubmitted = false;
  isCancelling = false;
  selectedCancelRecordId: string | null = null;

  moduleName = '';
  componentName = '';

  get columnDefs() {
    return [
      { field: 'advanceRequestNo', headerName: this.t('label.tripAdvanceRequestNo', 'Trip Advance Request No'), flex: 1, minWidth: 200, checkboxSelection: true, headerCheckboxSelection: true },
      { field: 'vehicleNumber', headerName: this.t('label.vehicleNumber', 'Vehicle Number'), flex: 1, minWidth: 150 },
      { field: 'tripNumber', headerName: this.t('label.tripNumber', 'Trip Number'), flex: 1, minWidth: 150 },
      {
        field: 'trip.loadStatus',
        headerName: this.t('label.tripCategory', 'Trip Category'),
        flex: 1,
        minWidth: 150,
        valueGetter: (params: any) => params.data?.trip?.loadStatus?.codeValue || params.data?.trip?.loadStatus || ''
      },
      { field: 'driverName', headerName: this.t('label.driverName', 'Driver Name'), flex: 1, minWidth: 150 },
      { field: 'driverCode', headerName: this.t('label.driverCode', 'Driver Code'), flex: 1, minWidth: 150 },
      { field: 'fleetTrafficName', headerName: this.t('label.fleetTraffic', 'Fleet Traffic'), flex: 1, minWidth: 150 },
      { field: 'advanceAmount', headerName: this.t('label.amount', 'Amount'), flex: 1, minWidth: 120 },
      {
        field: 'fuelCity.name',
        headerName: this.t('label.fuelCity', 'Fuel City'),
        flex: 1,
        minWidth: 150,
        valueGetter: (params: any) => params.data?.fuelCity?.name || params.data?.fuelCity?.nameCode || ''
      },
      {
        field: 'vehicle.gpsLastLocation',
        headerName: this.t('label.gpsLocation', 'GPS Location'),
        flex: 1,
        minWidth: 180
      },
      { field: 'advanceGivenCash', headerName: this.t('label.advanceGivenCash', 'Advance Given (Cash)'), flex: 1, minWidth: 150 },
      { field: 'status', headerName: this.t('label.status', 'Status'), flex: 1, minWidth: 120 }
    ];
  }

  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  private mapTripAdvanceRequests(list: any[]): any[] {
    return list.map((item: any) => {
      const isFuelTypeDiesel = item.fuelType?.codeValue?.toLowerCase() === 'diesel';
      let hsdSourceVal = item.hsdSource;
      let fuelTypeVal = item.fuelType;

      if (item.fuelType && !isFuelTypeDiesel) {
        hsdSourceVal = item.fuelType;
        fuelTypeVal = { ...item.fuelType, codeValue: 'Diesel' };
      }

      let driverCodeFallback = item.driverCode || item.trip?.driverCode || item.trip?.driver?.codeValue || item.trip?.driver?.driverCode || item.trip?.driver?.code || '';
      if (!driverCodeFallback) {
        const nameCode = item.trip?.driver?.nameCode || item.driver?.nameCode || '';
        if (nameCode) {
          const match = nameCode.match(/\(([^)]+)\)/);
          if (match) {
            driverCodeFallback = match[1];
          }
        }
      }
      const fleetTrafficNameFallback = item.fleetTrafficName || item.trip?.fleetTrafficName || item.trip?.fleetTraffic?.fleetTrafficName || item.vehicle?.fleetTraffic?.fleetTrafficName || '';

      return {
        ...item,
        driverCode: driverCodeFallback,
        fleetTrafficName: fleetTrafficNameFallback,
        hsdSource: hsdSourceVal,
        fuelType: fuelTypeVal,
        status: item.status?.codeValue || item.status || ''
      };
    });
  }

  exportFn = (payload: any) => {
    const selectedIds = this.lastSelectedRows.map((r: any) => r?.id).filter(Boolean);
    const extraFilters = selectedIds.length > 0 ? { filters: { id: { in: selectedIds } } } : {};
    const finalPayload = this.buildPayload({ ...payload, ...extraFilters });
    return this.tripAdvanceRequestService.getTripAdvanceRequests(finalPayload).pipe(
      map((response: any) => {
        if (response?.data) {
          response.data.data = this.mapTripAdvanceRequests(response.data.data || []);
        }
        return response;
      })
    );
  };

  onSelectionChange(event: any) {
    this.lastSelectedRows = Array.isArray(event) ? event : [];
  }

  constructor(private route: ActivatedRoute) { }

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
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  getData(payload: any) {
    this.tripAdvanceRequestService.getTripAdvanceRequests(this.buildPayload()).subscribe((response) => {
      this.rowData = this.mapTripAdvanceRequests(response?.data?.data || []);
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        attachments: true,
        advanceType: { include: { advanceType: true, subAdvTypes: true } },
        advancePurpose: true,
        hsdSource: true,
        fuelType: true,
        fuelVendor: true,
        fuelCity: true,
        status: true,
        vehicle: {
          select: {
            gpsLastLocation: true,
            fleetTraffic: {
              select: {
                fleetTrafficName: true
              }
            }
          }
        },
        trip: {
          include: {
            loadStatus: true,
            status: true,
            hsdSource: true,
            driver: {
              select: {
                id: true,
                name: true,
                nameCode: true,
                mobile: true,
                codeValue: true
              }
            }
          }
        }
      },
      ...extra
    };
  }

  async addData() {
    this.router.navigate(['/operations/fleet-operations/trip-advance-request/form'], {
      queryParams: { mode: 'add', returnUrl: this.router.url }
    });
  }
  viewData(row: any) {
    if (!row) {
      this.tripAdvanceRequestService.getTripAdvanceRequests(this.buildPayload()).subscribe((response) => {
        this.rowData = this.mapTripAdvanceRequests(response?.data?.data || []);
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/operations/fleet-operations/trip-advance-request/form'], {
      state: { row: selected, viewMode: true }
    });
  }

  async editData(row: any) {
    if (!row || (Array.isArray(row) && row.length === 0)) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEditRecord', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/operations/fleet-operations/trip-advance-request/form'], {
      state: { row: selected }
    });
  }

  onCancelRequest(rowOrRows?: any) {
    const selected = (Array.isArray(rowOrRows) ? rowOrRows[0] : rowOrRows) || this.lastSelectedRows[0];
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRequestToCancel', 'Please select a trip advance request to cancel.'));
      return;
    }

    this.selectedCancelRecordId = selected.id;
    this.cancelRemarks = '';
    this.cancelRemarksSubmitted = false;
    this.showCancelDialog = true;
  }

  confirmCancelRequest() {
    if (!this.cancelRemarks?.trim()) {
      this.cancelRemarksSubmitted = true;
      this.utilityService.showWarn(this.t('errorMessages.remarksRequired', 'Remarks are required for cancellation.'));
      return;
    }

    if (!this.selectedCancelRecordId) return;

    this.isCancelling = true;
    const remarkVal = this.cancelRemarks.trim();
    this.tripAdvanceRequestService.cancelTripAdvanceRequest(this.selectedCancelRecordId, { remark: remarkVal, remarks: remarkVal })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.utilityService.showSuccess(this.t('messages.requestCancelledSuccess', 'Trip request cancelled successfully.'));
          this.isCancelling = false;
          this.showCancelDialog = false;
          this.getData(this.lastPayload);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.cancelFailed', 'Failed to cancel trip request.'));
          this.isCancelling = false;
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
