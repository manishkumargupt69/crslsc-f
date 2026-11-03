import { Component, ViewEncapsulation, inject, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { QuickFilterOption, QuickFilterComponent } from '@/shared/components/quick-filter/quick-filter.component';
import { TicketGridComponent } from '@/shared/components/ticket-grid/ticket-grid.component';
import { TicketService } from '../ticket.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { SupportTicketService } from '@/pages/masterData/supportTicket/support-ticket.service';

@Component({
  selector: 'app-my-ticket',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, DialogModule, CommonModule, ButtonModule, QuickFilterComponent, TableModule, TicketGridComponent],
  templateUrl: './my-ticket.component.html',
  styleUrl: './my-ticket.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class MyTicketComponent implements OnDestroy {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private ticketService = inject(TicketService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private supportTicketService = inject(SupportTicketService);
  private destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  activeStatusFilter: string | null = null;
  statusFilterOptions: QuickFilterOption[] = [{ label: this.t('label.all', 'All'), value: null }];
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  showChatButton = false;
  showChatDialog = false;
  chatMessages: any[] = [];
  chatLoading = false;
  private readonly VIEW_MODE_KEY = 'MY-TICKET::view-mode';
  viewMode = signal<'list' | 'grid'>((sessionStorage.getItem('MY-TICKET::view-mode') as 'list' | 'grid') || 'list');

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.ticketService.getMyTickets(finalPayload);
  };

  buildPayload(extra: any = {}) {
    const filters = { ...((extra as any).filters || {}) };
    if (this.activeStatusFilter) {
      filters.statusId = { equals: this.activeStatusFilter };
    }

    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      ...(Object.keys(filters).length ? { filters } : {}),
      include: {
        "attachments": true,
        "application": {
          "select": {
            "applicationName": true
          }
        },
        "process": {
          "select": {
            "nameCode": true
          }
        },
        "subProcess": {
          "select": {
            "nameCode": true
          }
        },
        "reportedBy": {
          "select": {
            "nameCode": true
          }
        },
        "resolvedBy": {
          "select": {
            "nameCode": true
          }
        },
        "assignedTo": {
          "select": {
            "nameCode": true
          }
        },
        "severity": {
          "select": {
            "codeValue": true
          }
        },
        "priority": {
          "select": {
            "codeValue": true
          }
        },
        "status": {
          "select": {
            "codeValue": true
          }
        },
        "appEnvironment": {
          "select": {
            "codeValue": true
          }
        },
        "department": {
          "select": {
            "nameCode": true
          }
        },
        "problemType": {
          "select": {
            "name": true
          }
        },
        // "history": {
        //   "orderBy": {
        //     "changedAt": "desc"
        //   },
        //   "include": {
        //     "changedByUser": {
        //       "select": {
        //         "nameCode": true
        //       }
        //     }
        //   }
        // }
      }
    };
  }

  updateView(value: 'list' | 'grid') {
    this.viewMode.set(value);
    sessionStorage.setItem(this.VIEW_MODE_KEY, value);
  }

  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onStatusFilterChange(statusId: any): void {
    this.activeStatusFilter = statusId;
    this.lastPayload = { ...this.lastPayload, page: 1 };
    this.getData(this.lastPayload);
  }

  private buildFilterOptionsFromStatusSummary(byStatus: any[], total: number): void {
    this.statusFilterOptions = [
      { label: `${this.t('label.all', 'All')} (${total})`, value: null },
      ...byStatus.map((s: any) => ({ label: `${s.statusName} (${s.count})`, value: s.statusId }))
    ];
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showChatButton = permissions.includes('read');
  }

  getData(payload: any) {
    this.ticketService.getMyTickets(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;

      if (this.activeStatusFilter === null && this.statusFilterOptions.length <= 1) {
        const byStatus = response?.data?.statusSummary?.byStatus || [];
        const total = response?.data?.statusSummary?.total || 0;
        if (byStatus.length > 0) {
          this.buildFilterOptionsFromStatusSummary(byStatus, total);
        }
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.ticketService.getMyTickets(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (selected?.id) {
      try {
        sessionStorage.setItem('ticket_grid_selected_id_my', selected.id);
        sessionStorage.setItem('ticket_grid_selected_id_last', selected.id);
      } catch { }
    }
    this.router.navigate(['/operations/ticket/support-ticket/support-ticket-form'], {
      state: {
        row: selected,
        viewOnly: true,
        returnUrl: this.router.url
      }
    });
  }

  openChatDialog(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected?.id) {
      return;
    }
    this.chatMessages = [];
    this.chatLoading = true;
    this.showChatDialog = true;

    this.ticketService.getTicketChat(selected.id).subscribe({
      next: (res: any) => {
        this.chatMessages = res?.data || [];
        this.chatLoading = false;
      },
      error: () => {
        this.chatLoading = false;
      }
    });
  }

  closeChatDialog(): void {
    this.showChatDialog = false;
    this.chatMessages = [];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}