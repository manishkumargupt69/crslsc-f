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
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { RoleItem, RoleQueryFilter } from '../role.models';
import { RoleService } from '../role.service';

/**
 * Global Role Master List Component.
 * Strictly scoped to Global Role Master CRUD (/masterData/global/role).
 * Adheres to:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with tableKey="ROLE".
 * - AGENTS.md Rule 10: Centralized ROUTE_ENDPOINTS for navigation.
 * - Confirmed TMS behavior: setToolbarPermissions, canEditByClientId on Edit, delete with count.
 */
@Component({
  selector: 'app-role-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TagModule],
  templateUrl: './role-list.component.html',
  styleUrl: './role-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleListComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly destroyRef = inject(DestroyRef);

  // ── State Signals ───────────────────────────────────────────────────────────
  readonly rowData = signal<RoleItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRow = signal<RoleItem | null>(null);
  readonly selectedRows = signal<RoleItem[]>([]);

  // ── Permissions ─────────────────────────────────────────────────────────────
  moduleName = 'global';
  componentName = 'role';
  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  // ── Default Columns (Fallback before backend table settings load) ───────────
  readonly columnDefs = signal<ColDef[]>([
    {
      headerName: this.translationService.translate('label.code', 'Role Code'),
      field: 'code',
      sortable: true,
      filter: true,
      width: 140,
    },
    {
      headerName: this.translationService.translate('label.roleName', 'Role Name'),
      field: 'roleName',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 160,
    },
    {
      headerName: this.translationService.translate('label.admin', 'Admin'),
      field: 'admin',
      sortable: true,
      filter: true,
      width: 120,
      cellRenderer: (params: any) => {
        const isAdmin = !!params.value;
        const label = isAdmin ? 'Yes' : 'No';
        const severity = isAdmin ? 'success' : 'secondary';
        return `<span class="p-tag p-tag-${severity} text-xs font-semibold px-2 py-0.5 rounded">${label}</span>`;
      },
    },
    {
      headerName: this.translationService.translate('label.createdAt', 'Created At'),
      field: 'createdAt',
      sortable: true,
      filter: true,
      width: 180,
    },
  ]);

  // ── Row Actions Configuration ───────────────────────────────────────────────
  readonly rowActions = signal<RowActionConfig[]>([
    {
      action: 'view',
      label: 'buttons.view',
      icon: 'pi pi-eye',
      tooltip: 'tooltips.view',
      severity: 'secondary',
    },
    {
      action: 'edit',
      label: 'buttons.edit',
      icon: 'pi pi-pencil',
      tooltip: 'tooltips.edit',
      severity: 'info',
    },
    {
      action: 'delete',
      label: 'buttons.delete',
      icon: 'pi pi-trash',
      tooltip: 'tooltips.delete',
      severity: 'danger',
    },
  ]);

  ngOnInit(): void {
    this.setToolbarPermissions();
    this.loadData();
  }

  /**
   * Sets toolbar permissions based on module/component query parameters or session storage.
   */
  setToolbarPermissions(): void {
    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'global';
        this.componentName = sessionStorage.getItem('currentComponent') || 'role';
      }

      const perms = this.roleManagementService.getPermissionsForComponent(
        this.moduleName,
        this.componentName,
      );

      this.permissions.set({
        read: perms.read,
        write: perms.write,
        delete: perms.delete,
      });
    });
  }

  /**
   * Builds search payload following confirmed TMS list contract.
   */
  buildPayload(): RoleQueryFilter {
    return {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: this.currentSearch() ? { name: this.currentSearch() } : {},
      sort: { createdAt: 'desc' },
      filters: {},
    };
  }

  /**
   * Loads paginated list data.
   */
  loadData(): void {
    this.loading.set(true);
    const payload = this.buildPayload();

    this.roleService
      .getRoles(payload)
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
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: this.translationService.translate(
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

  onRowClick(row: any): void {
    this.selectedRow.set(row as RoleItem);
  }

  onSelectionChange(rows: any[]): void {
    this.selectedRows.set(rows || []);
    this.selectedRow.set(rows && rows.length > 0 ? (rows[0] as RoleItem) : null);
  }

  /**
   * Add navigates to form route passing info: { master: 'role', initialValue: {}, returnUrl }
   */
  onAdd(): void {
    if (!this.permissions().write) return;

    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.FORM], {
      state: {
        info: {
          master: 'role',
          initialValue: {},
          returnUrl: this.router.url,
          mode: 'add',
        },
      },
    });
  }

  /**
   * View accepts row or first row of array, passing info with viewOnly: true.
   */
  onView(row?: any): void {
    if (!this.permissions().read) return;

    const selected = this.resolveSelected(row);
    if (!selected) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.required', 'Please select a row to view'),
      });
      return;
    }

    const id = selected.id || selected.code || '';
    const viewUrl = ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.VIEW(id);

    void this.router.navigateByUrl(viewUrl, {
      state: {
        info: {
          master: 'role',
          initialValue: selected,
          returnUrl: this.router.url,
          viewOnly: true,
          mode: 'view',
          id,
        },
      },
    });
  }

  /**
   * Edit accepts row or first row of array.
   * Performs client ownership check: canEditByClientId(selected?.clientId).
   */
  onEdit(row?: any): void {
    if (!this.permissions().write) return;

    const selected = this.resolveSelected(row);
    if (!selected) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.required', 'Please select a row to edit'),
      });
      return;
    }

    // Confirmed TMS behavior: verify client ownership
    if (!this.commonFunctionService.canEditByClientId(selected.clientId)) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'errorMessages.clientOwnershipMismatch',
          'You do not have permission to edit records belonging to another client',
        ),
      });
      return;
    }

    const id = selected.id || selected.code || '';
    const editUrl = ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.EDIT(id);

    void this.router.navigateByUrl(editUrl, {
      state: {
        info: {
          master: 'role',
          initialValue: selected,
          returnUrl: this.router.url,
          mode: 'edit',
          id,
        },
      },
    });
  }

  /**
   * Delete accepts row, ID, or array.
   * Prompts confirmation showing count of selected roles.
   * Does NOT check canEditByClientId (matching confirmed TMS source behavior).
   */
  onDelete(row?: any): void {
    if (!this.permissions().delete) return;

    const items = Array.isArray(row)
      ? row
      : row
      ? [row]
      : this.selectedRows().length > 0
      ? this.selectedRows()
      : this.selectedRow()
      ? [this.selectedRow()!]
      : [];

    const ids = items.map((i: any) => i.id || i.code || i).filter(Boolean);

    if (ids.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.required', 'Please select at least one role to delete'),
      });
      return;
    }

    const confirmMessage = this.translationService.translate(
      'dialogs.confirmDeleteRoles',
      'Are you sure you want to delete {count} selected role(s)?',
      { count: ids.length },
    );

    this.confirmationService.confirm({
      header: this.translationService.translate('dialogs.confirmDeleteTitle', 'Confirm Delete'),
      message: confirmMessage,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: {
        severity: 'danger',
        label: this.translationService.translate('buttons.delete', 'Delete'),
      },
      rejectButtonProps: {
        severity: 'secondary',
        label: this.translationService.translate('buttons.cancel', 'Cancel'),
      },
      accept: () => {
        this.roleService
          .deleteRole(ids)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: this.translationService.translate(
                  'common.deletedSuccessfully',
                  'Deleted successfully',
                ),
              });
              this.loadData();
            },
            error: () => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail: this.translationService.translate(
                  'common.somethingWentWrong',
                  'Failed to delete record',
                ),
              });
            },
          });
      },
    });
  }

  onRowActionClick(event: RowActionClickEvent): void {
    const item = event.data as RoleItem;
    if (!item) return;

    switch (event.action) {
      case 'view':
        this.onView(item);
        break;
      case 'edit':
        this.onEdit(item);
        break;
      case 'delete':
        this.onDelete(item);
        break;
    }
  }

  private resolveSelected(row?: any): RoleItem | null {
    if (Array.isArray(row)) {
      return (row[0] as RoleItem) || null;
    }
    if (row && typeof row === 'object') {
      return row as RoleItem;
    }
    return this.selectedRow();
  }
}
