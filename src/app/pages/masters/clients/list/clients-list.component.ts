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
import { ClientItem, ClientQueryFilter } from '@pages/masters/clients/clients.models';
import { ClientService } from '@pages/masters/clients/clients.service';

/**
 * Client Master List Screen.
 * Fulfills:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with tableKey="CLIENT-MASTER".
 * - AGENTS.md Rule 7: Unified Form Routing.
 */
@Component({
  selector: 'app-clients-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, TranslatePipe],
  templateUrl: './clients-list.component.html',
  styleUrl: './clients-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsListComponent implements OnInit {
  private readonly clientService = inject(ClientService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rowData = signal<ClientItem[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(10);
  readonly currentSearch = signal<string>('');

  readonly columnDefs: ColDef[] = [
    {
      field: 'clientCode',
      headerName: 'Code',
      width: 160,
      sortable: true,
      filter: true,
    },
    {
      field: 'clientName',
      headerName: 'Client Name',
      minWidth: 220,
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
      field: 'phone',
      headerName: 'Phone Number',
      width: 160,
      sortable: true,
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 130,
      sortable: true,
      cellRenderer: (params: ICellRendererParams<ClientItem>) => {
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
      permission: 'CLIENT_EDIT',
    },
    {
      action: 'delete',
      icon: 'pi pi-trash',
      tooltip: 'common.delete',
      severity: 'danger',
      permission: 'CLIENT_DELETE',
    },
  ];

  ngOnInit(): void {
    this.loadData();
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
            summary: this.translationService.t('dialogs.errorTitle', 'Error'),
            detail: this.translationService.t(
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

  onAdd(): void {
    void this.router.navigate(['/masters/clients/form'], {
      state: {
        mode: 'add',
        returnUrl: '/masters/clients',
        initialValue: null,
      },
    });
  }

  onRowActionClick(event: RowActionClickEvent): void {
    const item = event.data as ClientItem;
    if (!item) return;

    switch (event.action) {
      case 'view':
        void this.router.navigate(['/masters/clients/form'], {
          state: {
            mode: 'view',
            returnUrl: '/masters/clients',
            initialValue: item,
            viewOnly: true,
            id: item.id,
          },
        });
        break;

      case 'edit':
        void this.router.navigate(['/masters/clients/form'], {
          state: {
            mode: 'edit',
            returnUrl: '/masters/clients',
            initialValue: item,
            id: item.id,
          },
        });
        break;

      case 'delete':
        this.confirmDelete(item);
        break;
    }
  }

  private confirmDelete(item: ClientItem): void {
    this.confirmationService.confirm({
      header: this.translationService.t('dialogs.confirmDeleteTitle', 'Confirm Delete'),
      message: this.translationService.t(
        'dialogs.confirmDeleteMessage',
        'Are you sure you want to delete this record? This action cannot be undone.',
      ),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: {
        severity: 'danger',
        label: this.translationService.t('common.delete', 'Delete'),
      },
      rejectButtonProps: {
        severity: 'secondary',
        label: this.translationService.t('common.cancel', 'Cancel'),
      },
      accept: () => {
        this.clientService
          .deleteClient(item.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.t('dialogs.successTitle', 'Success'),
                detail: this.translationService.t(
                  'common.deletedSuccessfully',
                  'Client deleted successfully',
                ),
              });
              this.loadData();
            },
            error: () => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.t('dialogs.errorTitle', 'Error'),
                detail: this.translationService.t(
                  'common.somethingWentWrong',
                  'Failed to delete client',
                ),
              });
            },
          });
      },
    });
  }
}
