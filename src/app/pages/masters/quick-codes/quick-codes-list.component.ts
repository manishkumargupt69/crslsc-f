import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { QuickCodeItem, QuickCodeQueryFilter } from './quick-codes.models';
import { QuickCodeService } from './quick-codes.service';

/**
 * Quick Codes Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with tableKey="QUICK-CODE".
 * - AGENTS.md Rule 7: Feature component owns data loading, permissions, and navigation only.
 * - AGENTS.md Rule 7: Unified Form Routing (Add, Edit, View route to shared form with FormNavigationState).
 * - AGENTS.md Rule 9: PrimeNG ConfirmationService & MessageService.
 */
@Component({
  selector: 'app-quick-codes-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TagModule, TranslatePipe],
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

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly rowData = signal<QuickCodeItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(10);
  readonly currentSearch = signal<string>('');

  // ── AG Grid Column Definitions ──────────────────────────────────────────────
  readonly columnDefs: ColDef[] = [
    {
      field: 'codeType',
      headerName: 'Type',
      width: 180,
      sortable: true,
      filter: true,
    },
    {
      field: 'codeValue',
      headerName: 'Code',
      width: 180,
      sortable: true,
      filter: true,
    },
    {
      field: 'description',
      headerName: 'Description',
      minWidth: 220,
      flex: 1,
      sortable: true,
      filter: true,
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 130,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<QuickCodeItem>) => {
        const isActive = params.value === true;
        const label = isActive ? 'Active' : 'Inactive';
        const cssClass = isActive ? 'status-active' : 'status-inactive';
        return `<span class="status-badge ${cssClass}">${label}</span>`;
      },
    },
    {
      field: 'sortOrder',
      headerName: 'Order',
      width: 100,
      sortable: true,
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
