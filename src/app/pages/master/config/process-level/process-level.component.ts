import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfigService } from '../config.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-process-level',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, ReactiveFormsModule, DialogModule, CommonModule, InputTextModule, ButtonModule],
  templateUrl: './process-level.component.html',
  styleUrl: './process-level.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ProcessLevelComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService)
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs = []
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
  showParameterDialog = false;
  selectedRowForUpdate: any = null;
  parameterValueForm!: FormGroup;

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.config_Service.getProcessLevel(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      // include: {
      //   module: { select: { nameCode: true } },
      //   subModule: {select: { nameCode: true} }
      //   }
    };
  }
  constructor(private route: ActivatedRoute, private fb: FormBuilder) {
    this.parameterValueForm = this.fb.group({
      parameterValue: ['', [Validators.required, Validators.minLength(1)]]
    });
  }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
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
    this.config_Service.getProcessLevel(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const loggedInClientId = userData.clientId;

    if (loggedInClientId !== 1000) {
      this.utilityService.showWarn(this.t('errorMessages.onlySuperAdminAction', 'Only Super Admin can perform this action.'));
      return;
    }
    this.router.navigate(['/master/config/master-configs/process-level-form'], {
      queryParams: { mode: 'add', returnUrl: this.router.url }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const loggedInClientId = userData.clientId;

    if (loggedInClientId === 1000) {
      this.router.navigate(['/master/config/master-configs/process-level-form'], {
        state: { row: selected }
      });
    } else {
      this.parameterValueUpdate(selected);
    }
  }

  viewData(row: any) {
    if (!row) {
      this.config_Service.getProcessLevel(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/master/config/master-configs/process-level-form'], {
      state: { row: selected, viewOnly: true }
    });
  }

  confirmDelete(ids: string | string[]) {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.config_Service.deleteProcessLevel(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  parameterValueUpdate(selected: any) {
    this.selectedRowForUpdate = selected;
    this.parameterValueForm.patchValue({
      parameterValue: selected?.parameterValue || ''
    });
    this.showParameterDialog = true;
  }

  onParameterValueSave(): void {
    if (this.parameterValueForm.invalid) return;

    const payload = {
      parameterValue: this.parameterValueForm.value.parameterValue
    };

    this.config_Service.updateProcessLevel(this.selectedRowForUpdate.id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(res?.message || this.t('errorMessages.parameterValueUpdatedSuccess', 'Parameter Value updated successfully'));
          this.showParameterDialog = false;
          this.selectedRowForUpdate = null;
          this.parameterValueForm.reset();
          this.getData(this.lastPayload);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.errorUpdatingParameterValue', 'Error updating parameter value'));
        }
      });
  }

  onParameterDialogClose(): void {
    this.showParameterDialog = false;
    this.selectedRowForUpdate = null;
    this.parameterValueForm.reset();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }


}  
