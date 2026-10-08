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
import { NotificationService, TranslatePipe, TranslationService } from '@/core/i18n';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  MasterListComponent,
  MasterListPaginationEvent,
} from '@/shared/master-list';
import { CompanyItem } from '@pages/masters/company/company.models';
import { CompanyService } from '@pages/masters/company/company.service';

/**
 * Enterprise Company Master List View.
 * Enforces AGENTS.md Rule 7 (Standardized List View using <app-master-list>)
 * and Rule 1 (Signal-First Reactivity, ChangeDetectionStrategy.OnPush).
 */
@Component({
  selector: 'app-company-list',
  standalone: true,
  imports: [
    MasterListComponent,
    TranslatePipe,
  ],
  templateUrl: './company-list.component.html',
  styleUrl: './company-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyListComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly companyService = inject(CompanyService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly notificationService = inject(NotificationService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translationService = inject(TranslationService);

  readonly rowData = signal<CompanyItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly selectedRow = signal<CompanyItem | null>(null);

  readonly columnDefs = signal<ColDef[]>([
    { field: 'name', headerName: 'Company Name', minWidth: 200, flex: 1 },
    { field: 'legalName', headerName: 'Legal Name', minWidth: 180 },
    { field: 'phone', headerName: 'Phone', minWidth: 140 },
    { field: 'email', headerName: 'Email', minWidth: 180 },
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
    { field: 'panNo', headerName: 'PAN No', minWidth: 130 },
    { field: 'CIN', headerName: 'CIN', minWidth: 150 },
    { field: 'isActive', headerName: 'Status', minWidth: 100 },
  ]);

  private currentPage = 1;
  private currentLimit = 25;
  private currentSearch = '';
  private currentSortBy = 'createdAt';
  private currentSortOrder = 'desc';

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);

    const payload = {
      page: this.currentPage,
      limit: this.currentLimit,
      search: this.currentSearch,
      sortBy: this.currentSortBy,
      sortOrder: this.currentSortOrder,
    };

    this.companyService
      .getCompanies(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          const data = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          this.rowData.set(data);
          this.totalRecords.set(res?.data?.totalRecords ?? data.length);
        },
        error: () => {
          this.loading.set(false);
          this.notificationService.error('common.somethingWentWrong', {
            fallback: 'Failed to load company records.',
          });
        },
      });
  }

  onSearch(query: string): void {
    this.currentSearch = query.trim();
    this.currentPage = 1;
    this.loadData();
  }

  onPageChange(event: MasterListPaginationEvent): void {
    this.currentPage = event.page + 1;
    this.currentLimit = event.rows;
    this.loadData();
  }

  onRefresh(): void {
    this.loadData();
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
    void this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.FORM], {
      state: {
        mode: 'add',
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
      },
      info: {
        master: 'company',
        mode: 'add',
        initialValue: {},
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
      },
    } as any);
  }

  onEdit(row?: any): void {
    const target = Array.isArray(row) ? row[0] : (row || this.selectedRow());
    if (!target) {
      this.notificationService.warning('dialogs.selectionRequired', {
        fallback: 'Please select a company to edit.',
      });
      return;
    }

    if (!this.commonFunctionService.canEditByClientId(target.clientId)) {
      this.notificationService.warning('errorMessages.notAllowedToEdit', {
        fallback: 'You are not allowed to edit records of another client.',
      });
      return;
    }

    const id = target.id;
    const navPath = id
      ? [ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.FORM, id]
      : [ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.FORM];

    void this.router.navigate(navPath, {
      state: {
        mode: 'edit',
        id,
        initialValue: target,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
      },
      info: {
        master: 'company',
        mode: 'edit',
        id,
        initialValue: target,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
      },
    } as any);
  }

  onView(row?: any): void {
    const target = Array.isArray(row) ? row[0] : (row || this.selectedRow());
    if (!target) {
      this.notificationService.warning('dialogs.selectionRequired', {
        fallback: 'Please select a company to view.',
      });
      return;
    }
    const id = target.id;
    const navPath = id
      ? [ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.FORM, id]
      : [ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.FORM];

    void this.router.navigate(navPath, {
      queryParams: { mode: 'view' },
      state: {
        mode: 'view',
        id,
        initialValue: target,
        viewOnly: true,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
      },
      info: {
        master: 'company',
        mode: 'view',
        id,
        initialValue: target,
        viewOnly: true,
        returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
      },
    } as any);
  }

  onDelete(row?: any): void {
    const target = Array.isArray(row) ? row[0] : (row || this.selectedRow());
    if (!target?.id) {
      this.notificationService.warning('dialogs.selectionRequired', {
        fallback: 'Please select a company to delete.',
      });
      return;
    }

    const confirmMsg =
      this.translationService.translate(
        'dialogs.deleteConfirmation',
        'Are you sure you want to delete this company?',
      ) || 'Are you sure you want to delete this company?';

    this.confirmationService.confirm({
      header: this.translationService.translate('dialogs.deleteConfirmation', 'Delete Confirmation'),
      message: confirmMsg,
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.companyService
          .deleteCompanies([target.id])
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res) => {
              this.notificationService.success('common.deletedSuccessfully', {
                fallback: res?.message || 'Company deleted successfully.',
              });
              this.selectedRow.set(null);
              this.loadData();
            },
            error: (err) => {
              this.notificationService.error('common.somethingWentWrong', {
                fallback: err?.error?.message || 'Failed to delete company.',
              });
            },
          });
      },
    });
  }
}
