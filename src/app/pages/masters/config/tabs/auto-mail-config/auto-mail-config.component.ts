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
import { TranslationService } from '@/core/i18n/translation.service';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { RoleManagementService } from '@/core/services/role-management.service';
import { FormFieldComponent } from '@/shared/components/form-field/form-field.component';
import { FormShellComponent } from '@/shared/components/form-shell/form-shell.component';
import { MasterListComponent } from '@/shared/components/master-list/master-list.component';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-auto-mail-config',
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
    SelectModule,
    CheckboxModule,
    ConfirmDialogModule,
  ],
  templateUrl: './auto-mail-config.component.html',
  styleUrl: './auto-mail-config.component.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AutoMailConfigComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly configService = inject(ConfigService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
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

  readonly mailTypeOptions = [
    { label: 'REPORT', value: 'REPORT' },
    { label: 'ALERT', value: 'ALERT' },
    { label: 'NOTIFICATION', value: 'NOTIFICATION' },
  ];

  readonly frequencyOptions = [
    { label: 'DAILY', value: 'DAILY' },
    { label: 'WEEKLY', value: 'WEEKLY' },
    { label: 'MONTHLY', value: 'MONTHLY' },
  ];

  readonly columnDefs: ColDef[] = [
    { field: 'mailType', headerName: 'Mail Type', minWidth: 140, flex: 1 },
    { field: 'frequency', headerName: 'Frequency', minWidth: 130, flex: 1 },
    { field: 'sendTime', headerName: 'Send Time', minWidth: 130, flex: 1 },
    {
      field: 'isActive',
      headerName: 'Active',
      minWidth: 110,
      valueGetter: (params: any) => (params.data?.isActive ? 'Yes' : 'No'),
    },
    { field: 'lastStatus', headerName: 'Last Status', minWidth: 130, flex: 1 },
    { field: 'lastRunAt', headerName: 'Last Run At', minWidth: 160 },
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

  form!: FormGroup;

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.configService.getAutoMailConfig(finalPayload);
  };

  ngOnInit(): void {
    this.initForm();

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

      if (params['tab'] === 'auto-mail-config' && params['mode']) {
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
      mailType: ['REPORT', Validators.required],
      frequency: ['DAILY', Validators.required],
      sendTime: ['17:00', Validators.required],
      dayOfWeek: [null],
      dayOfMonth: [null],
      isActive: [true],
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
    };
  }

  getData(payload: any): void {
    this.configService
      .getAutoMailConfig(this.buildPayload(payload))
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
    this.form.reset({ mailType: 'REPORT', frequency: 'DAILY', sendTime: '17:00', isActive: true });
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
      mailType: selected.mailType || 'REPORT',
      frequency: selected.frequency || 'DAILY',
      sendTime: selected.sendTime || '17:00',
      dayOfWeek: selected.dayOfWeek,
      dayOfMonth: selected.dayOfMonth,
      isActive: selected.isActive !== false,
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
      mailType: selected.mailType || 'REPORT',
      frequency: selected.frequency || 'DAILY',
      sendTime: selected.sendTime || '17:00',
      dayOfWeek: selected.dayOfWeek,
      dayOfMonth: selected.dayOfMonth,
      isActive: selected.isActive !== false,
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
        ? this.configService.updateAutoMailConfig(this.selectedId, payload)
        : this.configService.addAutoMailConfig(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Auto mail configuration saved successfully',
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
          detail: err?.error?.message || 'Failed to save auto mail configuration',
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
    this.form.reset({ mailType: 'REPORT', frequency: 'DAILY', sendTime: '17:00', isActive: true });
  }

  confirmDelete(ids: string | string[]): void {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one record to delete.',
      });
      return;
    }
    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${idArray.length} auto mail configuration(s)?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configService
          .deleteAutoMailConfig(idArray)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Auto mail configuration(s) deleted successfully',
              });
              this.getData(this.lastPayload);
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.message || 'Failed to delete auto mail configuration(s)',
              });
            },
          });
      },
    });
  }
}
