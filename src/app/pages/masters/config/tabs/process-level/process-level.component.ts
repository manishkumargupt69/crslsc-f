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
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { MasterListComponent } from '@/shared/components/master-list/master-list.component';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-process-level',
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
  templateUrl: './process-level.component.html',
  styleUrl: './process-level.component.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProcessLevelComponent implements OnInit, OnDestroy {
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
    { field: 'moduleName', headerName: 'Module', minWidth: 160, flex: 1 },
    { field: 'subModuleName', headerName: 'Sub Module', minWidth: 160, flex: 1 },
    { field: 'componentName', headerName: 'Component', minWidth: 160, flex: 1 },
    { field: 'processScope', headerName: 'Scope', minWidth: 120 },
    { field: 'parameterName', headerName: 'Parameter Name', minWidth: 200, flex: 1.5 },
    { field: 'parameterValue', headerName: 'Parameter Value', minWidth: 150, flex: 1 },
    { field: 'impact', headerName: 'Impact', minWidth: 220, flex: 1.5 },
    { field: 'createdBy', headerName: 'Created By', minWidth: 160 },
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
  selectedRowForUpdate: any = null;
  parameterValueForm: FormGroup;

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.configService.getProcessLevel(finalPayload);
  };

  constructor() {
    this.parameterValueForm = this.fb.group({
      parameterValue: ['', [Validators.required, Validators.minLength(1)]],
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
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
    };
  }

  getData(payload: any): void {
    this.configService
      .getProcessLevel(this.buildPayload(payload))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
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
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.PROCESS_LEVEL_FORM], {
      queryParams: { mode: 'add', returnUrl: this.router.url },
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
      this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.PROCESS_LEVEL_FORM], {
        state: { row: selected },
      });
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
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.PROCESS_LEVEL_FORM], {
      state: { row: selected, viewOnly: true },
    });
  }

  confirmDelete(ids: string | string[]): void {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one process level to delete.',
      });
      return;
    }
    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${idArray.length} process level(s)?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configService
          .deleteProcessLevel(idArray)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Process level(s) deleted successfully',
              });
              this.getData(this.lastPayload);
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.message || 'Failed to delete process level(s)',
              });
            },
          });
      },
    });
  }

  parameterValueUpdate(selected: any): void {
    this.selectedRowForUpdate = selected;
    this.parameterValueForm.patchValue({
      parameterValue: selected?.parameterValue || '',
    });
    this.showParameterDialog = true;
    this.cdr.markForCheck();
  }

  onParameterDialogClose(): void {
    this.showParameterDialog = false;
    this.selectedRowForUpdate = null;
    this.parameterValueForm.reset();
    this.cdr.markForCheck();
  }

  onParameterValueSave(): void {
    if (this.parameterValueForm.invalid) {
      this.parameterValueForm.markAllAsTouched();
      return;
    }
    const payload = {
      parameterValue: this.parameterValueForm.value.parameterValue,
    };
    this.configService
      .updateProcessLevel(this.selectedRowForUpdate.id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res?.message || 'Parameter Value updated successfully',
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
}
