import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { ButtonModule } from 'primeng/button';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { FleetService } from '../fleet.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TmsDatePipe } from '@/shared/pipe/tms-date.pipe';

@Component({
  selector: 'app-tripsheet',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, DialogModule, SkeletonModule, ButtonModule, CommonModule, SortableFilterTableComponent],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './tripsheet.component.html',
  styleUrl: './tripsheet.component.scss'
})
export class TripsheetComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private fleetService = inject(FleetService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  private readonly tmsDatePipe = inject(TmsDatePipe);
  readonly t = this.translationService.translate.bind(this.translationService);
  showTripDialog = false;
  tripData: any[] = [];
  tripLoading = false;
  selectedTripSheetNumber = '';
  tripColumns: SortableFilterColumn[] = [];

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs = [];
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

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.fleetService.getTripsheet(finalPayload);
  };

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
    this.initTripColumns();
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
    this.fleetService.getTripsheet(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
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
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      include: {
        vehicle: { select: { vehicleNumber: true } },
        driver: { select: { nameCode: true } },
        status: { select: { codeValue: true } },
        branch: { select: { nameCode: true } }
      }
    };
  }


  async addData() {
    this.router.navigate(['/masterData/fleet/tripsheet/tripsheet-form'], {
      // info: {
      //   master: 'tripsheet',
      //   initialValue: {},
      //   returnUrl: this.router.url
      // }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.fleetService.getTripsheet(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/fleet/tripsheet/tripsheet-form'], {
      state: {
        row: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }
    this.router.navigate(['/masterData/fleet/tripsheet/tripsheet-form'], {
      state: {
        row: selected,
        returnUrl: this.router.url
      }
    });
  }

  tripsheetSettlement(row?: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheetForSettlement', 'Please select a tripsheet for settlement.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const tripsheetId = selected?.id || selected?.tripsheetId || selected?.tripsheetNo;
    if (!tripsheetId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheetForSettlement', 'Please select a tripsheet for settlement.')
      );
      return;
    }
    this.router.navigate(['/masterData/fleet/tripsheet', tripsheetId], {
      state: {
        row: selected,
        returnUrl: this.router.url
      }
    });
  }

  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string'
        ? [item]
        : item && typeof item === 'object' && item.id
          ? [item.id]
          : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    const messageText = this.t(
      'dialogs.confirmDeleteRecords',
      `Are you sure you want to delete ${idArray.length} record(s)?`,
      { count: idArray.length }
    );
    const headerText = this.t('dialogs.deleteConfirmation', 'Delete Confirmation');

    this.confirmationService.confirm({
      message: messageText,
      header: headerText,
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.fleetService?.deleteTripsheet(idArray)?.subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  operationalClose(row?: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheetForOperationalClose', 'Please select a tripsheet to operationally close.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const tripsheetId = selected?.id;
    if (!tripsheetId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheetForOperationalClose', 'Please select a tripsheet to operationally close.')
      );
      return;
    }

    this.fleetService.operationalClose(tripsheetId).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('info.operationalCloseSuccess', 'Tripsheet operationally closed successfully.'));
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || err?.message || this.t('errorMessages.operationalCloseFailed', 'Failed to operationally close tripsheet.'));
      }
    });
  }

  financialClose(row?: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheetForFinancialClose', 'Please select a tripsheet to financially close.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const tripsheetId = selected?.id;
    if (!tripsheetId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheetForFinancialClose', 'Please select a tripsheet to financially close.')
      );
      return;
    }

    this.fleetService.financialClose(tripsheetId).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('info.financialCloseSuccess', 'Tripsheet financially closed successfully.'));
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || err?.message || this.t('errorMessages.financialCloseFailed', 'Failed to financially close tripsheet.'));
      }
    });
  }

  initTripColumns(): void {
    this.tripColumns = [
      {
        key: 'tripNumber',
        header: this.t('label.tripNumber', 'Trip No.'),
        sortable: true,
        filterable: true,
        minWidth: '150px'
      },
      {
        key: 'status',
        header: this.t('label.status', 'Status'),
        sortable: true,
        filterable: true,
        minWidth: '120px',
        getValue: (row: any) => row?.status?.codeValue || row?.status || '-'
      },
      {
        key: 'routeName',
        header: this.t('label.routeName', 'Route Name'),
        sortable: true,
        filterable: true,
        minWidth: '220px',
        getValue: (row: any) => row?.routeName || '-'
      },
      {
        key: 'source',
        header: this.t('label.source', 'Source'),
        sortable: true,
        filterable: true,
        minWidth: '140px',
        getValue: (row: any) => row?.source || '-'
      },
      {
        key: 'destination',
        header: this.t('label.destination', 'Destination'),
        sortable: true,
        filterable: true,
        minWidth: '140px',
        getValue: (row: any) => row?.destination || '-'
      },
      {
        key: 'via',
        header: this.t('label.via', 'Via'),
        sortable: true,
        filterable: true,
        minWidth: '120px',
        getValue: (row: any) => row?.via || '-'
      },
      {
        key: 'vehicleNumber',
        header: this.t('label.vehicleNumber', 'Vehicle No.'),
        sortable: true,
        filterable: true,
        minWidth: '140px',
        getValue: (row: any) => row?.vehicleNumber || row?.vehicle?.vehicleNumber || '-'
      },
      {
        key: 'driverName',
        header: this.t('label.driverName', 'Driver Name'),
        sortable: true,
        filterable: true,
        minWidth: '160px',
        getValue: (row: any) => row?.driverName || row?.driver?.nameCode || '-'
      },
      {
        key: 'driverContact',
        header: this.t('label.driverContact', 'Driver Contact'),
        sortable: true,
        filterable: true,
        minWidth: '130px',
        getValue: (row: any) => row?.driverContact || '-'
      },
      {
        key: 'routeKm',
        header: this.t('label.routeKm', 'Route (KM)'),
        sortable: true,
        filterable: true,
        minWidth: '110px',
        getValue: (row: any) => row?.routeKm != null ? `${row.routeKm} km` : '-'
      },
      {
        key: 'routeEta',
        header: this.t('label.routeEta', 'Route ETA'),
        sortable: true,
        filterable: true,
        minWidth: '110px',
        getValue: (row: any) => row?.routeEta || '-'
      },
      {
        key: 'tripPlanStartDate',
        header: this.t('label.plannedStartDate', 'Plan Start Date'),
        sortable: true,
        filterable: true,
        minWidth: '160px',
        getValue: (row: any) => this.tmsDatePipe.transform(row.tripPlanStartDate, 'datetime') || '-'
      },
      {
        key: 'startDate',
        header: this.t('label.startDate', 'Start Date'),
        sortable: true,
        filterable: true,
        minWidth: '160px',
        getValue: (row: any) => this.tmsDatePipe.transform(row.startDate, 'datetime') || '-'
      },
      {
        key: 'endDate',
        header: this.t('label.endDate', 'End Date'),
        sortable: true,
        filterable: true,
        minWidth: '160px',
        getValue: (row: any) => this.tmsDatePipe.transform(row.endDate, 'datetime') || '-'
      },
      {
        key: 'customerName',
        header: this.t('label.customerName', 'Customer Name'),
        sortable: true,
        filterable: true,
        minWidth: '180px',
        getValue: (row: any) => row?.customerName || '-'
      },
      {
        key: 'loadStatus',
        header: this.t('label.loadStatus', 'Load Status'),
        sortable: true,
        filterable: true,
        minWidth: '120px',
        getValue: (row: any) => row?.loadStatus || '-'
      },
      {
        key: 'ownershipType',
        header: this.t('label.ownershipType', 'Ownership Type'),
        sortable: true,
        filterable: true,
        minWidth: '130px',
        getValue: (row: any) => row?.ownershipType || '-'
      },
      {
        key: 'totalWeight',
        header: this.t('label.totalWeight', 'Total Weight'),
        sortable: true,
        filterable: true,
        minWidth: '120px',
        getValue: (row: any) => row?.totalWeight != null ? `${row.totalWeight}` : '-'
      },
      {
        key: 'totalVolume',
        header: this.t('label.totalVolume', 'Total Volume'),
        sortable: true,
        filterable: true,
        minWidth: '120px',
        getValue: (row: any) => row?.totalVolume != null ? `${row.totalVolume}` : '-'
      }
    ];
  }

  openTripDialog(row?: any): void {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheet', 'Please select a tripsheet.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const tripsheetId = selected?.id;
    if (!tripsheetId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectTripsheet', 'Please select a tripsheet.')
      );
      return;
    }

    this.selectedTripSheetNumber = selected?.tripSheetNumber || '';
    this.showTripDialog = true;
    this.tripLoading = true;
    this.tripData = [];

    const payload = {
      filters: {
        tripSheetId: tripsheetId
      },
      include: {
        "branch": {
          "select": {
            nameCode: true
          }
        },
        "status": {
          "select": {
            "codeValue": true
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
        }
      }
    };

    this.fleetService.getTrip(payload).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response: any) => {
        this.tripLoading = false;
        this.tripData = response?.data?.data || [];
      },
      error: (err: any) => {
        this.tripLoading = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.fetchTripsFailed', 'Failed to load trips for this tripsheet.')
        );
      }
    });
  }

  onTripDialogHide(): void {
    this.tripData = [];
    this.selectedTripSheetNumber = '';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}



