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
import { ConfirmDialogModule } from 'primeng/confirmdialog';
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
  selector: 'app-formula-master-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MasterListComponent,
    FormShellComponent,
    FormFieldComponent,
    ButtonModule,
    InputTextModule,
    SelectModule,
    ConfirmDialogModule,
  ],
  templateUrl: './formula-master-list.component.html',
  styleUrl: './formula-master-list.component.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormulaMasterListComponent implements OnInit, OnDestroy {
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
  lastPayload: any = {
    page: 1,
    limit: 25,
    search: '',
    sortBy: '',
    sortOrder: '',
    include: { documentType: { select: { codeValue: true } } },
  };

  showAdd = true;
  showEdit = true;
  showDelete = true;
  showView = true;
  moduleName = '';
  componentName = '';
  isSubmitting = false;
  selectedId: string | null = null;
  documentOptions: Array<{ label: string; value: string }> = [];
  readonly typeOptions = [
    { label: 'BUY', value: 'BUY' },
    { label: 'SELL', value: 'SELL' },
  ];
  readonly rateBasisOptions = [
    { label: 'WEIGHT', value: 'WEIGHT' },
    { label: 'VOLUME', value: 'VOLUME' },
    { label: 'DISTANCE', value: 'DISTANCE' },
    { label: 'FIXED', value: 'FIXED' },
    { label: 'QUANTITY', value: 'QUANTITY' },
  ];

  readonly columnDefs: ColDef[] = [
    {
      field: 'documentType',
      headerName: 'Document Type',
      minWidth: 180,
      flex: 1,
      valueGetter: (params: any) =>
        params.data?.documentType?.codeValue || params.data?.documentTypeId || '',
    },
    {
      field: 'type',
      headerName: 'Type',
      minWidth: 100,
      flex: 0.6,
      valueGetter: (params: any) => params.data?.type || '',
    },
    {
      field: 'rateBasis',
      headerName: 'Rate Basis',
      minWidth: 120,
      flex: 0.8,
      valueGetter: (params: any) => params.data?.rateBasis || '',
    },
    {
      field: 'formulaText',
      headerName: 'Formula Expression',
      minWidth: 220,
      flex: 1.5,
      valueGetter: (params: any) => params.data?.formulaText || params.data?.formula || '',
    },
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

  form!: FormGroup;

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.configService.getFormulaMaster(finalPayload);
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

      if (params['tab'] === 'formula-master-list' && params['mode']) {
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
      type: ['BUY', Validators.required],
      rateBasis: ['WEIGHT', Validators.required],
      name: [''],
      formula: ['', Validators.required],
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
            label: item.codeValue || item.documentType?.codeValue || item.name || 'Document',
            value: item.documentTypeId || item.id,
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
      include: { documentType: { select: { codeValue: true } } },
    };
  }

  getData(payload: any): void {
    this.configService
      .getFormulaMaster(this.buildPayload(payload))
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
    this.form.reset({
      type: 'BUY',
      rateBasis: 'WEIGHT',
    });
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
      type: selected.type || 'BUY',
      rateBasis: selected.rateBasis || 'WEIGHT',
      name: selected.name || '',
      formula: selected.formulaText || selected.formula || '',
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
      type: selected.type || 'BUY',
      rateBasis: selected.rateBasis || 'WEIGHT',
      name: selected.name || '',
      formula: selected.formulaText || selected.formula || '',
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
    const raw = this.form.getRawValue();

    const rawTokens = (raw.formula || '').match(/([a-zA-Z0-9_.]+|[+\-*\/()])/g) || [];
    const tokens = rawTokens.map((tok: string) => {
      if (['+', '-', '*', '/', '(', ')'].includes(tok)) {
        return { type: 'OPERATOR', value: tok };
      } else {
        return { type: 'VARIABLE', value: tok };
      }
    });

    const payload = {
      documentTypeId: raw.documentTypeId,
      type: raw.type,
      rateBasis: raw.rateBasis,
      formulaText: raw.formula,
      tokens: tokens.length > 0 ? tokens : [{ type: 'VARIABLE', value: raw.formula }],
    };

    const request$ =
      this.mode() === 'edit' && this.selectedId
        ? this.configService.updateFormulaMaster(this.selectedId, payload)
        : this.configService.addFormulaMaster(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Formula saved successfully',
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
          detail: err?.error?.message || 'Failed to save formula',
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
    this.form.reset();
  }

  confirmDelete(ids: string | string[]): void {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one formula to delete.',
      });
      return;
    }
    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${idArray.length} formula(s)?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configService
          .deleteFormulaMaster(idArray)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Formula(s) deleted successfully',
              });
              this.getData(this.lastPayload);
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.message || 'Failed to delete formula(s)',
              });
            },
          });
      },
    });
  }
}
