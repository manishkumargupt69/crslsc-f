import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { TagModule } from 'primeng/tag';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  MasterListToolbarAction,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { QuickCodeItem, QuickCodeQueryFilter } from './quick-codes.models';
import { QuickCodeService } from './quick-codes.service';

/**
 * Quick Codes Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with tableKey="QUICK-CODE".
 * - TMS Aligned: Toolbar includes + Add CodeType and Alias actions with Update Alias dialog.
 * - AGENTS.md Rule 9: PrimeNG ConfirmationService & MessageService.
 */
@Component({
  selector: 'app-quick-codes-list',
  standalone: true,
  imports: [
    MasterListComponent,
    ButtonModule,
    TagModule,
    DialogModule,
    InputTextModule,
    MultiSelectModule,
    ReactiveFormsModule,
    TranslatePipe,
  ],
  templateUrl: './quick-codes-list.component.html',
  styleUrl: './quick-codes-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickCodesListComponent implements OnInit {
  private readonly quickCodeService = inject(QuickCodeService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly sessionStore = inject(SessionStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly rowData = signal<QuickCodeItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRow = signal<QuickCodeItem | null>(null);

  // ── Alias Dialog State ──────────────────────────────────────────────────────
  readonly showAliasDialog = signal<boolean>(false);
  readonly selectedQuickCode = signal<QuickCodeItem | null>(null);
  readonly roleOptions = signal<{ label: string; value: string }[]>([
    { label: 'Super Admin', value: 'role-super-admin' },
    { label: 'Admin', value: 'role-admin' },
    { label: 'Operations Specialist', value: 'role-operations' },
    { label: 'Finance Manager', value: 'role-finance' },
    { label: 'Dispatcher', value: 'role-dispatcher' },
  ]);

  readonly aliasForm = this.fb.group({
    roleIds: [[] as string[], Validators.required],
    aliasName: ['', Validators.required],
  });

  // ── Custom Toolbar Actions (TMS Aligned: + Add CodeType, Alias) ────────────
  readonly customActions: MasterListToolbarAction[] = [
    {
      id: 'addCodeType',
      label: 'buttons.addCodeType',
      icon: 'pi pi-plus',
      tooltip: 'tooltips.addCodeType',
    },
    {
      id: 'alias',
      label: 'buttons.btnAlias',
      icon: 'pi pi-user',
      tooltip: 'tooltips.aliasName',
    },
  ];

  readonly columnDefs: ColDef[] = [
    {
      field: 'codeTypeModule',
      headerName: 'Module',
      width: 150,
      sortable: true,
      filter: true,
      valueGetter: (params) => params.data?.codeTypeModule || params.data?.moduleName || '',
    },
    {
      field: 'codeType',
      headerName: 'Code Type',
      width: 180,
      sortable: true,
      filter: true,
      valueGetter: (params) => params.data?.codeType || '',
    },
    {
      field: 'codeValue',
      headerName: 'Code Value',
      width: 180,
      sortable: true,
      filter: true,
      valueGetter: (params) => params.data?.codeValue || '',
    },
    {
      field: 'description',
      headerName: 'Description',
      minWidth: 220,
      flex: 1,
      sortable: true,
      filter: true,
      valueGetter: (params) => params.data?.description || '',
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 120,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<QuickCodeItem>) => {
        const isActive = params.value === true;
        const label = isActive ? 'Active' : 'Inactive';
        const cssClass = isActive ? 'status-active' : 'status-inactive';
        return `<span class="status-badge ${cssClass}">${label}</span>`;
      },
    },
    {
      field: 'roleName',
      headerName: 'Role',
      width: 150,
      sortable: true,
      valueGetter: (params) => params.data?.roleName || params.data?.createdByRole || params.data?.role || '',
    },
  ];

  // ── Row Actions Configuration ───────────────────────────────────────────────
  readonly rowActions: RowActionConfig[] = [
    {
      action: 'view',
      icon: 'pi pi-eye',
      tooltip: 'common.view',
      severity: 'secondary',
    },
    {
      action: 'edit',
      icon: 'pi pi-pencil',
      tooltip: 'common.edit',
      severity: 'info',
      permission: 'QUICK_CODE_EDIT',
    },
    {
      action: 'delete',
      icon: 'pi pi-trash',
      tooltip: 'common.delete',
      severity: 'danger',
      permission: 'QUICK_CODE_DELETE',
    },
  ];

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);

    const filter: QuickCodeQueryFilter = {
      search: this.currentSearch() || undefined,
      page: this.currentPage(),
      pageSize: this.pageSize(),
    };

    this.quickCodeService
      .getQuickCodes(filter)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.rowData.set(res.items);
          this.totalRecords.set(res.totalRecords);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.t('dialogs.errorTitle', 'Error'),
            detail: this.translationService.t(
              'common.somethingWentWrong',
              'Failed to load records',
            ),
          });
        },
      });
  }

  onSearch(term: string): void {
    this.currentSearch.set(term);
    this.currentPage.set(1);
    this.loadData();
  }

  onPageChange(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page + 1);
    this.pageSize.set(event.rows);
    this.loadData();
  }

  onRefresh(): void {
    this.loadData();
  }

  onAdd(): void {
    void this.router.navigate(['/masters/quick-codes/form'], {
      state: {
        mode: 'add',
        returnUrl: '/masters/quick-codes',
        initialValue: null,
      },
    });
  }

  onRowActionClick(event: RowActionClickEvent): void {
    const item = event.data as QuickCodeItem;
    if (!item) return;

    switch (event.action) {
      case 'view':
        void this.router.navigate(['/masters/quick-codes/form'], {
          state: {
            mode: 'view',
            returnUrl: '/masters/quick-codes',
            initialValue: item,
            viewOnly: true,
            id: item.id,
          },
        });
        break;

      case 'edit':
        void this.router.navigate(['/masters/quick-codes/form'], {
          state: {
            mode: 'edit',
            returnUrl: '/masters/quick-codes',
            initialValue: item,
            id: item.id,
          },
        });
        break;

      case 'delete':
        this.confirmDelete(item);
        break;
    }
  }

  onCustomActionClick(event: { action: MasterListToolbarAction; row: any }): void {
    if (event.action.id === 'addCodeType') {
      void this.router.navigate(['/masters/quick-codes/form'], {
        state: {
          mode: 'add',
          master: 'codeType',
          schemaKey: 'code-type',
          returnUrl: '/masters/quick-codes',
          initialValue: null,
        },
      });
      return;
    }

    if (event.action.id === 'alias') {
      const targetRow = (event.row || this.selectedRow()) as QuickCodeItem | null;
      if (!targetRow) {
        this.messageService.add({
          severity: 'warn',
          summary: this.translationService.t('dialogs.warningTitle', 'Warning'),
          detail: this.translationService.t(
            'errorMessages.selectRowToUpdateAlias',
            'Please select a row to update alias.',
          ),
        });
        return;
      }

      this.selectedQuickCode.set(targetRow);
      this.aliasForm.patchValue({
        aliasName: targetRow.description || targetRow.codeValue || '',
        roleIds: [],
      });
      this.showAliasDialog.set(true);
    }
  }

  submitAliasUpdate(): void {
    if (this.aliasForm.invalid || !this.selectedQuickCode()) {
      return;
    }

    const { roleIds, aliasName } = this.aliasForm.value;
    const generalCodeId = this.selectedQuickCode()!.id;

    this.quickCodeService
      .upsertAlias({
        generalCodeId,
        roleIds: (roleIds || []) as string[],
        aliasName: aliasName || '',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.t('dialogs.successTitle', 'Success'),
            detail: this.translationService.t(
              'common.updatedSuccessfully',
              'Alias updated successfully',
            ),
          });
          this.closeAliasDialog();
          this.loadData();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.t('dialogs.errorTitle', 'Error'),
            detail: this.translationService.t(
              'common.somethingWentWrong',
              'Failed to update alias',
            ),
          });
        },
      });
  }

  closeAliasDialog(): void {
    this.showAliasDialog.set(false);
    this.aliasForm.reset();
    this.selectedQuickCode.set(null);
  }

  onSelectionChange(rows: any[]): void {
    this.selectedRow.set(rows && rows.length > 0 ? (rows[0] as QuickCodeItem) : null);
  }

  onRowClick(row: any): void {
    this.selectedRow.set(row as QuickCodeItem);
  }

  private confirmDelete(item: QuickCodeItem): void {
    this.confirmationService.confirm({
      header: this.translationService.t(
        'dialogs.confirmDeleteTitle',
        'Confirm Delete',
      ),
      message: this.translationService.t(
        'dialogs.confirmDeleteMessage',
        'Are you sure you want to delete this record? This action cannot be undone.',
      ),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: {
        severity: 'danger',
        label: this.translationService.t('common.delete', 'Delete'),
      },
      rejectButtonProps: {
        severity: 'secondary',
        label: this.translationService.t('common.cancel', 'Cancel'),
      },
      accept: () => {
        this.quickCodeService
          .deleteQuickCode(item.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.t(
                  'dialogs.successTitle',
                  'Success',
                ),
                detail: this.translationService.t(
                  'common.deletedSuccessfully',
                  'Deleted successfully',
                ),
              });
              this.loadData();
            },
            error: () => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.t('dialogs.errorTitle', 'Error'),
                detail: this.translationService.t(
                  'common.somethingWentWrong',
                  'Failed to delete record',
                ),
              });
            },
          });
      },
    });
  }
}
