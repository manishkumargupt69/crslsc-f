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
import { RoleItem, RoleQueryFilter } from './roles.models';
import { RolesService } from './roles.service';

/**
 * Roles & Permissions Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with tableKey="ROLES-LIST".
 * - AGENTS.md Rule 7: Unified Form Routing.
 */
@Component({
  selector: 'app-roles-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TranslatePipe],
  templateUrl: './roles-list.component.html',
  styleUrl: './roles-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesListComponent implements OnInit {
  private readonly rolesService = inject(RolesService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rowData = signal<RoleItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(10);
  readonly currentSearch = signal<string>('');

  readonly columnDefs: ColDef[] = [
    {
      field: 'roleCode',
      headerName: 'Role Code',
      width: 180,
      sortable: true,
      filter: true,
    },
    {
      field: 'roleName',
      headerName: 'Role Name',
      minWidth: 200,
      flex: 1,
      sortable: true,
      filter: true,
    },
    {
      field: 'description',
      headerName: 'Description',
      minWidth: 240,
      flex: 1,
      sortable: true,
    },
    {
      field: 'permissions',
      headerName: 'Permissions',
      width: 160,
      cellRenderer: (params: ICellRendererParams<RoleItem>) => {
        const count = params.value?.length || 0;
        return `<span class="perm-pill"><i class="pi pi-shield"></i> ${count} assigned</span>`;
      },
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 120,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<RoleItem>) => {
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
      disabled: (data: unknown) => (data as RoleItem)?.isSystemRole === true,
    },
  ];

  ngOnInit(): void {
    this.loadRoles();
  }

  loadRoles(): void {
    this.loading.set(true);

    const filter: RoleQueryFilter = {
      page: this.currentPage(),
      pageSize: this.pageSize(),
      search: this.currentSearch() || undefined,
    };

    this.rolesService
      .getRoles(filter)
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
    this.loadRoles();
  }

  onPaginationChange(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page + 1);
    this.pageSize.set(event.rows);
    this.loadRoles();
  }

  onRefresh(): void {
    this.loadRoles();
  }

  onAdd(): void {
    void this.router.navigate(['/settings/roles/form'], {
      state: {
        mode: 'add',
        returnUrl: '/settings/roles',
      },
    });
  }

  onRowAction(event: RowActionClickEvent): void {
    const role = event.data as RoleItem;
    if (!role) return;

    switch (event.action) {
      case 'view':
        void this.router.navigate(['/settings/roles/form'], {
          state: {
            mode: 'view',
            id: role.id,
            initialValue: role,
            returnUrl: '/settings/roles',
            viewOnly: true,
          },
        });
        break;

      case 'edit':
        void this.router.navigate(['/settings/roles/form'], {
          state: {
            mode: 'edit',
            id: role.id,
            initialValue: role,
            returnUrl: '/settings/roles',
          },
        });
        break;

      case 'delete':
        this.confirmDelete(role);
        break;
    }
  }

  private confirmDelete(role: RoleItem): void {
    if (role.isSystemRole) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.t('dialogs.warningTitle'),
        detail: 'System roles cannot be deleted',
      });
      return;
    }

    this.confirmationService.confirm({
      message: this.translationService.t('dialogs.confirmDeleteMessage'),
      header: this.translationService.t('dialogs.confirmDeleteTitle'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.loading.set(true);
        this.rolesService
          .deleteRole(role.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.loading.set(false);
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.t('dialogs.successTitle'),
                detail: this.translationService.t('common.deletedSuccessfully'),
              });
              this.loadRoles();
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
