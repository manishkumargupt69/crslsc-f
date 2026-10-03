import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { Subject, takeUntil } from 'rxjs';
import { ColDef } from 'ag-grid-community';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { RoleManagementService } from '@/core/services/role-management.service';
import { MasterListComponent } from '@/shared/components/master-list/master-list.component';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-system-level',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MasterListComponent,
    DialogModule,
    InputTextModule,
    ButtonModule,
  ],
  templateUrl: './system-level.component.html',
  styleUrl: './system-level.component.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SystemLevelComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly configService = inject(ConfigService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = true;
  showEdit = true;
  showDelete = true;
  showView = true;
  moduleName = '';
  componentName = '';

  readonly columnDefs: ColDef[] = [
    { field: 'level', headerName: 'Level', minWidth: 120, flex: 0.8 },
    { field: 'parameterName', headerName: 'Parameter Name', minWidth: 220, flex: 1.5 },
    { field: 'parameterValue', headerName: 'Parameter Value', minWidth: 180, flex: 1 },
    { field: 'impact', headerName: 'Impact', minWidth: 240, flex: 1.5 },
    { field: 'remark', headerName: 'Remark', minWidth: 200, flex: 1 },
    { field: 'createdBy', headerName: 'Created By', minWidth: 160 },
    { field: 'createdAt', headerName: 'Created At', minWidth: 160 },
  ];

  defaultColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true,
    },
  };

  showParameterDialog = false;
  showAddDialog = false;
  selectedRowForUpdate: any = null;
  parameterValueForm: FormGroup;
  addForm: FormGroup;
  isJsonMode = false;
  jsonEntries: Array<{ key: string; value: string }> = [];

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.configService.getSystemLevel(finalPayload);
  };

  constructor() {
    this.parameterValueForm = this.fb.group({
      parameterValue: ['', [Validators.required, Validators.minLength(1)]],
    });

    this.addForm = this.fb.group({
      level: ['AUTH', Validators.required],
      parameterName: ['', Validators.required],
      parameterValue: ['', Validators.required],
      impact: ['', Validators.required],
      remark: [''],
    });
  }

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'Master';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });

    this.setToolbarPermissions();
    this.getData(this.lastPayload);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  setToolbarPermissions(): void {
    const perms = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = perms.read;
    this.showAdd = perms.write;
    this.showEdit = perms.write;
    this.showDelete = perms.delete;
  }

  buildPayload(extra: Record<string, any> = {}): Record<string, any> {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...extra,
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
    };
  }

  getData(payload: any): void {
    this.configService.getSystemLevel(this.buildPayload(payload)).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
        this.cdr.markForCheck();
      },
      error: () => {
        this.rowData = [];
        this.totalItems = 0;
        this.cdr.markForCheck();
      },
    });
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onPageChange(event: any): void {
    this.lastPayload.page = event.page;
    this.lastPayload.limit = event.pageSize;
    this.getData(this.lastPayload);
  }

  onSearch(term: string): void {
    this.lastPayload.search = term;
    this.lastPayload.page = 1;
    this.getData(this.lastPayload);
  }

  onRefresh(): void {
    this.getData(this.lastPayload);
  }

  addData(): void {
    this.addForm.reset({ level: 'AUTH' });
    this.showAddDialog = true;
    this.cdr.markForCheck();
  }

  saveAddSystemLevel(): void {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }

    this.configService
      .addSystemLevel(this.addForm.value)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res?.message || 'System parameter added successfully',
          });
          this.showAddDialog = false;
          this.getData(this.lastPayload);
          this.cdr.markForCheck();
        },
        error: (err: any) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to add system parameter',
          });
          this.cdr.markForCheck();
        },
      });
  }

  editData(row: any): void {
    if (!row) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a row to edit.',
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const loggedInClientId = this.commonFunctionService.getCurrentUserClientId();

    if (loggedInClientId === 1000) {
      this.parameterValueUpdate(selected);
    } else {
      this.parameterValueUpdate(selected);
    }
  }

  viewData(row: any): void {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.parameterValueUpdate(selected);
  }

  confirmDelete(ids: string | string[]): void {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one system level to delete.',
      });
      return;
    }
    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${idArray.length} system level(s)?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configService.deleteSystemLevel(idArray).pipe(takeUntil(this.destroy$)).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          },
        });
      },
    });
  }

  parameterValueUpdate(selected: any): void {
    this.selectedRowForUpdate = selected;
    const raw = (selected?.parameterValue || '').trim();
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        this.isJsonMode = true;
        this.jsonEntries = Object.entries(parsed).map(([key, value]) => ({
          key,
          value: value != null ? String(value) : '',
        }));
      } else {
        this.setPlainTextValue(raw);
      }
    } catch {
      this.setPlainTextValue(raw);
    }
    this.showParameterDialog = true;
    this.cdr.markForCheck();
  }

  private setPlainTextValue(value: string): void {
    this.isJsonMode = false;
    this.jsonEntries = [];
    this.parameterValueForm.patchValue({
      parameterValue: value,
    });
  }

  onParameterDialogClose(): void {
    this.showParameterDialog = false;
    this.selectedRowForUpdate = null;
    this.parameterValueForm.reset();
    this.cdr.markForCheck();
  }

  onParameterValueSave(): void {
    if (!this.selectedRowForUpdate?.id) return;
    let finalValue = '';
    if (this.isJsonMode) {
      finalValue = JSON.stringify(
        Object.fromEntries(
          this.jsonEntries.map((entry) => [entry.key, this.coerceType(entry.value)]),
        ),
      );
    } else {
      if (this.parameterValueForm.invalid) {
        this.parameterValueForm.markAllAsTouched();
        return;
      }
      finalValue = this.parameterValueForm.value.parameterValue;
    }

    this.configService
      .updateSystemLevel(this.selectedRowForUpdate.id, { parameterValue: finalValue })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res?.message || 'Parameter value updated successfully',
          });
          this.onParameterDialogClose();
          this.getData(this.lastPayload);
        },
        error: (err: any) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to update parameter value',
          });
        },
      });
  }

  private coerceType(value: string): any {
    if (value === 'true') return true;
    if (value === 'false') return false;
    const numberValue = Number(value);
    if (value.trim() !== '' && !isNaN(numberValue)) {
      return numberValue;
    }
    return value;
  }
}
