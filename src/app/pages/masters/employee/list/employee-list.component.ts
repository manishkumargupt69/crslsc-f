import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  MasterListToolbarAction,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { EmployeeItem, EmployeeQueryFilter } from '../employee.models';
import { EmployeeService } from '../employee.service';

/**
 * Employee Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Standardized List View reusing <app-master-list> with stable tableKey="EMPLOYEE".
 * - TMS parity: showDelete = false (Employee Delete not exposed; Activate/Deactivate supported instead).
 * - Client Ownership: CommonFunctionService.canEditByClientId check enforced on Edit.
 * - Status activation/deactivation via PUT employee/active-inactive-employee/:id with required reason & optional remark.
 */
@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MasterListComponent,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    TranslatePipe,
  ],
  templateUrl: './employee-list.component.html',
  styleUrl: './employee-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeListComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly employeeService = inject(EmployeeService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rowData = signal<EmployeeItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');

  readonly selectedRow = signal<EmployeeItem | null>(null);
  readonly selectedRowForStatus = signal<EmployeeItem | null>(null);
  readonly showStatusDialog = signal<boolean>(false);
  readonly isSubmittingStatus = signal<boolean>(false);

  statusForm!: FormGroup;

  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: false,
  });

  readonly customActions = computed<MasterListToolbarAction[]>(() => {
    if (!this.permissions().write) return [];
    const sel = this.selectedRow();
    const isCurrentActive = sel ? this.normalizeIsActive(sel.isActive) : true;
    return [
      {
        id: 'toggleStatus',
        label: sel
          ? (isCurrentActive ? 'buttons.deactivate' : 'buttons.activate')
          : 'label.changeStatus',
        icon: sel
          ? (isCurrentActive ? 'pi pi-ban' : 'pi pi-check-circle')
          : 'pi pi-sync',
        tooltip: sel
          ? (isCurrentActive ? 'buttons.deactivate' : 'buttons.activate')
          : 'label.changeStatus',
        severity: sel ? (isCurrentActive ? 'warn' : 'success') : 'secondary',
      },
    ];
  });

  readonly columnDefs: ColDef[] = [
    {
      field: 'employeeCode',
      headerName: this.translationService.translate('label.employeeCode', 'Employee Code'),
      minWidth: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'fullName',
      headerName: this.translationService.translate('label.fullName', 'Full Name'),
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
      field: 'phoneNumber',
      headerName: this.translationService.translate('label.phoneNumber', 'Phone / Mobile'),
      minWidth: 140,
      sortable: true,
    },
    {
      field: 'department',
      headerName: this.translationService.translate('label.department', 'Department'),
      valueGetter: (params) =>
        params.data?.department?.nameCode || params.data?.departmentName || '',
      minWidth: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'role',
      headerName: this.translationService.translate('label.role', 'Role'),
      valueGetter: (params) =>
        params.data?.role?.nameCode || params.data?.roleName || '',
      minWidth: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'designation',
      headerName: this.translationService.translate('label.designation', 'Designation'),
      valueGetter: (params) =>
        params.data?.designation?.codeValue || params.data?.designationName || '',
      minWidth: 140,
      sortable: true,
      filter: true,
    },
    {
      field: 'isActive',
      headerName: this.translationService.translate('label.status', 'Status'),
      width: 120,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<EmployeeItem>) => {
        const isActive = this.normalizeIsActive(params.value);
        const label = isActive
          ? this.translationService.translate('common.active', 'Active')
          : this.translationService.translate('common.inactive', 'Inactive');
        const cssClass = isActive ? 'status-active' : 'status-inactive';
        return `<span class="status-badge ${cssClass}">${label}</span>`;
      },
    },
  ];

  readonly rowActions = computed<RowActionConfig[]>(() => {
    const actions: RowActionConfig[] = [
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
    if (this.permissions().write) {
      actions.push({
        action: 'toggleStatus',
        icon: 'pi pi-power-off',
        tooltip: 'label.changeStatus',
        severity: 'warn',
      });
    }
    return actions;
  });

  ngOnInit(): void {
    this.statusForm = this.fb.group({
      reason: ['', [Validators.required, Validators.maxLength(200)]],
      remark: ['', [Validators.maxLength(300)]],
    });

    this.resolvePermissions();
    this.loadData();
  }

  normalizeIsActive(val: any): boolean {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val.trim().toLowerCase() === 'true';
    return false;
  }

  private resolvePermissions(): void {
    const perms = this.roleManagementService.getPermissionsForComponent(
      'config',
      'employee',
    );
    this.permissions.set({
      read: perms.read,
      write: perms.write,
      delete: false, // TMS Explicitly hardcodes showDelete = false; Employee master does not expose delete
    });
  }

  loadData(): void {
    this.loading.set(true);

    const filter: EmployeeQueryFilter = {
      search: this.currentSearch() || undefined,
      page: this.currentPage(),
      pageSize: this.pageSize(),
    };

    this.employeeService
      .getEmployees(filter)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.rowData.set(res.items);
          this.totalRecords.set(res.totalRecords);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          console.error('[EmployeeList] Failed to load employees:', err);
          const detail =
            err?.error?.message ||
            err?.message ||
            this.translationService.translate(
              'common.somethingWentWrong',
              'Failed to load employees',
            );
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail,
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

  onRowClick(row: EmployeeItem): void {
    this.selectedRow.set(row);
  }

  onSelectionChange(rows: EmployeeItem[]): void {
    this.selectedRow.set(rows && rows.length > 0 ? rows[0] : null);
  }

  onAdd(): void {
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.FORM], {
      state: {
        info: {
          master: 'employee',
          initialValue: {},
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
        },
      },
    });
  }

  onView(row: EmployeeItem): void {
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.FORM, row.id], {
      queryParams: { mode: 'view' },
      state: {
        info: {
          master: 'employee',
          initialValue: row,
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
          viewOnly: true,
        },
      },
    });
  }

  onEdit(row: EmployeeItem): void {
    // Client ownership check per TMS commonFunctionService.canEditByClientId
    if (!this.commonFunctionService.canEditByClientId(row.clientId)) {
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

    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.FORM, row.id], {
      state: {
        info: {
          master: 'employee',
          initialValue: row,
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
        },
      },
    });
  }

  onCustomActionClick(event: { action: MasterListToolbarAction; row: any } | string): void {
    const actionId = typeof event === 'string' ? event : event?.action?.id;
    if (actionId !== 'toggleStatus') return;

    const row = typeof event === 'object' && event?.row ? event.row : this.selectedRow();
    if (!row) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Selection Required'),
        detail: this.translationService.translate(
          'errorMessages.selectRowToChangeStatus',
          'Please select an employee from the table first',
        ),
      });
      return;
    }
    this.openToggleStatusDialog(row);
  }

  openToggleStatusDialog(employee: EmployeeItem): void {
    this.selectedRowForStatus.set(employee);
    this.statusForm.reset({
      reason: '',
      remark: '',
    });
    this.showStatusDialog.set(true);
  }

  closeStatusDialog(): void {
    if (this.isSubmittingStatus()) return;
    this.showStatusDialog.set(false);
    this.selectedRowForStatus.set(null);
    this.statusForm.reset();
  }

  submitToggleStatus(): void {
    if (this.statusForm.invalid) {
      this.statusForm.markAllAsTouched();
      return;
    }

    const employee = this.selectedRowForStatus();
    if (!employee?.id) {
      return;
    }

    const isCurrentActive = this.normalizeIsActive(employee.isActive);
    const newStatus = !isCurrentActive;
    const reason = (this.statusForm.get('reason')?.value || '').trim();
    const remark = (this.statusForm.get('remark')?.value || '').trim();

    this.isSubmittingStatus.set(true);

    this.employeeService
      .activeInactiveEmployee(employee.id, {
        isActive: newStatus,
        reason,
        ...(remark ? { remark } : {}),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSubmittingStatus.set(false);
          this.showStatusDialog.set(false);
          this.selectedRowForStatus.set(null);
          this.selectedRow.set(null);
          this.statusForm.reset();

          const detail =
            res?.message ||
            this.translationService.translate(
              'dialogs.employeeStatusUpdated',
              `Employee ${newStatus ? 'activated' : 'deactivated'} successfully`,
            );

          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail,
          });

          this.loadData();
        },
        error: (err) => {
          this.isSubmittingStatus.set(false);
          const detail =
            err?.error?.message ||
            err?.message ||
            this.translationService.translate(
              'common.somethingWentWrong',
              'Failed to update employee status',
            );

          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail,
          });
        },
      });
  }

  onRowActionClick(event: RowActionClickEvent): void {
    const item = event.data as EmployeeItem;
    if (!item) return;

    if (event.action === 'view') {
      this.onView(item);
    } else if (event.action === 'edit') {
      this.onEdit(item);
    } else if (event.action === 'toggleStatus') {
      this.openToggleStatusDialog(item);
    }
  }
}
