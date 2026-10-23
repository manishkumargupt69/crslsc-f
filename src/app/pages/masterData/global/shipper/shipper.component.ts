import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { GlobalService } from '../global.service';
import { ShipperSearchPayload } from './shipper.model';

@Component({
  selector: 'app-shipper',
  standalone: true,
  providers: [ConfirmationService],
  imports: [CommonModule, MasterListComponent, ConfirmDialogModule],
  templateUrl: './shipper.component.html',
  styleUrl: './shipper.component.scss'
})
export class ShipperComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly utilityService = inject(UtilityService);
  private readonly globalService = inject(GlobalService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly navigationDataService = inject(NavigationDataService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 10, search: '', sortBy: 'createdAt', sortOrder: 'desc' };
  lastSelectedRows: any[] = [];

  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow' as const,
      checkboxes: true,
      headerCheckbox: true
    }
  };

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;

  moduleName = '';
  componentName = '';

  exportFn = (payload: any) => {
    const selectedIds = this.lastSelectedRows.map((r: any) => r?.id).filter(Boolean);
    const extraFilters = selectedIds.length > 0
      ? { filters: { id: { in: selectedIds } } }
      : {};
    const finalPayload = {
      ...this.buildPayload({ ...payload, ...extraFilters }),
      ...(payload?.format ? { format: payload.format } : {})
    };
    return this.globalService.getShipper(finalPayload);
  };

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
      this.setToolbarPermissions();
    });

    this.getData(this.lastPayload);
  }

  get isSuperAdmin(): boolean {
    if (this.commonFunctionService.isCurrentUserSuperAdmin()) {
      return true;
    }
    try {
      const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        return userData?.isSuperAdmin === true || Number(userData?.clientId) === 1000;
      }
    } catch {
      return false;
    }
    return false;
  }

  setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write') && this.isSuperAdmin;
    this.showEdit = permissions.includes('write') && this.isSuperAdmin;
    this.showDelete = permissions.includes('delete') && this.isSuperAdmin;
  }

  buildPayload(extra: any = {}): ShipperSearchPayload {
    const page = extra.page || this.lastPayload.page || 1;
    const limit = extra.limit || this.lastPayload.limit || 10;
    const sortBy = extra.sortBy || this.lastPayload.sortBy || 'createdAt';
    const sortOrder = extra.sortOrder || this.lastPayload.sortOrder || 'desc';

    let searchObj: Record<string, string> | undefined = undefined;
    const rawSearch = extra.search !== undefined ? extra.search : this.lastPayload.search;
    if (rawSearch) {
      if (typeof rawSearch === 'object' && Object.keys(rawSearch).length > 0) {
        searchObj = rawSearch;
      } else if (typeof rawSearch === 'string' && rawSearch.trim()) {
        searchObj = { companyName: rawSearch.trim() };
      }
    }

    const filters = {
      ...(this.lastPayload.filters || {}),
      ...(extra.filters || {})
    };

    const include = {
      shipperType: { select: { id: true, codeValue: true } },
      country: { select: { id: true, name: true, nameCode: true } },
      state: { select: { id: true, name: true, nameCode: true } },
      city: { select: { id: true, name: true } },
      postalCode: { select: { id: true, code: true } },
      domain: { select: { id: true, codeValue: true } },
      service: true,
      subService: true,
      services: {
        include: {
          service: {
            include: {
              serviceName: true
            }
          },
          subServices: {
            include: {
              subService: true
            }
          }
        }
      },
      contacts: {
        include: {
          role: true
        }
      },
      ...(extra.include || {})
    };

    return {
      page,
      limit,
      sortBy,
      sortOrder,
      ...(searchObj ? { search: searchObj } : {}),
      ...(Object.keys(filters).length > 0 ? { filters } : {}),
      include,
      ...extra
    };
  }

  getData(payload: any = this.lastPayload): void {
    this.globalService.getShipper(this.buildPayload(payload)).subscribe({
      next: (response: any) => {
        this.rowData = response?.data?.data || (Array.isArray(response?.data) ? response.data : []);
        this.totalItems = response?.data?.totalRecords || response?.data?.total || this.rowData.length;
      },
      error: () => {
        this.rowData = [];
        this.totalItems = 0;
      }
    });
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onSelectionChange(event: any): void {
    this.lastSelectedRows = Array.isArray(event) ? event : [];
  }

  addData(): void {
    if (!this.isSuperAdmin) {
      this.utilityService.showWarn(
        this.t('errorMessages.onlySuperAdminCanAddOrEditShipper', 'Only Super Admin can add or edit shipper records.')
      );
      return;
    }
    const navData = {
      master: 'shipper',
      initialValue: {},
      row: {},
      returnUrl: this.router.url
    };
    this.navigationDataService.setData(navData);
    this.router.navigate(['/masterData/global/shipper/shipper-form'], {
      info: {
        master: 'shipper',
        initialValue: {},
        returnUrl: this.router.url
      },
      state: navData
    });
  }

  editData(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.pleaseSelectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    if (!this.isSuperAdmin) {
      this.utilityService.showWarn(
        this.t('errorMessages.onlySuperAdminCanAddOrEditShipper', 'Only Super Admin can add or edit shipper records.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEditRecord', 'You are not allowed to edit this record.'));
      return;
    }
    const navData = {
      master: 'shipper',
      initialValue: selected,
      row: selected,
      returnUrl: this.router.url
    };
    this.navigationDataService.setData(navData);
    this.router.navigate(['/masterData/global/shipper/shipper-form'], {
      queryParams: { id: selected?.id },
      info: {
        master: 'shipper',
        initialValue: selected,
        returnUrl: this.router.url
      },
      state: navData
    });
  }

  viewData(row: any): void {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const navData = {
      master: 'shipper',
      initialValue: selected,
      row: selected,
      returnUrl: this.router.url,
      viewOnly: true
    };
    this.navigationDataService.setData(navData);
    this.router.navigate(['/masterData/global/shipper/shipper-form'], {
      queryParams: { id: selected?.id, viewOnly: 'true' },
      info: {
        master: 'shipper',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      },
      state: navData
    });
  }

  confirmDelete(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToDelete', 'Please select a row to delete.'));
      return;
    }
    if (!this.isSuperAdmin) {
      this.utilityService.showWarn(
        this.t('errorMessages.onlySuperAdminCanDeleteShipper', 'Only Super Admin can delete shipper records.')
      );
      return;
    }
    const rowsToDelete = Array.isArray(row) ? row : [row];
    const ids = rowsToDelete
      .map((r: any) => (typeof r === 'string' ? r : r?.id))
      .filter(Boolean);

    if (ids.length === 0) {
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete record(s)?'),
      header: this.t('dialogs.confirmDelete', 'Confirm Delete'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.globalService.deleteShipper(ids).subscribe({
          next: () => {
            this.utilityService.showSuccess(this.t('errorMessages.shipperDeletedSuccess', 'Shipper deleted successfully.'));
            this.getData(this.lastPayload);
          },
          error: (err: any) => {
            this.utilityService.showError(err?.error?.message || this.t('common.deleteFailed', 'Failed to delete'));
          }
        });
      }
    });
  }
}
