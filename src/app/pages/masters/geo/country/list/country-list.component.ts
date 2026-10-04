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
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { GeoMastersService } from '@pages/masters/geo-masters.service';

@Component({
  selector: 'app-country-list',
  standalone: true,
  imports: [MasterListComponent, TranslatePipe],
  templateUrl: './country-list.component.html',
  styleUrl: './country-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryListComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rowData = signal<any[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRow = signal<any | null>(null);

  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  readonly columnDefs = signal<ColDef[]>([
    {
      headerName: this.translationService.translate('label.code', 'Code'),
      field: 'code',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 100,
    },
    {
      headerName: this.translationService.translate('label.countryName', 'Country Name'),
      field: 'name',
      sortable: true,
      filter: true,
      flex: 1.5,
      minWidth: 160,
    },
    {
      headerName: this.translationService.translate('label.currency', 'Currency'),
      field: 'currency',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 110,
    },
    {
      headerName: this.translationService.translate('label.callingCode', 'Calling Code'),
      field: 'callingCode',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 120,
    },
    {
      headerName: this.translationService.translate('label.maxMobileLength', 'Max Mobile Length'),
      field: 'maxMobileLength',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 140,
    },
    {
      headerName: this.translationService.translate('label.continent', 'Continent'),
      field: 'continent',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.timezone', 'Timezone'),
      field: 'timezone',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 140,
    },
    {
      headerName: this.translationService.translate('label.createdAt', 'Created At'),
      field: 'createdAt',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 130,
    },
  ]);

  readonly rowActions = signal<RowActionConfig[]>([
    {
      action: 'view',
      label: 'buttons.view',
      icon: 'pi pi-eye',
      tooltip: 'tooltips.view',
    },
    {
      action: 'edit',
      label: 'buttons.edit',
      icon: 'pi pi-pencil',
      tooltip: 'tooltips.edit',
    },
    {
      action: 'delete',
      label: 'buttons.delete',
      icon: 'pi pi-trash',
      severity: 'danger',
      tooltip: 'tooltips.delete',
    },
  ]);

  ngOnInit(): void {
    const perms = this.roleManagementService.getPermissionsForComponent('operation', 'country');
    this.permissions.set(perms);
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    const payload = {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: this.currentSearch() ? { name: this.currentSearch() } : {},
      sort: { createdAt: 'desc' },
    };

    this.geoMastersService
      .search('country', payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.loading.set(false);
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.items)
              ? body.items
              : Array.isArray(body)
                ? body
                : [];
          const total = body?.totalRecords ?? body?.total ?? items.length;
          this.rowData.set(items);
          this.totalRecords.set(total);
        },
        error: () => {
          this.loading.set(false);
          this.rowData.set([]);
          this.totalRecords.set(0);
        },
      });
  }

  onSearch(term: string): void {
    this.currentSearch.set(term);
    this.currentPage.set(1);
    this.loadData();
  }

  onPageChange(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page);
    this.pageSize.set(event.rows);
    this.loadData();
  }

  onRefresh(): void {
    this.loadData();
  }

  onRowClick(row: any): void {
    this.selectedRow.set(row);
  }

  onSelectionChange(rows: any[]): void {
    this.selectedRow.set(rows[0] ?? null);
  }

  onAdd(): void {
    if (!this.permissions().write) return;
    void this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GEO.COUNTRY.FORM, {
      state: {
        info: {
          mode: 'add',
          initialValue: {},
          returnUrl: this.router.url,
        },
      },
    });
  }

  onView(row: any): void {
    const item = row ?? this.selectedRow();
    if (!item) return;
    const id = item.id || item.code;
    void this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GEO.COUNTRY.VIEW(id), {
      state: {
        info: {
          id,
          mode: 'view',
          initialValue: item,
          returnUrl: this.router.url,
          viewOnly: true,
        },
      },
    });
  }

  onEdit(row: any): void {
    if (!this.permissions().write) return;
    const item = row ?? this.selectedRow();
    if (!item) return;

    if (!this.commonFunctionService.canEditByClientId(item.clientId)) {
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

    const id = item.id || item.code;
    void this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GEO.COUNTRY.EDIT(id), {
      state: {
        info: {
          id,
          mode: 'edit',
          initialValue: item,
          returnUrl: this.router.url,
        },
      },
    });
  }

  onDelete(row: any): void {
    if (!this.permissions().delete) return;
    const items = Array.isArray(row) ? row : row ? [row] : this.selectedRow() ? [this.selectedRow()] : [];
    if (items.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.required', 'Please select a row to delete'),
      });
      return;
    }

    const ids = items.map((i) => i.id || i.code).filter(Boolean);
    const displayName = items.map((i) => i.name || i.code).join(', ');

    this.confirmationService.confirm({
      message: `${this.translationService.translate('dialogs.confirmDeleteMessage')} (${displayName})?`,
      header: this.translationService.translate('dialogs.confirmDeleteTitle'),
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: this.translationService.translate('buttons.delete'),
      rejectLabel: this.translationService.translate('buttons.cancel'),
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.geoMastersService
          .delete('country', ids)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res: any) => {
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: res?.message || this.translationService.translate('common.deletedSuccessfully'),
              });
              this.loadData();
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail: err?.error?.message || this.translationService.translate('common.somethingWentWrong'),
              });
            },
          });
      },
    });
  }

  onRowAction(event: RowActionClickEvent<any>): void {
    if (event.action === 'view') {
      this.onView(event.data);
    } else if (event.action === 'edit') {
      this.onEdit(event.data);
    } else if (event.action === 'delete') {
      this.onDelete(event.data);
    }
  }
}
