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
import { TranslatePipe, TranslationService } from '@/core/i18n';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { BranchItem, BranchQueryFilter } from './branches.models';
import { BranchService } from './branches.service';

/**
 * Branch Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with tableKey="BRANCH-MASTER".
 * - AGENTS.md Rule 7: Unified Form Routing.
 */
@Component({
  selector: 'app-branches-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TranslatePipe],
  templateUrl: './branches-list.component.html',
  styleUrl: './branches-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BranchesListComponent implements OnInit {
  private readonly branchService = inject(BranchService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rowData = signal<BranchItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(10);
  readonly currentSearch = signal<string>('');

  readonly columnDefs: ColDef[] = [
    {
      field: 'branchCode',
      headerName: 'Branch Code',
      width: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'branchName',
      headerName: 'Branch Name',
      minWidth: 200,
      flex: 1,
      sortable: true,
      filter: true,
    },
    {
      field: 'branchType',
      headerName: 'Type',
      width: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'city',
      headerName: 'City',
      width: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'phone',
      headerName: 'Phone',
      width: 160,
      sortable: true,
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 130,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<BranchItem>) => {
        const isActive = params.value === true;
        const label = isActive ? 'Active' : 'Inactive';
        const cssClass = isActive ? 'status-active' : 'status-inactive';
        return `<span class="status-badge ${cssClass}">${label}</span>`;
      },
    },
  ];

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
    },
    {
      action: 'delete',
      icon: 'pi pi-trash',
      tooltip: 'common.delete',
      severity: 'danger',
    },
  ];

  ngOnInit(): void {
    this.loadBranches();
  }

  loadBranches(): void {
    this.loading.set(true);

    const filter: BranchQueryFilter = {
      page: this.currentPage(),
      pageSize: this.pageSize(),
      search: this.currentSearch() || undefined,
    };

    this.branchService
      .getBranches(filter)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.rowData.set(response.items);
          this.totalRecords.set(response.totalRecords);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.t('dialogs.errorTitle'),
            detail: this.translationService.t('common.somethingWentWrong'),
          });
        },
      });
  }

  onSearchChange(searchTerm: string): void {
    this.currentSearch.set(searchTerm);
    this.currentPage.set(1);
    this.loadBranches();
  }

  onPaginationChange(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page + 1);
    this.pageSize.set(event.rows);
    this.loadBranches();
  }

  onRefresh(): void {
    this.loadBranches();
  }

  onAdd(): void {
    void this.router.navigate(['/masters/branches/form'], {
      state: {
        mode: 'add',
        returnUrl: '/masters/branches',
      },
    });
  }

  onRowAction(event: RowActionClickEvent): void {
    const branch = event.data as BranchItem;
    if (!branch) return;

    switch (event.action) {
      case 'view':
        void this.router.navigate(['/masters/branches/form'], {
          state: {
            mode: 'view',
            id: branch.id,
            initialValue: branch,
            returnUrl: '/masters/branches',
            viewOnly: true,
          },
        });
        break;

      case 'edit':
        void this.router.navigate(['/masters/branches/form'], {
          state: {
            mode: 'edit',
            id: branch.id,
            initialValue: branch,
            returnUrl: '/masters/branches',
          },
        });
        break;

      case 'delete':
        this.confirmDelete(branch);
        break;
    }
  }

  private confirmDelete(branch: BranchItem): void {
    this.confirmationService.confirm({
      message: this.translationService.t('dialogs.confirmDeleteMessage'),
      header: this.translationService.t('dialogs.confirmDeleteTitle'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.loading.set(true);
        this.branchService
          .deleteBranch(branch.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.loading.set(false);
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.t('dialogs.successTitle'),
                detail: this.translationService.t('common.deletedSuccessfully'),
              });
              this.loadBranches();
            },
            error: () => {
              this.loading.set(false);
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.t('dialogs.errorTitle'),
                detail: this.translationService.t('common.somethingWentWrong'),
              });
            },
          });
      },
    });
  }
}
