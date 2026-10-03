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
import { UserItem, UserQueryFilter } from './users.models';
import { UsersService } from './users.service';

/**
 * User Management Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with tableKey="USERS-LIST".
 * - AGENTS.md Rule 7: Unified Form Routing.
 */
@Component({
  selector: 'app-users-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TranslatePipe],
  templateUrl: './users-list.component.html',
  styleUrl: './users-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersListComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rowData = signal<UserItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(10);
  readonly currentSearch = signal<string>('');

  readonly columnDefs: ColDef[] = [
    {
      field: 'username',
      headerName: 'Username',
      width: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'fullName',
      headerName: 'Full Name',
      minWidth: 180,
      flex: 1,
      sortable: true,
      filter: true,
    },
    {
      field: 'email',
      headerName: 'Email Address',
      width: 220,
      sortable: true,
      filter: true,
    },
    {
      field: 'role',
      headerName: 'Role',
      width: 180,
      sortable: true,
      filter: true,
      cellRenderer: (params: ICellRendererParams<UserItem>) => {
        const role = params.value || 'User';
        return `<span class="role-pill"><i class="pi pi-user"></i> ${role}</span>`;
      },
    },
    {
      field: 'branch',
      headerName: 'Assigned Branch',
      width: 200,
      sortable: true,
      filter: true,
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 120,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<UserItem>) => {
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
      disabled: (data: unknown) => (data as UserItem)?.username === 'admin',
    },
  ];

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);

    const filter: UserQueryFilter = {
      page: this.currentPage(),
      pageSize: this.pageSize(),
      search: this.currentSearch() || undefined,
    };

    this.usersService
      .getUsers(filter)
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
    this.loadUsers();
  }

  onPaginationChange(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page + 1);
    this.pageSize.set(event.rows);
    this.loadUsers();
  }

  onRefresh(): void {
    this.loadUsers();
  }

  onAdd(): void {
    void this.router.navigate(['/settings/users/form'], {
      state: {
        mode: 'add',
        returnUrl: '/settings/users',
      },
    });
  }

  onRowAction(event: RowActionClickEvent): void {
    const user = event.data as UserItem;
    if (!user) return;

    switch (event.action) {
      case 'view':
        void this.router.navigate(['/settings/users/form'], {
          state: {
            mode: 'view',
            id: user.id,
            initialValue: user,
            returnUrl: '/settings/users',
            viewOnly: true,
          },
        });
        break;

      case 'edit':
        void this.router.navigate(['/settings/users/form'], {
          state: {
            mode: 'edit',
            id: user.id,
            initialValue: user,
            returnUrl: '/settings/users',
          },
        });
        break;

      case 'delete':
        this.confirmDelete(user);
        break;
    }
  }

  private confirmDelete(user: UserItem): void {
    if (user.username === 'admin') {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.t('dialogs.warningTitle'),
        detail: this.translationService.t('dialogs.cannotDeleteAdmin'),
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
        this.usersService
          .deleteUsers([user.id])
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.loading.set(false);
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.t('dialogs.successTitle'),
                detail: this.translationService.t('common.deletedSuccessfully'),
              });
              this.loadUsers();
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
