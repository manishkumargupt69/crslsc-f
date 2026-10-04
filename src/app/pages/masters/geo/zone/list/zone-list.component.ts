import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ColDef } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  MasterListComponent,
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { RoleManagementService } from '@/core/services/role-management.service';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { TranslationService, TranslatePipe } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { GeoMastersService } from '../../../geo-masters.service';

@Component({
  selector: 'app-zone-list',
  standalone: true,
  imports: [CommonModule, MasterListComponent, TranslatePipe],
  templateUrl: './zone-list.component.html',
  styleUrl: './zone-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ConfirmationService],
})
export class ZoneListComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly translationService = inject(TranslationService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tableData = signal<any[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');

  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  readonly columnDefs = signal<ColDef[]>([
    {
      headerName: this.translationService.translate('label.zoneCode', 'Zone Code'),
      field: 'code',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 120,
    },
    {
      headerName: this.translationService.translate('label.zoneName', 'Zone Name'),
      field: 'name',
      sortable: true,
      filter: true,
      flex: 1.5,
      minWidth: 160,
    },
    {
      headerName: this.translationService.translate('label.zoneType', 'Zone Type'),
      field: 'type.codeValue',
      valueGetter: (params) => params.data?.type?.codeValue || params.data?.typeName || params.data?.typeId || '',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.geoType', 'Geo Type'),
      field: 'geoType',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.createdAt', 'Created At'),
      field: 'createdAt',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 140,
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
    const perms = this.roleManagementService.getPermissionsForComponent('operation', 'zone');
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
      include: {
        type: true,
        geo: true,
      },
    };

    this.geoMastersService
      .search('zone', payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const count = body?.totalRecords ?? body?.total ?? rows.length;
          this.tableData.set(rows);
          this.totalRecords.set(count);
          this.loading.set(false);
        },
        error: () => {
          this.tableData.set([]);
          this.totalRecords.set(0);
          this.loading.set(false);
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

  onAdd(): void {
    const returnUrl = ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.LIST;
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.FORM], {
      state: {
        info: {
          returnUrl,
          initialValue: {},
          mode: 'add',
        },
      },
    });
  }

  onEdit(selected: any): void {
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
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

    const returnUrl = ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.LIST;
    const formUrl = `${ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.FORM}/${selected.id}`;
    this.router.navigate([formUrl], {
      state: {
        info: {
          id: selected.id,
          returnUrl,
          initialValue: selected,
          mode: 'edit',
        },
      },
    });
  }

  onView(selected: any): void {
    const returnUrl = ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.LIST;
    const formUrl = `${ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.FORM}/${selected.id}`;
    this.router.navigate([formUrl], {
      state: {
        info: {
          id: selected.id,
          returnUrl,
          initialValue: selected,
          viewOnly: true,
          mode: 'view',
        },
      },
    });
  }

  onRowAction(event: RowActionClickEvent): void {
    switch (event.action) {
      case 'view':
        this.onView(event.data);
        break;
      case 'edit':
        this.onEdit(event.data);
        break;
      case 'delete':
        this.confirmDelete([(event.data as any)?.id]);
        break;
    }
  }

  onDelete(row: any): void {
    const items = Array.isArray(row) ? row : row ? [row] : [];
    if (items.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('dialogs.details', 'No rows selected'),
      });
      return;
    }
    const ids = items.map((r: any) => r.id).filter(Boolean);
    this.confirmDelete(ids);
  }

  private confirmDelete(ids: string[]): void {
    this.confirmationService.confirm({
      message: this.translationService.translate(
        'dialogs.confirmDeleteMessage',
        'Are you sure you want to delete this record? This action cannot be undone.',
      ),
      header: this.translationService.translate('dialogs.confirmDeleteTitle', 'Confirm Delete'),
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: this.translationService.translate('buttons.delete', 'Delete'),
      rejectLabel: this.translationService.translate('buttons.cancel', 'Cancel'),
      accept: () => {
        this.loading.set(true);
        this.geoMastersService
          .delete('zone', ids)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res: any) => {
              const msg = res?.message || this.translationService.translate('common.deletedSuccessfully', 'Deleted successfully');
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: msg,
              });
              this.loadData();
            },
            error: (err: any) => {
              this.loading.set(false);
              const errDetail = err?.error?.message || this.translationService.translate('errorMessages.serverError', 'Error occurred');
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail: errDetail,
              });
            },
          });
      },
    });
  }
}
