import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ColDef } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { DepartmentItem, DepartmentQueryPayload } from '../departments.models';
import { DepartmentsService } from '../departments.service';

/**
 * Enterprise Department Master List Component.
 * Faithfully fulfills verified TMS specifications and AGENTS.md rules:
 * - Table Key: "Department" (capital D) for column preferences and state caching.
 * - Server-backed search with include: { hod: { select: { nameCode: true } } }.
 * - RoleManagementService permissions check for View (read), Add/Edit (write), Delete (delete).
 * - CommonFunctionService.canEditByClientId enforcement on Edit.
 * - Multi-row selection and batch delete support.
 * - Standardized navigation with parameterised routes and router state info.
 */
@Component({
  selector: 'app-departments-list',
  standalone: true,
  imports: [MasterListComponent],
  templateUrl: './departments-list.component.html',
  styleUrl: './departments-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepartmentsListComponent implements OnInit {
  private readonly departmentsService = inject(DepartmentsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly translationService = inject(TranslationService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly destroyRef = inject(DestroyRef);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly rowData = signal<DepartmentItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRows = signal<DepartmentItem[]>([]);

  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  // ── AG Grid Column Definitions ──────────────────────────────────────────────
  readonly columnDefs: ColDef[] = [
    {
      field: 'name',
      headerName: this.translationService.translate('label.name', 'Department Name'),
      minWidth: 180,
      flex: 1.5,
      sortable: true,
      filter: true,
    },
    {
      field: 'hod',
      headerName: this.translationService.translate('label.hod', 'HOD'),
      minWidth: 150,
      flex: 1.2,
      sortable: true,
      filter: true,
      valueGetter: (params) => params.data?.hod?.nameCode || '',
    },
    {
      field: 'description',
      headerName: this.translationService.translate('label.description', 'Description'),
      minWidth: 220,
      flex: 2,
      sortable: true,
      filter: true,
    },
  ];

  readonly rowActions: RowActionConfig[] = [
    {
      action: 'view',
      icon: 'pi pi-eye',
      tooltip: 'buttons.view',
      severity: 'secondary',
    },
    {
      action: 'edit',
      icon: 'pi pi-pencil',
      tooltip: 'buttons.edit',
      severity: 'info',
    },
    {
      action: 'delete',
      icon: 'pi pi-trash',
      tooltip: 'buttons.delete',
      severity: 'danger',
    },
  ];

  ngOnInit(): void {
    this.resolvePermissions();
    this.loadData();
  }

  /**
   * Resolves component permissions from query parameters or session storage per TMS.
   */
  private resolvePermissions(): void {
    const qp = this.route.snapshot.queryParams;
    let moduleName = qp['module'];
    let componentName = qp['component'];

    if (moduleName && componentName && typeof window !== 'undefined') {
      sessionStorage.setItem('currentModule', moduleName);
      sessionStorage.setItem('currentComponent', componentName);
    } else if (typeof window !== 'undefined') {
      moduleName = sessionStorage.getItem('currentModule') || 'global';
      componentName = sessionStorage.getItem('currentComponent') || 'department';
    } else {
      moduleName = 'global';
      componentName = 'department';
    }

    const perms = this.roleManagementService.getPermissionsForComponent(
      moduleName,
      componentName,
    );

    this.permissions.set({
      read: perms.read,
      write: perms.write,
      delete: perms.delete,
    });
  }

  /**
   * Loads department data with pagination, search, and relational include.
   */
  loadData(): void {
    this.loading.set(true);

    const payload: DepartmentQueryPayload = {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: this.currentSearch() ? { name: this.currentSearch() } : undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      include: {
        hod: {
          select: {
            nameCode: true,
          },
        },
      },
    };

    this.departmentsService
      .getDepartments(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.rowData.set(res.data);
          this.totalRecords.set(res.totalRecords);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.rowData.set([]);
          this.totalRecords.set(0);
          console.error('[DepartmentsList] Failed to load departments:', err);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail:
              err?.error?.message ||
              this.translationService.translate(
                'common.somethingWentWrong',
                'Failed to load departments',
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

  onSelectionChange(rows: DepartmentItem[]): void {
    this.selectedRows.set(rows || []);
  }

  onAdd(): void {
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.FORM], {
      state: {
        info: {
          master: 'department',
          initialValue: {},
          returnUrl: this.router.url,
        },
      },
    });
  }

  onView(row?: DepartmentItem): void {
    const target = row || this.selectedRows()[0];
    if (!target) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'dialogs.selectRowToView',
          'Please select a record to view',
        ),
      });
      return;
    }

    void this.router.navigate(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.EDIT(target.id)],
      {
        queryParams: { mode: 'view' },
        state: {
          info: {
            master: 'department',
            initialValue: target,
            returnUrl: this.router.url,
            viewOnly: true,
          },
        },
      },
    );
  }

  onEdit(row?: DepartmentItem): void {
    const target = row || this.selectedRows()[0];
    if (!target) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'dialogs.selectRowToEdit',
          'Please select a record to edit',
        ),
      });
      return;
    }

    // Client ownership check per TMS canEditByClientId
    if (!this.commonFunctionService.canEditByClientId(target.clientId)) {
      this.messageService.add({
        severity: 'error',
        summary: this.translationService.translate('dialogs.errorTitle', 'Permission Denied'),
        detail: this.translationService.translate(
          'errorMessages.clientOwnershipMismatch',
          'You do not have permission to edit records belonging to another client',
        ),
      });
      return;
    }

    void this.router.navigate(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.EDIT(target.id)],
      {
        state: {
          info: {
            master: 'department',
            initialValue: target,
            returnUrl: this.router.url,
          },
        },
      },
    );
  }

  onDelete(target?: DepartmentItem | DepartmentItem[]): void {
    let itemsToDelete: DepartmentItem[] = [];

    if (Array.isArray(target) && target.length > 0) {
      itemsToDelete = target;
    } else if (target && !Array.isArray(target)) {
      itemsToDelete = [target];
    } else if (this.selectedRows().length > 0) {
      itemsToDelete = this.selectedRows();
    }

    if (itemsToDelete.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'dialogs.selectRowToDelete',
          'Please select at least one record to delete',
        ),
      });
      return;
    }

    const ids = itemsToDelete.map((item) => item.id).filter(Boolean);
    const count = ids.length;

    this.confirmationService.confirm({
      header: this.translationService.translate(
        'dialogs.confirmDeleteTitle',
        'Confirm Delete',
      ),
      message: this.translationService.translate(
        'dialogs.confirmDeleteMessage',
        'Are you sure you want to delete {count} selected department(s)? This action cannot be undone.',
        { count },
      ),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-outlined p-button-secondary',
      accept: () => {
        this.departmentsService
          .deleteDepartments(ids)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.selectedRows.set([]);
              this.loadData();
            },
            error: (err) => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail:
                  err?.error?.message ||
                  this.translationService.translate(
                    'common.somethingWentWrong',
                    'Failed to delete department',
                  ),
              });
            },
          });
      },
    });
  }

  onRowActionClick(event: RowActionClickEvent): void {
    const item = event.data as DepartmentItem;
    if (!item) return;

    if (event.action === 'view') {
      this.onView(item);
    } else if (event.action === 'edit') {
      this.onEdit(item);
    } else if (event.action === 'delete') {
      this.onDelete(item);
    }
  }
}
