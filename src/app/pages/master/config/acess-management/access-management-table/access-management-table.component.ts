import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ConfigService } from '../../config.service';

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
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './access-management-table.component.html',
  styleUrls: ['./access-management-table.component.scss'],
  encapsulation: ViewEncapsulation.None
})

export class AccessManagementTableComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private geoService = inject(ConfigService);
  private formEvents = inject(MasterFormEventsService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();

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

  // Fixed column definitions for only 'Role Name' and 'Table Name'
  columnDefs = [
    { field: 'roleName', headerName: 'Role Name', sortable: true, filter: true, width: 220 },
    { field: 'tableName', headerName: 'Table Name', sortable: true, filter: true, width: 200 }
  ];

  defaultColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true,
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => this.geoService.searchTableSettings(payload);

  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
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
  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.show1Button = permissions.includes('write');
  }


  getData(payload: any) {
    const apiPayload = {
      page: payload.page,
      limit: payload.limit,
      ...(payload.search ? { search: { name: payload.search } } : {}),
      ...(payload.sortBy ? { sortBy: payload.sortBy } : {}),
      ...(payload.sortOrder ? { sortOrder: payload.sortOrder } : {}),
      ...(payload.filters ? { filters: payload.filters } : {})

    };

    this.geoService.searchTableSettings(apiPayload).subscribe(response => {
      const data = response?.data?.data || [];
      this.rowData = data.map((entry: any) => ({
        ...entry,
        id: entry.id,
        roleId: entry.roleId || entry.Role?.id,
        roleName: entry.Role?.roleName,
        tableName: entry.tableName,
      }));
      this.totalItems = response?.data?.totalRecords || data.length;
    });
  }


  addData() {
    this.router.navigate(['/master/config/access-management-table/access-management-table-form'], {
      info: {
        master: 'accessManagement',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }

    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/master/config/access-management-table/access-management-table-form'], {
      info: {
        master: 'accessManagement',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  openTableSettingForm() {
    this.router.navigate(['/masterData/global/table-setting-form']);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}




