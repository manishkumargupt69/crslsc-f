import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfigService } from '../config.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';

@Component({
  selector: 'app-employee',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    InputTextModule
  ],
  templateUrl: './employee.component.html',
  styleUrl: './employee.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class EmployeeComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  private fb = inject(FormBuilder);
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

  selectedRowForStatus: any = null;
  toggleStatusTarget: any = null;
  showToggleStatus: boolean = true;
  toggleStatusDialogVisible: boolean = false;
  toggleStatusSubmitting: boolean = false;

  toggleStatusForm = this.fb.nonNullable.group({
    reason: ['', [Validators.required]],
    remark: ['']
  });

  get isCurrentActive(): boolean {
    const target = this.toggleStatusTarget || this.selectedRowForStatus;
    return target?.isActive === true || target?.isActive === 'true';
  }

  get toggleButtonLabel(): string {
    return this.t('buttons.inactive', 'Inactive');
  }

  get toggleButtonIcon(): string {
    return 'pi pi-ban';
  }

  get toggleButtonTooltip(): string {
    return this.t('tooltips.markInactive', 'Mark Inactive');
  }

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
    return this.config_Service.getEmployee(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      include: {
        designation: {
          select: { codeValue: true }
        },
        department: {
          select: { nameCode: true }
        },
        role: {
          select: { nameCode: true }
        }
      }
    };
  }
  constructor(private route: ActivatedRoute) { }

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
  }

  getData(payload: any) {
    this.config_Service.getEmployee(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['/master/config/employee/employee-form'], {
      info: {
        master: 'employee',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    // Before navigating, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/master/config/employee/employee-form'], {
      info: {
        master: 'employee',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }
  viewData(row: any) {
    if (!row) {
      this.config_Service.getEmployee(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/master/config/employee/employee-form'], {
      info: {
        master: 'employee',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  onSelectionChange(row: any) {
    this.selectedRowForStatus = Array.isArray(row) ? row[0] : row;
  }

  toggleActiveStatus(row: any): void {
    const selected = Array.isArray(row) ? row[0] : (row || this.selectedRowForStatus);
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRow', 'Please select a row.'));
      return;
    }
    if (selected.isActive !== true && selected.isActive !== 'true') return;

    this.toggleStatusTarget = selected;
    this.toggleStatusForm.reset({ reason: '', remark: '' });
    this.toggleStatusForm.markAsPristine();
    this.toggleStatusForm.markAsUntouched();
    this.toggleStatusDialogVisible = true;
  }

  onToggleStatusDialogHide() {
    if (this.toggleStatusSubmitting) return;
    this.toggleStatusDialogVisible = false;
    this.toggleStatusTarget = null;
    this.toggleStatusForm.reset({ reason: '', remark: '' });
    this.toggleStatusForm.markAsPristine();
    this.toggleStatusForm.markAsUntouched();
  }

  submitToggleStatus() {
    if (this.toggleStatusSubmitting) return;

    if (this.toggleStatusForm.invalid) {
      this.toggleStatusForm.markAllAsTouched();
      return;
    }

    const selected = this.toggleStatusTarget;
    if (!selected?.id) return;
    if (selected.isActive !== true && selected.isActive !== 'true') return;
    const { reason, remark } = this.toggleStatusForm.getRawValue();

    this.toggleStatusSubmitting = true;
    this.config_Service.activeInactiveEmployee(selected.id, {
      isActive: false,
      reason,
      remark
    }).subscribe({
      next: (res: any) => {
        this.toggleStatusSubmitting = false;
        this.utilityService.showSuccess(res?.message);
        this.getData(this.lastPayload);
        this.selectedRowForStatus = null;
        this.onToggleStatusDialogHide();
      },
      error: (err: any) => {
        this.toggleStatusSubmitting = false;
        this.utilityService.showError(err?.error?.message);
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}


