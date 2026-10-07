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
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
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
import { ClientItem, ClientQueryFilter } from '@pages/masters/clients/clients.models';
import { ClientService } from '@pages/masters/clients/clients.service';
import {
  RoleMenuMappingComponent,
  RoleMenuMappingPayload,
  RoleMenuMappingService,
} from '@pages/masters/role-menu-mapping';

/**
 * Client Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with stable tableKey="CLIENT".
 * - TMS parity: showDelete = false (Client Delete not exposed).
 * - Client Actions: Menu Access (client 1000), API Assignments, Update Status (superAdmin), Logo Upload.
 */
@Component({
  selector: 'app-clients-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MasterListComponent,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    ToggleSwitchModule,
    RoleMenuMappingComponent,
    TranslatePipe,
  ],
  templateUrl: './clients-list.component.html',
  styleUrl: './clients-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsListComponent implements OnInit {
  private readonly clientService = inject(ClientService);
  private readonly roleMenuMappingService = inject(RoleMenuMappingService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly sessionStore = inject(SessionStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  readonly rowData = signal<ClientItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRow = signal<ClientItem | null>(null);
  readonly selectedClientAdminRoleId = computed<string | number | null>(() => {
    const row = this.selectedRow() as any;
    return (
      row?.clientAdminRoleId ??
      row?.roleId ??
      row?.clientAdminRole?.id ??
      row?.role?.id ??
      null
    );
  });

  // ── Permissions ─────────────────────────────────────────────────────────────
  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: false,
  });

  // ── Dialog States ───────────────────────────────────────────────────────────
  readonly showStatusDialog = signal<boolean>(false);
  readonly isSubmittingStatus = signal<boolean>(false);
  readonly statusForm: FormGroup = this.fb.group({
    isActive: [true],
    reason: ['', [Validators.required, Validators.maxLength(250)]],
    remarks: ['', [Validators.maxLength(500)]],
  });

  readonly showLogoDialog = signal<boolean>(false);
  readonly isSubmittingLogo = signal<boolean>(false);
  readonly selectedLogoFile = signal<File | null>(null);

  readonly showApiAssignmentsDialog = signal<boolean>(false);
  readonly showMenuAccessDialog = signal<boolean>(false);
  readonly isSubmittingMenuAccess = signal<boolean>(false);

  // ── Toolbar Actions (TMS-Compliant) ─────────────────────────────────────────
  readonly customActions = computed<MasterListToolbarAction[]>(() => {
    const actions: MasterListToolbarAction[] = [];
    const isSuperAdmin = this.commonFunctionService.isSuperAdmin();
    const hasWrite = this.permissions().write;

    if (isSuperAdmin) {
      actions.push({
        id: 'menuAccess',
        label: 'label.menuAccess',
        icon: 'pi pi-bars',
        tooltip: 'label.menuAccess',
      });
    }

    if (hasWrite) {
      actions.push({
        id: 'apiAssignments',
        label: 'label.apiAssignments',
        icon: 'pi pi-list',
        tooltip: 'label.apiAssignments',
      });
    }

    if (hasWrite && isSuperAdmin) {
      actions.push({
        id: 'updateStatus',
        label: 'label.changeStatus',
        icon: 'pi pi-sync',
        tooltip: 'label.changeStatus',
      });
    }

    if (hasWrite) {
      actions.push({
        id: 'uploadLogo',
        label: 'label.uploadLogo',
        icon: 'pi pi-upload',
        tooltip: 'label.uploadLogo',
      });
    }

    return actions;
  });

  readonly columnDefs: ColDef[] = [
    {
      field: 'name',
      headerName: this.translationService.translate('label.clientName', 'Client Name'),
      minWidth: 200,
      flex: 1.5,
      sortable: true,
      filter: true,
    },
    {
      field: 'displayName',
      headerName: this.translationService.translate('label.displayName', 'Legal / Display Name'),
      minWidth: 180,
      flex: 1.2,
      sortable: true,
      filter: true,
    },
    {
      field: 'email',
      headerName: this.translationService.translate('label.email', 'Email Address'),
      minWidth: 200,
      sortable: true,
      filter: true,
    },
    {
      field: 'mobile',
      headerName: this.translationService.translate('label.mobile', 'Mobile Number'),
      minWidth: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'state',
      headerName: this.translationService.translate('label.state', 'State'),
      valueGetter: (params) => params.data?.state?.nameCode || params.data?.stateName || '',
      minWidth: 130,
      sortable: true,
      filter: true,
    },
    {
      field: 'city',
      headerName: this.translationService.translate('label.city', 'City'),
      valueGetter: (params) => params.data?.city?.name || params.data?.cityName || '',
      minWidth: 130,
      sortable: true,
      filter: true,
    },
    {
      field: 'panNo',
      headerName: this.translationService.translate('label.panNo', 'PAN Number'),
      minWidth: 130,
      sortable: true,
    },
    {
      field: 'gstNo',
      headerName: this.translationService.translate('label.gstNo', 'GST No'),
      minWidth: 150,
      sortable: true,
    },
    {
      field: 'isActive',
      headerName: this.translationService.translate('label.status', 'Status'),
      width: 120,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<ClientItem>) => {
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
  ];

  ngOnInit(): void {
    this.resolvePermissions();
    this.loadData();
  }

  private resolvePermissions(): void {
    const perms = this.roleManagementService.getPermissionsForComponent(
      'global',
      'client',
    );
    this.permissions.set({
      read: perms.read,
      write: perms.write,
      delete: false, // Explicitly no Delete on Client
    });
  }

  loadData(): void {
    this.loading.set(true);

    const filter: ClientQueryFilter = {
      search: this.currentSearch() || undefined,
      page: this.currentPage(),
      pageSize: this.pageSize(),
    };

    this.clientService
      .getClients(filter)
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
              'Failed to load clients',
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

  onRowClick(row: ClientItem): void {
    this.selectedRow.set(row);
  }

  onSelectionChange(rows: ClientItem[]): void {
    this.selectedRow.set(rows && rows.length > 0 ? rows[0] : null);
  }

  onAdd(): void {
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.FORM], {
      state: {
        info: {
          master: 'client',
          initialValue: {},
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
        },
      },
    });
  }

  onView(row: ClientItem): void {
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.FORM, row.id], {
      queryParams: { mode: 'view' },
      state: {
        info: {
          master: 'client',
          initialValue: row,
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
          viewOnly: true,
        },
      },
    });
  }

  onEdit(row: ClientItem): void {
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.FORM, row.id], {
      state: {
        info: {
          master: 'client',
          initialValue: row,
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
        },
      },
    });
  }

  onRowActionClick(event: RowActionClickEvent): void {
    const item = event.data as ClientItem;
    if (!item) return;

    if (event.action === 'view') {
      this.onView(item);
    } else if (event.action === 'edit') {
      this.onEdit(item);
    }
  }

  onCustomActionClick(event: { action: MasterListToolbarAction; row: any }): void {
    const selected = event.row ?? this.selectedRow();
    if (!selected) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('common.selectRowToProceed', 'Please select a row first.'),
      });
      return;
    }

    this.selectedRow.set(selected);

    switch (event.action.id) {
      case 'menuAccess':
        this.openMenuAccessDialog(selected);
        break;

      case 'apiAssignments':
        this.showApiAssignmentsDialog.set(true);
        break;

      case 'updateStatus':
        this.openStatusDialog(selected);
        break;

      case 'uploadLogo':
        this.openLogoDialog(selected);
        break;
    }
  }

  // ── Status Dialog Flow ──────────────────────────────────────────────────────
  private openStatusDialog(client: ClientItem): void {
    const user = this.sessionStore.user();
    const isSuperAdmin = user?.['isSuperAdmin'] === true || (this.sessionStore.roleName() || '').toLowerCase().includes('super');
    if (!isSuperAdmin) {
      this.messageService.add({
        severity: 'error',
        summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
        detail: this.translationService.translate('errorMessages.unauthorized', 'Only super administrators can change client status.'),
      });
      return;
    }

    this.statusForm.reset({
      isActive: client.isActive ?? true,
      reason: '',
      remarks: '',
    });
    this.showStatusDialog.set(true);
  }

  submitStatusChange(): void {
    if (this.statusForm.invalid) {
      this.statusForm.markAllAsTouched();
      return;
    }

    const client = this.selectedRow();
    if (!client) return;

    this.isSubmittingStatus.set(true);
    const formVal = this.statusForm.getRawValue();

    this.clientService
      .updateStatus(client.id, {
        isActive: formVal.isActive,
        reason: formVal.reason,
        remarks: formVal.remarks || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmittingStatus.set(false);
          this.showStatusDialog.set(false);
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail: this.translationService.translate('common.updatedSuccessfully', 'Status updated successfully'),
          });
          this.loadData();
        },
        error: () => {
          this.isSubmittingStatus.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: this.translationService.translate('common.somethingWentWrong', 'Failed to update status'),
          });
        },
      });
  }

  // ── Logo Upload Flow ────────────────────────────────────────────────────────
  private openLogoDialog(client: ClientItem): void {
    const currentClientId = String(this.sessionStore.clientId() ?? '');
    const clientEntityId = String(client.clientId ?? client.id);

    if (currentClientId !== clientEntityId) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'errorMessages.clientOwnershipMismatch',
          'You can only upload a logo for your own active client company.',
        ),
      });
      return;
    }

    this.selectedLogoFile.set(null);
    this.showLogoDialog.set(true);
  }

  onLogoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.size > 2000000) {
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate('errorMessages.fileTooLarge', 'File size exceeds maximum limit of 2MB'),
        });
        input.value = '';
        this.selectedLogoFile.set(null);
        return;
      }
      this.selectedLogoFile.set(file);
    }
  }

  submitLogoUpload(): void {
    const file = this.selectedLogoFile();
    const client = this.selectedRow();
    if (!file || !client) return;

    this.isSubmittingLogo.set(true);

    this.clientService
      .uploadLogo(client.id, file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmittingLogo.set(false);
          this.showLogoDialog.set(false);
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail: this.translationService.translate('dialogs.logoUploadSuccess', 'Client logo uploaded successfully'),
          });
          this.loadData();
        },
        error: () => {
          this.isSubmittingLogo.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: this.translationService.translate('common.somethingWentWrong', 'Failed to upload logo'),
          });
        },
      });
  }

  // ── Menu Access Dialog Flow (Role Menu Mapping) ─────────────────────────────
  openMenuAccessDialog(selected?: ClientItem | null): void {
    const client = selected ?? this.selectedRow();
    if (!client) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'dialogs.menuAccessSelectOneClient',
          'Please select exactly one client to configure Menu Access.',
        ),
      });
      return;
    }

    this.selectedRow.set(client);
    this.showMenuAccessDialog.set(true);
  }

  onMenuAccessConfirm(payload: RoleMenuMappingPayload): void {
    this.isSubmittingMenuAccess.set(true);

    this.roleMenuMappingService
      .saveRoleComponentMap(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSubmittingMenuAccess.set(false);
          this.showMenuAccessDialog.set(false);
          const successMsg =
            res?.message ||
            this.translationService.translate(
              'dialogs.roleMenuMappingSaveSuccess',
              'Role menu mapping saved successfully',
            );
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail: successMsg,
          });
          this.loadData();
        },
        error: (err) => {
          this.isSubmittingMenuAccess.set(false);
          const errMsg =
            err?.error?.message ||
            this.translationService.translate(
              'errorMessages.errorSavingRoleComponentMap',
              'Error saving role component map.',
            );
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: errMsg,
          });
        },
      });
  }

  onMenuAccessCancel(): void {
    if (this.isSubmittingMenuAccess()) {
      return;
    }
    this.showMenuAccessDialog.set(false);
    this.selectedRow.set(null);
  }
}
