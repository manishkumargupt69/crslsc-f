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
import { ComponentItem, ComponentQueryFilter } from '../menu-master.models';
import { MenuMasterService } from '../menu-master.service';

/**
 * Menu Master (Component Domain) List Component.
 * Implements confirmed TMS list behavior:
 * - Table key: 'COMPONENT' with server table settings caching.
 * - setToolbarPermissions from query params / sessionStorage.
 * - Client ownership check on Edit: CommonFunctionService.canEditByClientId().
 * - View does not check client ownership.
 * - Delete with confirmation prompt showing selected count.
 * - Query includes parent relation: include: { parent: { select: { componentName: true } } }.
 * - Search passes { name: search }.
 */
@Component({
  selector: 'app-menu-master-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TagModule],
  templateUrl: './menu-master-list.component.html',
  styleUrl: './menu-master-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuMasterListComponent implements OnInit {
  private readonly menuMasterService = inject(MenuMasterService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly destroyRef = inject(DestroyRef);

  // ── State Signals ───────────────────────────────────────────────────────────
  readonly rowData = signal<ComponentItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRow = signal<ComponentItem | null>(null);
  readonly selectedRows = signal<ComponentItem[]>([]);

  // ── Permissions ─────────────────────────────────────────────────────────────
  moduleName = 'global';
  componentName = 'menu-master';
  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  // ── Default Columns (Fallback before backend table settings load) ───────────
  readonly columnDefs = signal<ColDef[]>([
    {
      headerName: this.translationService.translate('label.componentName', 'Component Name'),
      field: 'componentName',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 160,
    },
    {
      headerName: this.translationService.translate('label.componentType', 'Component Type'),
      field: 'componentType',
      sortable: true,
      filter: true,
      width: 140,
    },
    {
      headerName: this.translationService.translate('label.moduleName', 'Module Name'),
      field: 'moduleName',
      sortable: true,
      filter: true,
      width: 140,
    },
    {
      headerName: this.translationService.translate('label.parentComponent', 'Parent Component'),
      field: 'parent.componentName',
      sortable: false,
      filter: true,
      width: 160,
      valueGetter: (params) => params.data?.parent?.componentName || '-',
    },
    {
      headerName: this.translationService.translate('label.orderNumber', 'Order No'),
      field: 'orderNo',
      sortable: true,
      filter: true,
      width: 100,
    },
    {
      headerName: this.translationService.translate('label.routerPath', 'Route Link'),
      field: 'routeLink',
      sortable: true,
      filter: true,
      width: 160,
      valueGetter: (params) => params.data?.routeLink || '-',
    },
    {
      headerName: this.translationService.translate('label.iconClass', 'Icon Class'),
      field: 'icon',
      sortable: true,
      width: 120,
    },
    {
      headerName: this.translationService.translate('label.web', 'Web'),
      field: 'web',
      sortable: true,
      width: 90,
      cellRenderer: (params: any) => {
        const val = !!params.value;
        const label = val ? 'Yes' : 'No';
        const severity = val ? 'success' : 'secondary';
        return `<span class="p-tag p-tag-${severity} text-xs font-semibold px-2 py-0.5 rounded">${label}</span>`;
      },
    },
    {
      headerName: this.translationService.translate('label.mobile', 'Mobile'),
      field: 'mobile',
      sortable: true,
      width: 90,
      cellRenderer: (params: any) => {
        const val = !!params.value;
        const label = val ? 'Yes' : 'No';
        const severity = val ? 'success' : 'secondary';
        return `<span class="p-tag p-tag-${severity} text-xs font-semibold px-2 py-0.5 rounded">${label}</span>`;
      },
    },
    {
      headerName: this.translationService.translate('label.createdAt', 'Created At'),
      field: 'createdAt',
      sortable: true,
      filter: true,
      width: 160,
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
        this.componentName = sessionStorage.getItem('currentComponent') || 'menu-master';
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
   * Note: search uses field { name: search } matching confirmed backend contract.
   */
  buildPayload(): ComponentQueryFilter {
    return {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: this.currentSearch() ? { name: this.currentSearch() } : {},
      sortBy: 'createdAt',
      sortOrder: 'desc',
      sort: { createdAt: 'desc' },
      filters: {},
      include: { parent: { select: { componentName: true } } },
    };
  }

  /**
   * Loads paginated list data.
   */
  loadData(): void {
    this.loading.set(true);
    const payload = this.buildPayload();

    this.menuMasterService
      .getMenuMaster(payload)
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
    this.selectedRow.set(row as ComponentItem);
  }

  onSelectionChange(rows: any[]): void {
    this.selectedRows.set(rows || []);
    this.selectedRow.set(rows && rows.length > 0 ? (rows[0] as ComponentItem) : null);
  }

  /**
   * Add navigates to form route passing info: { master: 'component', initialValue: {}, returnUrl }
   */
  onAdd(): void {
    if (!this.permissions().write) return;

    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.FORM], {
      state: {
        info: {
          master: 'component',
          initialValue: {},
          returnUrl: this.router.url,
          mode: 'add',
        },
        row: {},
      },
    });
  }

  /**
   * View accepts row or first row of array, passing info with viewOnly: true.
   * View does not apply edit ownership check.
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

    const id = selected.id || '';
    const viewUrl = ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.VIEW(id);

    void this.router.navigateByUrl(viewUrl, {
      state: {
        info: {
          master: 'component',
          initialValue: selected,
          returnUrl: this.router.url,
          viewOnly: true,
          mode: 'view',
          id,
        },
        row: selected,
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

    const id = selected.id || '';
    const editUrl = ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.EDIT(id);

    void this.router.navigateByUrl(editUrl, {
      state: {
        info: {
          master: 'component',
          initialValue: selected,
          returnUrl: this.router.url,
          mode: 'edit',
          id,
        },
        row: selected,
      },
    });
  }

  /**
   * Delete accepts row, ID, or array.
   * Prompts confirmation showing count of selected components.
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

    const ids = items
      .map((item) => (typeof item === 'object' ? item.id : item))
      .filter((id) => id !== undefined && id !== null && id !== '');

    if (ids.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'errorMessages.required',
          'Please select at least one component to delete',
        ),
      });
      return;
    }

    const confirmMessage = this.translationService.translate(
      'dialogs.confirmDeleteComponents',
      `Are you sure you want to delete ${ids.length} selected component(s)?`,
      { count: ids.length },
    );

    this.confirmationService.confirm({
      header: this.translationService.translate('dialogs.confirmDeleteTitle', 'Confirm Delete'),
      message: confirmMessage,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.menuMasterService
          .deleteMenuMaster(ids)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res) => {
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: res?.message || this.translationService.translate(
                  'dialogs.menuMasterDeleteSuccess',
                  'Component(s) deleted successfully',
                ),
              });
              this.loadData();
              this.selectedRow.set(null);
              this.selectedRows.set([]);
            },
            error: (err) => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail: err?.error?.message || this.translationService.translate(
                  'common.somethingWentWrong',
                  'Failed to delete component(s)',
                ),
              });
            },
          });
      },
    });
  }

  onRowAction(event: RowActionClickEvent): void {
    if (!event) return;

    switch (event.action) {
      case 'view':
        this.onView(event.data);
        break;
      case 'edit':
        this.onEdit(event.data);
        break;
      case 'delete':
        this.onDelete(event.data);
        break;
    }
  }

  private resolveSelected(row?: any): ComponentItem | null {
    if (row && typeof row === 'object' && !Array.isArray(row)) {
      return row as ComponentItem;
    }
    if (Array.isArray(row) && row.length > 0) {
      return row[0] as ComponentItem;
    }
    if (this.selectedRow()) {
      return this.selectedRow();
    }
    if (this.selectedRows().length > 0) {
      return this.selectedRows()[0];
    }
    return null;
  }
}
