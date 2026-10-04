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
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { EmployeeItem, EmployeeQueryFilter } from '../employee.models';
import { EmployeeService } from '../employee.service';

/**
 * Employee Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Standardized List View reusing <app-master-list> with stable tableKey="EMPLOYEE".
 * - TMS parity: showDelete = false (Employee Delete not exposed).
 * - Client Ownership: CommonFunctionService.canEditByClientId check enforced on Edit.
 */
@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TranslatePipe],
  templateUrl: './employee-list.component.html',
  styleUrl: './employee-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeListComponent implements OnInit {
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

  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: false,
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
      'config',
      'employee',
    );
    this.permissions.set({
      read: perms.read,
      write: perms.write,
      delete: false, // TMS Explicitly hardcodes showDelete = false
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

  onAdd(): void {
    void this.router.navigate(['/masters/employee/form'], {
      state: {
        info: {
          master: 'employee',
          initialValue: {},
          returnUrl: '/masters/employee',
        },
      },
    });
  }

  onView(row: EmployeeItem): void {
    void this.router.navigate(['/masters/employee/form', row.id], {
      queryParams: { mode: 'view' },
      state: {
        info: {
          master: 'employee',
          initialValue: row,
          returnUrl: '/masters/employee',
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

    void this.router.navigate(['/masters/employee/form', row.id], {
      state: {
        info: {
          master: 'employee',
          initialValue: row,
          returnUrl: '/masters/employee',
        },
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
    }
  }
}
