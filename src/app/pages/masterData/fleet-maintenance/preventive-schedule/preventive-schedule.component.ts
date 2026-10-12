import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { PRODUCT_MODEL_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';

@Component({
  selector: 'app-preventive-schedule',
  standalone: true,
  imports: [
    CommonModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    ReactiveFormsModule,
    LazyDropdownComponent
  ],
  providers: [ConfirmationService],
  templateUrl: './preventive-schedule.component.html',
  styleUrl: './preventive-schedule.component.scss'
})
export class PreventiveScheduleComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(FleetMaintenanceService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';

  generalCodeMap = new Map<string, string>();

  columnDefs: any[] = [];

  // Row selection & Copy Dialog State
  selectedRow: any = null;
  isSingleRowSelected = false;

  showCopyDialog = false;
  isCopying = false;
  copyForm!: FormGroup;

  makeEndpoint = 'oem/search-oem';
  makePayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true }
  };
  modelEndpoint = PRODUCT_MODEL_ENDPOINTS.GET_ALL;

  selectedCopyMakeOption: any = null;
  selectedCopyModelOption: any = null;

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
    return this.config_Service.getAllPreventiveSchedule(this.buildPayload(payload));
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { vehicleMake: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      "include": {
        "make": {
          "select": {
            "nameCode": true
          }
        },
        "model": {
          "select": {
            "modelName": true,
            "capacityTon": true
          }
        },
        "details": {
          "select": {
            "workItem": true,
            "workGroup": {
              "select": {
                "id": true,
                "itemWorkSubGroup": {
                  "select": {
                    "id": true,
                    "codeValue": true
                  }
                }
              }
            },
            "everyRunKm": true,
            "periodDays": true,
            "mandatory": true
          }
        }
      },
      ...extra,
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {})
    };
  }

  ngOnInit() {
    console.log('Initializing PreventiveScheduleComponent with moduleName:', this.moduleName, 'and componentName:', this.componentName);

    this.copyForm = this.fb.group({
      makeId: [null, Validators.required],
      modelId: [null, Validators.required]
    });

    // 1. Parse route params for permission check
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
      this.setToolbarPermissions();
    });

    this.roleManagementService.accessControl$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.setToolbarPermissions();
    });

    // 4. Initial API Load
    console.log('Fetching preventive schedule data with payload:', this.lastPayload);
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
    this.config_Service.getAllPreventiveSchedule(this.buildPayload(payload)).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onSelectionChange(selected: any) {
    if (Array.isArray(selected)) {
      this.isSingleRowSelected = selected.length === 1;
      this.selectedRow = selected.length === 1 ? selected[0] : null;
    } else {
      this.isSingleRowSelected = !!selected;
      this.selectedRow = selected || null;
    }
  }

  getCopyModelPayload(): any {
    const makeId = this.copyForm?.get('makeId')?.value;
    return {
      sortBy: 'modelName',
      sortOrder: 'asc',
      select: { id: true, makeId: true, modelName: true },
      filters: makeId ? { makeId } : {}
    };
  }

  openCopyDialog(row?: any) {
    const targetRow = row || this.selectedRow;
    if (!targetRow || (Array.isArray(targetRow) && targetRow.length !== 1)) {
      this.utilityService.showWarn(this.t('errorMessages.selectOneRowToCopy', 'Please select a single row to copy.'));
      return;
    }
    const singleRow = Array.isArray(targetRow) ? targetRow[0] : targetRow;
    this.selectedRow = singleRow;

    this.copyForm.reset();
    this.selectedCopyMakeOption = null;
    this.selectedCopyModelOption = null;
    this.showCopyDialog = true;
  }

  closeCopyDialog() {
    this.showCopyDialog = false;
    this.copyForm.reset();
    this.selectedCopyMakeOption = null;
    this.selectedCopyModelOption = null;
  }

  onCopyMakeChange(option: any) {
    const makeId = option ? option.id : null;
    this.selectedCopyMakeOption = option;
    this.copyForm.patchValue({ makeId, modelId: null });
    this.selectedCopyModelOption = null;
  }

  onCopyModelChange(option: any) {
    const modelId = option ? option.id : null;
    this.selectedCopyModelOption = option;
    this.copyForm.patchValue({ modelId });
  }

  submitCopy() {
    if (this.copyForm.invalid) {
      this.copyForm.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields.'));
      return;
    }

    const scheduleId = this.selectedRow?.id;
    if (!scheduleId) {
      this.utilityService.showWarn(this.t('errorMessages.noRecordSelected', 'No record selected.'));
      return;
    }

    this.isCopying = true;
    const payload = {
      makeId: this.copyForm.value.makeId,
      modelId: this.copyForm.value.modelId
    };

    this.config_Service.copyPreventiveSchedule(scheduleId, payload).subscribe({
      next: () => {
        // this.utilityService.showSuccess(this.t('info.preventiveScheduleCopiedSuccess', 'Preventive Schedule copied successfully.'));
        this.isCopying = false;
        this.closeCopyDialog();
        this.getData(this.lastPayload);
      },
      error: () => {
        this.isCopying = false;
      }
    });
  }

  async addData() {
    this.router.navigate(['/masterData/fleet-maintenance/preventive-schedule/preventive-schedule-form'], {
      info: {
        master: 'preventive-schedule',
        initialValue: {},
        returnUrl: this.router.url
      }
    } as any);
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/masterData/fleet-maintenance/preventive-schedule/preventive-schedule-form'], {
      info: {
        master: 'preventive-schedule',
        initialValue: selected,
        returnUrl: this.router.url
      }
    } as any);
  }

  viewData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToView', 'Please select a row to view.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/fleet-maintenance/preventive-schedule/preventive-schedule-form'], {
      info: {
        master: 'preventive-schedule',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    } as any);
  }

  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item) ? item.map((row: any) => row.id || row).filter((id: any) => !!id) : typeof item === 'string' ? [item] : item && typeof item === 'object' && item.id ? [item.id] : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        `Are you sure you want to delete ${idArray.length} record(s)?`,
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const deleteCalls = idArray.map((id) => this.config_Service.deletePreventiveSchedule(id));
        forkJoin(deleteCalls).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

