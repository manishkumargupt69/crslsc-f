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
import { ColDef } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { BranchItem, BranchQueryFilter } from '@pages/masters/branches/branches.models';
import { BranchService } from '@pages/masters/branches/branches.service';

/**
 * Branch Master List Screen.
 * AGENTS.md Rule 7:
 * - Uses <app-master-list> with tableKey="LOCATION" and strong columnDefs fallback.
 * - Unified Form Routing to a single static form page with :id parameter.
 * - Server-side pagination and real-time search.
 */
@Component({
  selector: 'app-branches-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule],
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
  readonly selectedRow = signal<BranchItem | null>(null);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');

  readonly columnDefs = signal<ColDef[]>([
    { field: 'branchCode', headerName: 'Branch Code', minWidth: 140, flex: 1 },
    { field: 'branchName', headerName: 'Branch Name', minWidth: 180, flex: 1 },
    {
      field: 'branchStatus',
      headerName: 'Status',
      minWidth: 130,
      valueGetter: (p: any) => p.data?.branchStatus?.codeValue || p.data?.branchStatusId || '',
    },
    {
      field: 'state',
      headerName: 'State',
      minWidth: 140,
      valueGetter: (p: any) => p.data?.state?.nameCode || p.data?.state?.name || '',
    },
    {
      field: 'city',
      headerName: 'City',
      minWidth: 140,
      valueGetter: (p: any) => p.data?.city?.name || '',
    },
    { field: 'contactPerson', headerName: 'Contact Person', minWidth: 150 },
    { field: 'contactPhone', headerName: 'Phone', minWidth: 130 },
    { field: 'contactEmail', headerName: 'Email', minWidth: 180 },
  ]);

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

  onRowClick(row: any): void {
    const item = Array.isArray(row) ? row[0] : row;
    this.selectedRow.set(item || null);
  }

  onSelectionChange(rows: any[]): void {
    if (Array.isArray(rows) && rows.length > 0) {
      this.selectedRow.set(rows[0]);
    } else {
      this.selectedRow.set(null);
    }
  }

  onAdd(): void {
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.FORM], {
      state: {
        mode: 'add',
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
      },
      info: {
        master: 'branch',
        mode: 'add',
        initialValue: {},
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
      },
    } as any);
  }

  onEdit(row?: any): void {
    const target = Array.isArray(row) ? row[0] : (row || this.selectedRow());
    if (!target) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Selection Required',
        detail: 'Please select a branch to edit.',
      });
      return;
    }
    const id = target.id;
    const navPath = id
      ? [ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.FORM, id]
      : [ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.FORM];

    void this.router.navigate(navPath, {
      state: {
        mode: 'edit',
        id,
        initialValue: target,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
      },
      info: {
        master: 'branch',
        mode: 'edit',
        id,
        initialValue: target,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
      },
    } as any);
  }

  onView(row?: any): void {
    const target = Array.isArray(row) ? row[0] : (row || this.selectedRow());
    if (!target) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Selection Required',
        detail: 'Please select a branch to view.',
      });
      return;
    }
    const id = target.id;
    const navPath = id
      ? [ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.FORM, id]
      : [ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.FORM];

    void this.router.navigate(navPath, {
      queryParams: { mode: 'view' },
      state: {
        mode: 'view',
        id,
        initialValue: target,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
        viewOnly: true,
      },
      info: {
        master: 'branch',
        mode: 'view',
        id,
        initialValue: target,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
        viewOnly: true,
      },
    } as any);
  }

  onDelete(row?: any): void {
    const target = Array.isArray(row) ? row[0] : (row || this.selectedRow());
    if (!target) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Selection Required',
        detail: 'Please select a branch to delete.',
      });
      return;
    }
    this.confirmDelete(target);
  }

  onRowAction(event: RowActionClickEvent): void {
    const branch = event.data as BranchItem;
    if (!branch) return;

    switch (event.action) {
      case 'view':
        this.onView(branch);
        break;

      case 'edit':
        this.onEdit(branch);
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
          .deleteBranches([branch.id])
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
