import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject } from 'rxjs';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { CommonModule, DatePipe } from '@angular/common';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { FinanceService } from '../finance.service';

@Component({
  selector: 'app-fixed-asset',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    DropdownModule,
    ReactiveFormsModule,
    CommonModule],
  templateUrl: './fixed-asset.component.html',
  styleUrl: './fixed-asset.component.scss'
})
export class FixedAssetComponent implements OnDestroy {
  private financeService = inject(FinanceService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private fb = inject(FormBuilder);
  private configService = inject(ConfigService);
  private utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showAssign = false;
  moduleName = '';
  componentName = '';
  columnDefs = [];

  showAssignDialog = false;
  assignForm: FormGroup;
  employeeOptions: any[] = [];
  selectedAsset: any = null;

  get today(): Date {
    return new Date();
  }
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
    return this.financeService.getFixedAssetList(finalPayload);
  };

  constructor(private route: ActivatedRoute) {
    this.assignForm = this.fb.group({
      assignedToEmployeeId: [null, Validators.required]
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
    this.showAssign = permissions.includes('write');
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  getData(payload: any) {
    this.financeService.getFixedAssetList(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  openAssignDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToAssign', 'Please select a row to assign.')
      );
      return;
    }

    const selected = Array.isArray(row) ? row[0] : row;
    this.selectedAsset = selected;

    this.loadEmployeeOptions();

    this.assignForm.patchValue({
      assignedToEmployeeId: selected.currentAssignedToEmployeeId || null
    });

    this.showAssignDialog = true;
  }

  loadEmployeeOptions(searchTerm = ''): void {
    const payload: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      ...(searchTerm && { search: { nameCode: searchTerm } })
    };

    this.configService.getEmployee(payload).subscribe((res: any) => {
      this.employeeOptions = (res?.data?.data || []).map((emp: any) => ({
        label: emp.nameCode,
        value: emp.id
      }));
    });
  }

  onEmployeeTypeahead(event: any): void {
    this.loadEmployeeOptions(event?.filter ?? '');
  }

  submitAssign(): void {
    if (this.assignForm.invalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    const formValue = this.assignForm.value;

    const payload = {
      assignmentDate: new Date().toISOString(),
      employeeId: formValue.assignedToEmployeeId
    };

    this.financeService.assignFAR(this.selectedAsset.id, payload).subscribe({
      next: (response: any) => {
        this.utilityService.showSuccess(response?.data?.message || response?.message);
        this.closeAssignDialog();
        this.getData(this.lastPayload);
      },
      error: (error: any) => {
        this.utilityService.showError(error?.error?.message || error?.message);
      }
    });
  }

  closeAssignDialog(): void {
    this.showAssignDialog = false;
    this.assignForm.reset();
    this.selectedAsset = null;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}



