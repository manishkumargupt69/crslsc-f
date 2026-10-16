import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { GlobalService } from '../global.service';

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
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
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
    const finalPayload = this.buildPayload({ ...payload, ...extraFilters });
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

  setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  buildPayload(extra = {}): any {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { companyName: this.lastPayload.search } } : {}),
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      include: {
        shipperType: { select: { id: true, codeValue: true } },
        country: { select: { id: true, name: true, nameCode: true } },
        state: { select: { id: true, name: true, nameCode: true } },
        city: { select: { id: true, name: true } },
        postalCode: { select: { id: true, code: true } },
        domain: { select: { id: true, codeValue: true } },
        service: { select: { id: true, codeValue: true } },
        subService: { select: { id: true, codeValue: true } },
        contacts: {
          include: {
            role: { select: { id: true, name: true, nameCode: true } }
          }
        }
      },
      ...extra
    };
  }

  getData(payload: any): void {
    this.globalService.getShipper(this.buildPayload()).subscribe({
      next: (response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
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
    this.router.navigate(['/masterData/global/shipper/shipper-form'], {
      info: {
        master: 'shipper',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  editData(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.pleaseSelectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEditRecord', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/masterData/global/shipper/shipper-form'], {
      info: {
        master: 'shipper',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any): void {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/global/shipper/shipper-form'], {
      info: {
        master: 'shipper',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  confirmDelete(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToDelete', 'Please select a row to delete.'));
      return;
    }
    const rowsToDelete = Array.isArray(row) ? row : [row];
    const ids = rowsToDelete.map((r: any) => r.id).filter(Boolean);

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
            this.utilityService.showSuccess(this.t('common.deletedSuccessfully', 'Deleted successfully'));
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
