import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { MainParameterService } from './services/main-parameter.service';
import { MainParameter } from './models/main-parameter.model';

@Component({
  selector: 'app-main-parameter',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './main-parameter.component.html',
  styleUrl: './main-parameter.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class MainParameterComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly mainParameterService = inject(MainParameterService);
  private readonly utilityService = inject(UtilityService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: MainParameter[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  lastSelectedRows: MainParameter[] = [];
  columnDefs: any[] = [];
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
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  exportFn = (payload: any) => {
    const selectedIds = this.lastSelectedRows.map((r: any) => r?.id).filter(Boolean);
    const extraFilters = selectedIds.length > 0 ? { filters: { id: { in: selectedIds } } } : {};
    const finalPayload = this.buildPayload({ ...payload, ...extraFilters });
    return this.mainParameterService.getMainParameters(finalPayload);
  };

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'config';
        this.componentName = sessionStorage.getItem('currentComponent') || 'MainParameter';
      }
    });

    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onSelectionChange(rows: MainParameter[]) {
    this.lastSelectedRows = rows || [];
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    if (!permissions || permissions.length === 0) {
      // Default open access if permissions are not restricted for this component
      this.showView = true;
      this.showAdd = true;
      this.showEdit = true;
      this.showDelete = true;
    } else {
      this.showView = permissions.includes('read');
      this.showAdd = permissions.includes('write');
      this.showEdit = permissions.includes('write');
      this.showDelete = permissions.includes('delete');
    }
  }

  getData(payload: any) {
    this.mainParameterService
      .getMainParameters(this.buildPayload())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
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

  addData() {
    this.router.navigate(['/masterData/admin/main-parameter/main-parameter-form'], {
      info: {
        master: 'mainParameter',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }
    this.router.navigate(['/masterData/admin/main-parameter/main-parameter-form'], {
      info: {
        master: 'mainParameter',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/admin/main-parameter/main-parameter-form'], {
      info: {
        master: 'mainParameter',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  confirmDelete(ids: string[] | string) {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectMainParameterToDelete', 'Please select at least one main parameter to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteMainParameters',
        `Are you sure you want to delete ${idArray.length} main parameter(s)?`,
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.mainParameterService.deleteMainParameters(idArray).subscribe({
          next: () => {
            this.utilityService.showSuccess(
              this.t('common.deletedSuccessfully', 'Deleted successfully.')
            );
            this.getData(this.lastPayload);
          },
          error: (err: any) => {
            this.utilityService.showError(
              err?.error?.message || this.t('errorMessages.deleteFailed', 'Failed to delete record(s).')
            );
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
