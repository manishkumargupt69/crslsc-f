import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { environment } from 'src/environment/environment';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { SessionStore } from '@/core/session';
import {
  FormFieldComponent,
  MasterListComponent,
  MasterListPaginationEvent,
  MasterListToolbarAction,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { UserItem, UserQueryFilter } from './users.models';
import { UsersService } from './users.service';

/**
 * User Management Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with stable tableKey="USER".
 * - AGENTS.md Rule 7: Unified Form Routing.
 * - Toolbar Actions:
 *   - Reset Password: write permission + isCurrentUserClientAdmin, AES-CBC encrypted payload.
 *   - Activate/Deactivate Status: write permission + isAdmin, with reason and optional remark.
 * - Delete: exposed based on delete permission, sends raw ID array body per TMS AdminService contract.
 */
@Component({
  selector: 'app-users-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MasterListComponent,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    ToggleSwitchModule,
    TranslatePipe,
  ],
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
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly sessionStore = inject(SessionStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  readonly rowData = signal<UserItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRow = signal<UserItem | null>(null);

  // ── Permissions ─────────────────────────────────────────────────────────────
  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  // ── Dialog States ───────────────────────────────────────────────────────────
  readonly showStatusDialog = signal<boolean>(false);
  readonly isSubmittingStatus = signal<boolean>(false);
  readonly statusForm: FormGroup = this.fb.group({
    isActive: [true],
    reason: ['', [Validators.required, Validators.maxLength(250)]],
    remark: ['', [Validators.maxLength(500)]],
  });

  readonly showPasswordDialog = signal<boolean>(false);
  readonly isSubmittingPassword = signal<boolean>(false);
  readonly passwordForm: FormGroup = this.fb.group({
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  // ── Toolbar Actions (TMS-Compliant) ─────────────────────────────────────────
  readonly customActions = computed<MasterListToolbarAction[]>(() => {
    const actions: MasterListToolbarAction[] = [];
    const hasWrite = this.permissions().write;
    const isClientAdmin = this.commonFunctionService.isCurrentUserClientAdmin();
    const isAdmin = this.sessionStore.user()?.['isAdmin'] === true || isClientAdmin;

    if (hasWrite && isClientAdmin) {
      actions.push({
        id: 'resetPassword',
        label: 'buttons.resetPassword',
        icon: 'pi pi-key',
        tooltip: 'buttons.resetPassword',
      });
    }

    if (hasWrite && isAdmin) {
      actions.push({
        id: 'updateStatus',
        label: 'label.changeStatus',
        icon: 'pi pi-sync',
        tooltip: 'label.changeStatus',
      });
    }

    return actions;
  });

  readonly columnDefs: ColDef[] = [
    {
      field: 'userId',
      headerName: this.translationService.translate('label.userId', 'User ID'),
      valueGetter: (params) => params.data?.userId || params.data?.username || '',
      width: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'name',
      headerName: this.translationService.translate('label.fullName', 'Full Name'),
      valueGetter: (params) => params.data?.name || params.data?.fullName || '',
      minWidth: 180,
      flex: 1.2,
      sortable: true,
      filter: true,
    },
    {
      field: 'vendorTeam',
      headerName: this.translationService.translate('label.vendorTeam', 'Vendor Team'),
      valueGetter: (params) =>
        params.data?.vendorTeam?.nameCode ||
        params.data?.vendorTeam?.name ||
        params.data?.vendorTeam ||
        '',
      width: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'employeeCode',
      headerName: this.translationService.translate('label.employeeCode', 'Employee Code'),
      valueGetter: (params) =>
        params.data?.employeeCode ||
        params.data?.employee?.employeeCode ||
        params.data?.employee?.code ||
        '',
      width: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'userType',
      headerName: this.translationService.translate('label.userType', 'User Type'),
      width: 130,
      sortable: true,
      filter: true,
      cellRenderer: (params: ICellRendererParams<UserItem>) => {
        const type = params.value || 'EMPLOYEE';
        return `<span class="user-type-badge type-${String(type).toLowerCase()}">${type}</span>`;
      },
    },
    {
      field: 'email',
      headerName: this.translationService.translate('label.email', 'Email Address'),
      width: 220,
      sortable: true,
      filter: true,
    },
    {
      field: 'mobile',
      headerName: this.translationService.translate('label.phoneNumber', 'Mobile / Phone'),
      valueGetter: (params) => params.data?.mobile || params.data?.phone || '',
      width: 140,
      sortable: true,
    },
    {
      field: 'role',
      headerName: this.translationService.translate('label.role', 'Role'),
      width: 160,
      sortable: true,
      filter: true,
      cellRenderer: (params: ICellRendererParams<UserItem>) => {
        const u = params.data as any;
        const role = u?.role || u?.userCompany?.[0]?.userRole?.[0]?.name || 'User';
        return `<span class="role-pill"><i class="pi pi-shield"></i> ${role}</span>`;
      },
    },
    {
      field: 'branch',
      headerName: this.translationService.translate('label.assignedBranch', 'Branch'),
      valueGetter: (params) =>
        params.data?.branch || params.data?.userCompany?.[0]?.userBranch?.[0]?.name || '',
      width: 160,
      sortable: true,
      filter: true,
    },
    {
      field: 'isActive',
      headerName: this.translationService.translate('label.status', 'Status'),
      width: 120,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<UserItem>) => {
        const isActive = params.value === true;
        const label = isActive
          ? this.translationService.translate('common.active', 'Active')
          : this.translationService.translate('common.inactive', 'Inactive');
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
      disabled: (data: unknown) => {
        const u = data as UserItem;
        return u?.username === 'admin' || u?.userId === 'admin';
      },
    },
  ];

  ngOnInit(): void {
    this.loadPermissions();
    this.loadUsers();
  }

  private loadPermissions(): void {
    const perms = this.roleManagementService.getPermissionsForComponent('admin', 'user');
    if (perms) {
      this.permissions.set({
        read: perms.read !== false,
        write: perms.write !== false,
        delete: perms.delete !== false,
      });
    }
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
        error: (err) => {
          console.error('[UsersList] Failed to load users:', err);
          this.loading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail:
              err?.error?.message ||
              err?.message ||
              this.translationService.translate('common.somethingWentWrong', 'Failed to load users'),
          });
        },
      });
  }

  onSearch(term: string): void {
    this.currentSearch.set(term);
    this.currentPage.set(1);
    this.loadUsers();
  }

  onPageChange(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page + 1);
    this.pageSize.set(event.rows);
    this.loadUsers();
  }

  onRefresh(): void {
    this.loadUsers();
  }

  onRowClick(row: UserItem): void {
    this.selectedRow.set(row);
  }

  onSelectionChange(rows: UserItem[]): void {
    this.selectedRow.set(rows && rows.length > 0 ? rows[0] : null);
  }

  onCustomActionClick(event: { action: MasterListToolbarAction; row: any } | string): void {
    const actionId = typeof event === 'string' ? event : event?.action?.id;
    const selected = (typeof event === 'object' && event?.row) ? event.row : this.selectedRow();
    if (!selected) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Selection Required'),
        detail: this.translationService.translate(
          'errorMessages.selectRowToUpdateAlias',
          'Please select a user from the table first.',
        ),
      });
      return;
    }
    this.selectedRow.set(selected);

    if (actionId === 'resetPassword') {
      this.passwordForm.reset();
      this.showPasswordDialog.set(true);
    } else if (actionId === 'updateStatus') {
      this.statusForm.reset({
        isActive: !selected.isActive,
        reason: '',
        remark: '',
      });
      this.showStatusDialog.set(true);
    }
  }

  submitPasswordReset(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    const { newPassword, confirmPassword } = this.passwordForm.value;
    if (newPassword !== confirmPassword) {
      this.messageService.add({
        severity: 'error',
        summary: this.translationService.translate('dialogs.errorTitle', 'Validation Error'),
        detail: this.translationService.translate('errorMessages.passwordsMismatch', 'Passwords do not match'),
      });
      return;
    }

    const selected = this.selectedRow();
    if (!selected) return;

    this.isSubmittingPassword.set(true);
    const encrypted = this.commonFunctionService.getSecretKey(environment.secretKey, newPassword);

    this.usersService
      .adminChangePassword({
        id: selected.id,
        newPassword: encrypted.password,
        iv: encrypted.ivBase64,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSubmittingPassword.set(false);
          this.showPasswordDialog.set(false);
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail:
              res?.message ||
              this.translationService.translate(
                'dialogs.facilitySavedSuccessfully',
                'Password updated successfully',
              ),
          });
        },
        error: (err) => {
          this.isSubmittingPassword.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail:
              err?.error?.message ||
              this.translationService.translate('common.somethingWentWrong', 'Failed to update password'),
          });
        },
      });
  }

  submitStatusChange(): void {
    if (this.statusForm.invalid) {
      this.statusForm.markAllAsTouched();
      return;
    }

    const selected = this.selectedRow();
    if (!selected) return;

    this.isSubmittingStatus.set(true);
    const { isActive, reason, remark } = this.statusForm.value;

    this.usersService
      .updateStatus(selected.id, { isActive, reason, remark })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSubmittingStatus.set(false);
          this.showStatusDialog.set(false);
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail:
              res?.message ||
              this.translationService.translate('common.updatedSuccessfully', 'User status updated successfully'),
          });
          this.loadUsers();
        },
        error: (err) => {
          this.isSubmittingStatus.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail:
              err?.error?.message ||
              this.translationService.translate('common.somethingWentWrong', 'Failed to update status'),
          });
        },
      });
  }

  onAdd(): void {
    void this.router.navigate(['/settings/users/form'], {
      state: {
        info: {
          master: 'user',
          initialValue: {},
          returnUrl: '/settings/users',
          mode: 'add',
        },
      },
    });
  }

  onView(user: UserItem): void {
    void this.router.navigate(['/settings/users/form', user.id], {
      queryParams: { mode: 'view' },
      state: {
        info: {
          master: 'user',
          id: user.id,
          initialValue: user,
          returnUrl: '/settings/users',
          viewOnly: true,
          mode: 'view',
        },
      },
    });
  }

  onEdit(user: UserItem): void {
    void this.router.navigate(['/settings/users/form', user.id], {
      queryParams: { mode: 'edit' },
      state: {
        info: {
          master: 'user',
          id: user.id,
          initialValue: user,
          returnUrl: '/settings/users',
          mode: 'edit',
        },
      },
    });
  }

  onRowAction(event: RowActionClickEvent): void {
    const user = event.data as UserItem;
    if (!user) return;

    switch (event.action) {
      case 'view':
        this.onView(user);
        break;
      case 'edit':
        this.onEdit(user);
        break;
      case 'delete':
        this.confirmDelete(user);
        break;
    }
  }

  private confirmDelete(user: UserItem): void {
    if (user.username === 'admin' || user.userId === 'admin') {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Action Prohibited'),
        detail: this.translationService.translate(
          'dialogs.cannotDeleteAdmin',
          'Primary administrator account cannot be deleted',
        ),
      });
      return;
    }

    this.confirmationService.confirm({
      message: this.translationService.translate(
        'dialogs.confirmDeleteMessage',
        'Are you sure you want to delete this record? This action cannot be undone.',
      ),
      header: this.translationService.translate('dialogs.confirmDeleteTitle', 'Confirm Delete'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.loading.set(true);
        // Sends raw ID array per TMS AdminService contract
        this.usersService
          .deleteUsers([user.id])
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.loading.set(false);
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: this.translationService.translate('common.deletedSuccessfully', 'User deleted successfully'),
              });
              this.loadUsers();
            },
            error: (err) => {
              this.loading.set(false);
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail:
                  err?.error?.message ||
                  this.translationService.translate('common.somethingWentWrong', 'Failed to delete user'),
              });
            },
          });
      },
    });
  }
}
