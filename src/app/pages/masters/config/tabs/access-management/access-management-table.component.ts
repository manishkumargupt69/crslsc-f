import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject, takeUntil } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { RoleManagementService } from '@/core/services/role-management.service';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { MasterListComponent } from '@/shared/components/master-list/master-list.component';
import { MasterListToolbarAction } from '@/shared/components/master-list/master-list.models';
import { ConfigService } from '../../services/config.service';

interface TableEntry {
  id: string;
  tableName: string;
  roleId?: string;
  roleName: string;
  settings?: any[];
  clientId?: number | null;
  Role?: {
    id?: string;
    roleName?: string;
    clientId?: number | null;
    admin?: boolean;
  };
}

@Component({
  selector: 'app-access-management-table',
  standalone: true,
  imports: [CommonModule, MasterListComponent],
  templateUrl: './access-management-table.component.html',
  styleUrls: ['./access-management-table.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessManagementTableComponent implements OnInit, OnDestroy {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly configService = inject(ConfigService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  rowData: TableEntry[] = [];
  totalItems = 0;
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  show1Button = true;
  moduleName = '';
  componentName = '';
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };

  customActions: MasterListToolbarAction[] = [
    {
      id: 'tableSetting',
      label: 'Table Setting',
      icon: 'pi pi-table',
      severity: 'secondary',
      tooltip: 'Table Setting',
    },
  ];

  onCustomActionClick(event: { action: MasterListToolbarAction; row: any }): void {
    if (event.action.id === 'tableSetting') {
      this.openTableSettingForm();
    }
  }

  columnDefs = [
    { field: 'roleName', headerName: 'Role Name', sortable: true, filter: true, width: 220 },
    { field: 'tableName', headerName: 'Table Name', sortable: true, filter: true, width: 200 },
  ];

  defaultColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true,
    },
  };

  exportFn = (payload: any) => this.configService.searchTableSettings(payload);

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'Master';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });

    this.setToolbarPermissions();
    this.getData(this.lastPayload);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  setToolbarPermissions(): void {
    const perms = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = perms.read;
    this.showAdd = perms.write;
    this.showEdit = perms.write;
    this.showDelete = perms.delete;
    this.show1Button = perms.write;
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  getData(payload: any): void {
    const apiPayload = {
      page: payload.page,
      limit: payload.limit,
      ...(payload.search ? { search: { name: payload.search } } : {}),
      ...(payload.sortBy ? { sortBy: payload.sortBy } : {}),
      ...(payload.sortOrder ? { sortOrder: payload.sortOrder } : {}),
      ...(payload.filters ? { filters: payload.filters } : {}),
    };

    this.configService
      .searchTableSettings(apiPayload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          const data = response?.data?.data || [];
          this.rowData = data.map((entry: any) => ({
            ...entry,
            id: entry.id,
            roleId: entry.roleId || entry.Role?.id,
            roleName: entry.Role?.roleName,
            tableName: entry.tableName,
          }));
          this.totalItems = response?.data?.totalRecords || data.length;
          this.cdr.markForCheck();
        },
        error: () => {
          this.rowData = [];
          this.totalItems = 0;
          this.cdr.markForCheck();
        },
      });
  }

  onPageChange(event: any): void {
    this.lastPayload.page = event.page;
    this.lastPayload.limit = event.pageSize;
    this.getData(this.lastPayload);
  }

  onSearch(term: string): void {
    this.lastPayload.search = term;
    this.lastPayload.page = 1;
    this.getData(this.lastPayload);
  }

  onRefresh(): void {
    this.getData(this.lastPayload);
  }

  addData(): void {
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.ACCESS_MANAGEMENT_FORM], {
      info: {
        master: 'accessManagement',
        initialValue: {},
        returnUrl: this.router.url,
      },
    });
  }

  editData(row: any): void {
    if (!row) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a row to edit.',
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.ACCESS_MANAGEMENT_FORM], {
      info: {
        master: 'accessManagement',
        initialValue: selected,
        returnUrl: this.router.url,
      },
    });
  }

  openTableSettingForm(): void {
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.TABLE_SETTINGS.FORM]);
  }
}
