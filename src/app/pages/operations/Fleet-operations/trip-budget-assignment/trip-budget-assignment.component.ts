import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject } from 'rxjs';
import { FleetOperationsService } from '../fleet-operations.service';
import { UtilityService } from '@/layout/service/utility.service';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { TripAdvanceRequestService } from '../Trip-Advance-Request/trip-advance-request.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TmsDatePipe } from '@/shared/pipe/tms-date.pipe';

@Component({
  selector: 'app-trip-budget-assignment',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, CommonModule, DialogModule, TableModule, SortableFilterTableComponent],
  templateUrl: './trip-budget-assignment.component.html',
  styleUrl: './trip-budget-assignment.component.scss'
})
export class TripBudgetAssignmentComponent {
  private fleetOperationsService = inject(FleetOperationsService);
  private roleManagementService = inject(RoleManagementService);
  private readonly tmsDatePipe = inject(TmsDatePipe);
  private destroy$ = new Subject<void>();
  private utilityService = inject(UtilityService);
  private tripAdvanceRequestService = inject(TripAdvanceRequestService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private gridApi!: any;

  // History dialog state
  showHistoryDialog = false;
  historyTitle = '';
  historyData: any[] = [];
  historyColumns: SortableFilterColumn[] = [];
  isHistoryLoading = false;
  currentClickedField = '';

  formatCurrency(value: any): string {
    if (value == null || isNaN(Number(value))) return '';
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(value));
  }

  hyperlinkFields = [
    'advReqHSD',
    'advReqHSDAmount',
    'advReqAmount',
    'advOtherRequestAmount',
    'advHSDDisbursed',
    'advHSDDisbursedAmount',
    'advDisbursedAmount',
    'advOtherDisbursedAmount'
  ];

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showRefreshBudget = false;
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs = [];
  showStockForm = false;
  selectedRow: any = null;
  defaultColDef = {
    resizable: true,
    editable: true,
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
    },
    onGridReady: (params: any) => {
      this.gridApi = params.api;
    }
  };

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.fleetOperationsService.getTripBudgetAssignment(finalPayload);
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
  }


  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
    // If selection is part of payload, update selectedRow
    if (payload.selectedRow) {
      this.selectedRow = payload.selectedRow;
    }
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showRefreshBudget = permissions.includes('write');

  }

  getData(payload: any) {
    const apiPayload = this.buildPayload();
    this.fleetOperationsService.getTripBudgetAssignment(apiPayload).subscribe((response: any) => {
      const data = response?.data?.data || [];
      this.rowData = data.map((item: any) => ({
        ...item,
        advOtherRequestAmount: item.advReqOtherAmount ?? item.advReqOther ?? item.advOtherRequestAmount,
        advOtherDisbursedAmount: item.advOtherDisbursedAmount ?? item.advDisbursedOtherAmount ?? item.otherDisbursedAmount,
        advOtherUnsettledAmount: item.advOtherUnsettledAmount ?? item.advUnsettledOtherAmount ?? item.otherUnsettledAmount
      }));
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
      ...extra
    };
  }

  onRefreshBudget(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToRefresh', 'Please select a row to refresh.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.invalidRecordSelected', 'Invalid record selected.'));
      return;
    }
    this.fleetOperationsService.refreshBudget(selected.id, {}).subscribe({
      next: () => {
        this.getData(this.lastPayload);
      },
      error: (error) => {
      }
    });
  }

  onHyperLinkClicked(row: any) {
    const selected = Array.isArray(row) ? row[0] : row;
    const vehicleNumber = selected?.vehicleNumber;
    const tripNumber = selected?.tripNumber || selected?.trip?.tripNumber || selected?.tripNo || selected?.trip?.tripNo;

    if (!vehicleNumber) {
      this.utilityService.showWarn(this.t('info.vehicleNumberNotFound', 'Vehicle number not found.'));
      return;
    }

    const focusedCell = this.gridApi?.getFocusedCell();
    const clickedField = focusedCell?.column?.getColDef()?.field || '';

    if (!clickedField || !this.hyperlinkFields.includes(clickedField)) {
      return;
    }

    this.currentClickedField = clickedField;
    const tripTitleSuffix = tripNumber ? ` | ${this.t('label.tripNumber', 'Trip')}: ${tripNumber}` : '';
    this.historyTitle = `${this.t('label.historyForVehicle', 'History for Vehicle')}: ${vehicleNumber}${tripTitleSuffix} (${this.getFieldName(clickedField)})`;

    const isDisb = this.isDisbursementField(clickedField);
    const isLit = this.isLitersField(clickedField);

    if (isDisb) {
      this.historyColumns = [
        { key: 'tripNumber', header: this.t('label.tripNumber', 'Trip Number'), sortable: true, filterable: true },
        { key: 'advanceRequestNo', header: this.t('label.advanceRequestNo', 'Advance Request No'), sortable: true, filterable: true },
        { key: 'driverName', header: this.t('label.driverName', 'Driver Name'), sortable: true, filterable: true },
        {
          key: 'disburseDate',
          header: this.t('label.disburseDate', 'Disburse Date'),
          sortable: true,
          filterable: true,
          getValue: (r: any) => this.tmsDatePipe.transform(r.disburseDate, 'datetime')
        },
        isLit ? {
          key: 'disburseLitre',
          header: this.t('label.disburseLiters', 'Disburse Liters'),
          sortable: true,
          filterable: true,
          align: 'right',
          getValue: (r: any) => r.disburseLitre != null ? `${r.disburseLitre} Ltr` : ''
        } : {
          key: 'disburseAmount',
          header: this.t('label.disburseAmount', 'Disburse Amount'),
          sortable: true,
          filterable: true,
          align: 'right',
          getValue: (r: any) => this.formatCurrency(r.disburseAmount)
        },
        { key: 'disburseSource', header: this.t('label.disburseSource', 'Disburse Source'), sortable: true, filterable: true },
        { key: 'remarks', header: this.t('label.remarks', 'Remarks'), sortable: false, filterable: true, wrap: true }
      ];
    } else {
      this.historyColumns = [
        { key: 'tripNumber', header: this.t('label.tripNumber', 'Trip Number'), sortable: true, filterable: true },
        { key: 'advanceRequestNo', header: this.t('label.advanceRequestNo', 'Advance Request No'), sortable: true, filterable: true },
        { key: 'driverName', header: this.t('label.driverName', 'Driver Name'), sortable: true, filterable: true },
        isLit ? {
          key: 'hsdLtr',
          header: this.t('label.requestedLiters', 'Requested Liters'),
          sortable: true,
          filterable: true,
          align: 'right',
          getValue: (r: any) => r.hsdLtr != null ? `${r.hsdLtr} Ltr` : ''
        } : {
          key: 'advanceAmount',
          header: this.t('label.amount', 'Amount'),
          sortable: true,
          filterable: true,
          align: 'right',
          getValue: (r: any) => this.formatCurrency(r.advanceAmount)
        },
        {
          key: 'advancePurpose',
          header: this.t('label.advancePurpose', 'Advance Purpose'),
          sortable: true,
          filterable: true,
          getValue: (r: any) => this.getPurposeName(r)
        },
        {
          key: 'createdAt',
          header: this.t('label.requestDate', 'Request Date'),
          sortable: true,
          filterable: true,
          getValue: (r: any) => this.tmsDatePipe.transform(r.createdAt, 'datetime')
        },
        { key: 'remarks', header: this.t('label.remarks', 'Remarks'), sortable: false, filterable: true, wrap: true }
      ];
    }

    this.showHistoryDialog = true;
    this.isHistoryLoading = true;
    this.historyData = [];

    const payload = {
      filters: {
        vehicleNumber: { equals: vehicleNumber },
        ...(tripNumber ? { tripNumber: { equals: tripNumber } } : {})
      },
      select: {
        id: true,
        advanceRequestNo: true,
        tripNumber: true,
        driverName: true,
        hsdLtr: true,
        advanceAmount: true,
        remarks: true,
        createdAt: true,
        givenDiesel: true,
        givenLitre: true,
        advanceGivenCash: true,
        hsdRatePerLitre: true,
        hsdSourceId: true,
        fuelTypeId: true,
        disburses: {
          select: {
            id: true,
            disburseAmount: true,
            disburseLtr: true,
            disburseLitre: true,
            disburseDate: true,
            disburseSource: true,
            remarks: true,
            disburseBy: true,
            createdAt: true
          }
        },
        advancePurpose: {
          select: {
            id: true,
            subAdvType: true,
            name: true,
            codeValue: true,
            advanceType: {
              select: {
                id: true,
                codeValue: true
              }
            }
          }
        },
        advanceType: {
          select: {
            id: true,
            codeValue: true,
            advanceType: {
              select: {
                id: true,
                codeValue: true
              }
            }
          }
        },
        status: {
          select: {
            id: true,
            codeValue: true
          }
        }
      },
      sortBy: 'createdAt',
      sortOrder: 'desc'
    };

    this.tripAdvanceRequestService.getTripAdvanceRequests(payload).subscribe({
      next: (res: any) => {
        this.isHistoryLoading = false;
        let list = res?.data?.data || res?.data || [];

        // Classify columns to filter the advance records
        const isFuelCol = ['budgetedHSD', 'advReqHSD', 'advReqHSDAmount', 'advHSDDisbursed', 'advHSDDisbursedAmount'].includes(clickedField);
        const isOtherCol = ['advOtherRequestAmount', 'advOtherDisbursedAmount', 'advOtherUnsettledAmount'].includes(clickedField);
        const isCashCol = ['budgetAmount', 'advReqAmount', 'advDisbursedAmount'].includes(clickedField);

        list = list.filter((req: any) => {
          const typeCode = (req.advanceType?.advanceType?.codeValue || req.advanceType?.codeValue || req.advancePurpose?.advanceType?.codeValue || '').toUpperCase();
          const isFuel = typeCode === 'FUEL' || typeCode === 'HSD' || !!req.hsdSourceId || !!req.fuelTypeId;
          const isOther = typeCode === 'OTHER';
          if (isFuelCol) {
            return isFuel;
          } else if (isOtherCol) {
            return isOther;
          } else if (isCashCol) {
            return !isFuel && !isOther;
          }
          return true;
        });
        if (this.isDisbursementField(clickedField)) {
          const disbList: any[] = [];
          list.forEach((req: any) => {
            if (req.disburses && Array.isArray(req.disburses)) {
              req.disburses.forEach((disb: any) => {
                const disburseLtrVal = disb.givenLitre ?? disb.givenLitres ?? disb.givenDiesel ?? disb.disburseLtr ?? disb.disburseLitre ?? req.givenDiesel ?? req.givenLitre;
                const isFuelDisb = isFuelCol && (disb.disburseSource?.toLowerCase() === 'fuel' || disburseLtrVal != null);
                const isCashDisb = isCashCol && (disb.disburseSource?.toLowerCase() === 'cash' || (!isFuelDisb && disb.disburseAmount != null));

                if (isFuelCol && isFuelDisb) {
                  disbList.push({
                    ...disb,
                    disburseLitre: disb.disburseLitre ?? disburseLtrVal,
                    advanceRequestNo: req.advanceRequestNo,
                    tripNumber: req.tripNumber,
                    driverName: req.driverName
                  });
                } else if (isCashCol && isCashDisb) {
                  disbList.push({
                    ...disb,
                    disburseAmount: disb.advanceGivenCash ?? disb.disburseAmount ?? req.advanceGivenCash,
                    advanceRequestNo: req.advanceRequestNo,
                    tripNumber: req.tripNumber,
                    driverName: req.driverName
                  });
                } else if (!isFuelCol && !isCashCol) {
                  disbList.push({
                    ...disb,
                    disburseLitre: disb.disburseLitre ?? disburseLtrVal,
                    disburseAmount: disb.advanceGivenCash ?? disb.disburseAmount ?? req.advanceGivenCash,
                    advanceRequestNo: req.advanceRequestNo,
                    tripNumber: req.tripNumber,
                    driverName: req.driverName
                  });
                }
              });
            }
          });
          this.historyData = disbList;
        } else {
          this.historyData = list;
        }
      },
      error: (err: any) => {
        this.isHistoryLoading = false;
        this.utilityService.showError(this.t('error.failedToFetchHistory', 'Failed to fetch history data.'));
      }
    });
  }

  isDisbursementField(field: string): boolean {
    return [
      'advHSDDisbursed',
      'advHSDDisbursedAmount',
      'advDisbursedAmount',
      'advOtherDisbursedAmount'
    ].includes(field);
  }

  isLitersField(field: string): boolean {
    return [
      'budgetedHSD',
      'advReqHSD',
      'advHSDDisbursed'
    ].includes(field);
  }

  private getFieldName(field: string): string {
    const fieldMapping: { [key: string]: string } = {
      budgetedHSD: this.t('label.budgetedHSD', 'Budgeted HSD'),
      budgetAmount: this.t('label.budgetAmount', 'Budget Amount'),
      advReqHSD: this.t('label.advReqHSD', 'Adv Req HSD'),
      advReqHSDAmount: this.t('label.advReqHSDAmount', 'Adv Req HSD Amount'),
      advReqAmount: this.t('label.advReqAmount', 'Adv Req Amount'),
      advOtherRequestAmount: this.t('label.advOtherRequestAmount', 'Adv Other Request Amount'),
      advHSDDisbursed: this.t('label.advHSDDisbursed', 'Adv HSD Disbursed'),
      advHSDDisbursedAmount: this.t('label.advHSDDisbursedAmount', 'Adv HSD Disbursed Amount'),
      advDisbursedAmount: this.t('label.advDisbursedAmount', 'Adv Disbursed Amount'),
      advOtherDisbursedAmount: this.t('label.advOtherDisbursedAmount', 'Adv Other Disbursed Amount'),
      balancedAmount: this.t('label.balancedAmount', 'Balanced Amount'),
      advOtherUnsettledAmount: this.t('label.advOtherUnsettledAmount', 'Adv Other Unsettled Amount')
    };
    return fieldMapping[field] || field;
  }

  getPurposeName(row: any): string {
    return row.advancePurpose?.subAdvType || row.advancePurpose?.name || row.advancePurpose?.codeValue || row.advancePurposeId || '';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
