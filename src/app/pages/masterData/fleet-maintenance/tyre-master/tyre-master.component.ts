import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { INVENTORY_STATUS_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-tyre-master',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    TextareaModule,
    ReactiveFormsModule,
    FormsModule,
    CommonModule,
    LazyDropdownComponent
  ],
  templateUrl: './tyre-master.component.html',
  styleUrl: './tyre-master.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class TyreMasterComponent implements OnInit {
  private fleetService = inject(FleetMaintenanceService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private router = inject(Router);
  private utilityService = inject(UtilityService);
  private commonFunctionService = inject(CommonFunctionService);
  private fb = inject(FormBuilder);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  selectedRow: any = null;
  showStatusDialog = false;
  isSubmitting = false;
  statusForm!: FormGroup;
  selectedInventoryStatusOption: any = null;
  inventoryStatusEndpoint = INVENTORY_STATUS_ENDPOINTS.GET_ALL;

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
    minWidth: 150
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
    return this.fleetService.getTyreMaster(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      search: this.lastPayload.search ? { name: this.lastPayload.search } : {},
      sortBy: this.lastPayload.sortBy || "createdAt",
      sortOrder: this.lastPayload.sortOrder || "desc",
      filters: this.lastPayload.filters || {},
      ...extra,
      include: {
        tyreItem: { select: { nameCode: true } },
        tyreType: { select: { codeValue: true } },
        status: { select: { codeValue: true } },
        stockStatus: { select: { nameCode: true } },
        vendor: { select: { nameCode: true } },
        oemVehicle: { select: { vehicleNumber: true } },
        currentVehicle: { select: { vehicleNumber: true } },
        currentLocation: { select: { nameCode: true } },
        currentStore: { select: { storeName: true } },
        wheelPosition: { select: { codeValue: true } },
        inventoryStatus: { select: { nameCode: true } }
      }
    };
  }

  constructor(private route: ActivatedRoute) {
    this.statusForm = this.fb.group({
      inventoryStatusId: [null, Validators.required],
      remarks: ['']
    });
  }

  get selectedRowData(): any {
    if (!this.selectedRow) return null;
    return Array.isArray(this.selectedRow) ? this.selectedRow[0] : this.selectedRow;
  }

  get inventoryStatusPayload(): any {
    return {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { nameCode: true, id: true }
    };
  }

  onRowSelect(row: any) {
    this.selectedRow = row;
  }

  onInventoryStatusChange(value: any) {
    this.statusForm.get('inventoryStatusId')?.setValue(value);
  }

  onInventoryStatusSelect(option: any) {
    this.selectedInventoryStatusOption = option;
  }

  openStatusDialog() {
    if (!this.selectedRowData) {
      this.utilityService.showWarn('Please select a tyre first.');
      return;
    }
    this.statusForm.reset();
    this.selectedInventoryStatusOption = null;

    const currentStatusId = this.selectedRowData.inventoryStatusId;
    if (currentStatusId) {
      this.statusForm.patchValue({
        inventoryStatusId: currentStatusId
      });
      this.selectedInventoryStatusOption = {
        id: currentStatusId,
        nameCode: this.selectedRowData.inventoryStatus?.nameCode || ''
      };
    }

    this.showStatusDialog = true;
  }

  navigateToTraceTyre() {
    if (!this.selectedRowData) {
      this.utilityService.showWarn(this.t('errorMessages.selectTyreFirst', 'Please select a tyre first.'));
      return;
    }
    const tyreId = this.selectedRowData.id;
    const tyreNumber = this.selectedRowData.tyreNumber;
    this.router.navigate(['/fleet-maintenance/trace-tyre'], {
      queryParams: { id: tyreId, tyreNumber: tyreNumber }
    });
  }

  closeStatusDialog() {
    this.showStatusDialog = false;
    this.statusForm.reset();
    this.selectedInventoryStatusOption = null;
    this.selectedRow = null;
  }

  submitStockStatus() {
    if (this.statusForm.invalid || !this.selectedRowData) {
      return;
    }
    this.isSubmitting = true;
    const payload = this.statusForm.value;
    const tyreId = this.selectedRowData.id;

    this.fleetService.updateTyreStockStatus(tyreId, payload).subscribe({
      next: (response) => {
        this.utilityService.showSuccess(this.t('info.stockStatusUpdatedSuccessfully', 'Stock status updated successfully'));
        this.closeStatusDialog();
        this.isSubmitting = false;
        this.getData(this.lastPayload);
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdate', 'Failed to update stock status'));
        this.isSubmitting = false;
      }
    });
  }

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
    this.fleetService.getTyreMaster(this.buildPayload()).subscribe((response: any) => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  viewData(row: any) {
    if (!row) {
      this.fleetService.getTyreMaster(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/fleet-maintenance/tyre-master/tyre-master-form'], {
      info: {
        master: 'tyre',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }
  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/masterData/fleet-maintenance/tyre-master/tyre-master-form'], {
      info: {
        master: 'tyre',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
