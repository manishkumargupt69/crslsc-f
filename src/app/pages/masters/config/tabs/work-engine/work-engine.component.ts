import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ColDef } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { Subject, takeUntil } from 'rxjs';
import { DOCUMENT_TYPE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { RoleManagementService } from '@/core/services/role-management.service';
import { FormFieldComponent } from '@/shared/components/form-field/form-field.component';
import { FormShellComponent } from '@/shared/components/form-shell/form-shell.component';
import { MasterListComponent } from '@/shared/components/master-list/master-list.component';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-work-engine',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MasterListComponent,
    FormShellComponent,
    FormFieldComponent,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    CheckboxModule,
    SelectModule,
    ConfirmDialogModule,
  ],
  templateUrl: './work-engine.component.html',
  styleUrl: './work-engine.component.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkEngineComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly configService = inject(ConfigService);
  private readonly apiClient = inject(ApiClientService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly translationService = inject(TranslationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  readonly t = this.translationService.translate.bind(this.translationService);

  readonly mode = signal<'list' | 'add' | 'edit' | 'view'>('list');
  readonly formMode = computed<'add' | 'edit' | 'view'>(() => {
    const m = this.mode();
    return m === 'list' ? 'add' : m;
  });

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = true;
  showEdit = true;
  showDelete = true;
  showView = true;
  moduleName = '';
  componentName = '';
  isSubmitting = false;
  selectedId: string | null = null;
  documentOptions: Array<{ label: string; value: string }> = [];

  readonly columnDefs: ColDef[] = [
    {
      field: 'documentType',
      headerName: 'Document Type',
      minWidth: 200,
      flex: 1,
      valueGetter: (params: any) =>
        params.data?.documentType?.codeValue || params.data?.documentTypeId || '',
    },
    { field: 'fromDate', headerName: 'From Date', minWidth: 160, flex: 1 },
    { field: 'toDate', headerName: 'To Date', minWidth: 160, flex: 1 },
    { field: 'autoApprovedAmt', headerName: 'Auto Approved Amt', minWidth: 160, flex: 1 },
    {
      field: 'valueBase',
      headerName: 'Value Base',
      minWidth: 120,
      valueGetter: (params: any) => (params.data?.valueBase ? 'Yes' : 'No'),
    },
    { field: 'createdBy', headerName: 'Created By', minWidth: 180 },
    { field: 'createdAt', headerName: 'Created At', minWidth: 170 },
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

  form!: FormGroup;

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.configService.getWorkEngine(finalPayload);
  };

  ngOnInit(): void {
    this.initForm();
    this.loadDocumentOptions();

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

      if (params['tab'] === 'work-engine' && params['mode']) {
        if (params['mode'] === 'add') {
          this.addData();
        }
      }
    });

    this.setToolbarPermissions();
    this.getData(this.lastPayload);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initForm(): void {
    this.form = this.fb.group({
      documentTypeId: ['', Validators.required],
      fromDate: ['', Validators.required],
      toDate: ['', Validators.required],
      autoApprovedAmt: [null],
      valueBase: [false],
    });
  }

  loadDocumentOptions(): void {
    this.apiClient
      .post<any>(DOCUMENT_TYPE_ENDPOINTS.GET_ALL, {
        page: 1,
        limit: 100,
        sortBy: 'codeValue',
        sortOrder: 'asc',
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.documentOptions = (res?.data?.data || []).map((item: any) => ({
            label: item.codeValue,
            value: item.id,
          }));
          this.cdr.markForCheck();
        },
      });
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
      include: {
        WorkEngineLevel: {
          include: {
            workEngine: true,
            level: { select: { codeValue: true } },
            department: { select: { nameCode: true } },
            role: {
              include: {
                role: { select: { nameCode: true } },
              },
            },
          },
        },
        documentType: { select: { codeValue: true } },
        WorkEngineHistory: true,
      },
    };
  }

  getData(payload: any): void {
    this.configService
      .getWorkEngine(this.buildPayload(payload))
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
    this.selectedId = null;
    this.form.reset({ valueBase: false });
    this.form.enable();
    this.mode.set('add');
    this.cdr.markForCheck();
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
    this.selectedId = selected.id;
    this.form.patchValue({
      documentTypeId: selected.documentTypeId,
      fromDate: selected.fromDate ? selected.fromDate.split(' ')[0] : '',
      toDate: selected.toDate ? selected.toDate.split(' ')[0] : '',
      autoApprovedAmt: selected.autoApprovedAmt,
      valueBase: !!selected.valueBase,
    });
    this.form.enable();
    this.mode.set('edit');
    this.cdr.markForCheck();
  }

  viewData(row: any): void {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.selectedId = selected.id;
    this.form.patchValue({
      documentTypeId: selected.documentTypeId,
      fromDate: selected.fromDate ? selected.fromDate.split(' ')[0] : '',
      toDate: selected.toDate ? selected.toDate.split(' ')[0] : '',
      autoApprovedAmt: selected.autoApprovedAmt,
      valueBase: !!selected.valueBase,
    });
    this.form.disable();
    this.mode.set('view');
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const payload = this.form.getRawValue();

    const request$ =
      this.mode() === 'edit' && this.selectedId
        ? this.configService.updateWorkEngine(this.selectedId, payload)
        : this.configService.addWorkEngine(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Work engine saved successfully',
        });
        this.mode.set('list');
        this.getData(this.lastPayload);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to save work engine',
        });
        this.cdr.markForCheck();
      },
    });
  }

  onCancel(): void {
    this.mode.set('list');
    this.cdr.markForCheck();
  }

  onReset(): void {
    this.form.reset({ valueBase: false });
  }

  confirmDelete(ids: string | string[]): void {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one work engine to delete.',
      });
      return;
    }
    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${idArray.length} work engine record(s)?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configService
          .deleteWorkEngine(idArray)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Work engine record(s) deleted successfully',
              });
              this.getData(this.lastPayload);
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.message || 'Failed to delete work engine record(s)',
              });
            },
          });
      },
    });
  }
}
