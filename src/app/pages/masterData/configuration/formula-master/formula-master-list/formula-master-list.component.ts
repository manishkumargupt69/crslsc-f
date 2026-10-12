import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject } from 'rxjs';
import { MasterListComponent } from '@/shared/master-list.component';
import { FormulaMasterService } from '../formula-master.service';
import { UtilityService } from '@/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-formula-master-list',
  standalone: true,
  providers: [ConfirmationService],
  imports: [CommonModule, MasterListComponent, ConfirmDialogModule],
  template: `
<app-master-list
  [tableKey]="'FORMULA-MASTER'"
  [rowData]="rowData"
  [columnDefs]="columnDefs"
  [defaultColDef]="defaultColDef"
  [gridOptions]="gridOptions"
  [totalItems]="totalItems"
  [page]="lastPayload.page"
  [limit]="lastPayload.limit"
  (add)="addData()"
  (edit)="editData($event)"
  (delete)="confirmDelete($event)"
  (view)="viewData($event)"
  [showActionToolbar]="true"
  [showGlobalSearch]="true"
  [showExportButtons]="true"
  [showPagination]="true"
  [exportFn]="exportFn"
  (payloadChange)="onTablePayload($event)"
  [showAdd]="showAdd"
  [showEdit]="showEdit"
  [showDelete]="showDelete"
  [showView]="showView"
  [moduleName]="moduleName"
  [componentName]="componentName">
</app-master-list>
  <p-confirmDialog></p-confirmDialog>
  `
})
export class FormulaMasterListComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly formulaService = inject(FormulaMasterService);
  private readonly utilityService = inject(UtilityService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly roleManagementService = inject(RoleManagementService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '', include: { documentType: { select: { codeValue: true } } } };

  showAdd = true;
  showEdit = true;
  showDelete = true;
  showView = true;
  moduleName = '';
  componentName = '';

  columnDefs: any[] = [];

  defaultColDef = {
    resizable: true,
    editable: false,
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
    this.setToolBarPermissions();
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { documentTypeLabel: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  setToolBarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.formulaService.list(finalPayload);
  };
  getData(payload: any) {
    this.formulaService.list(this.buildPayload(payload)).subscribe({
      next: (res) => {
        this.rowData = res.rows || [];
        this.totalItems = res.total || 0;
      },
      error: () => {
        this.rowData = [];
        this.totalItems = 0;
      }
    });
  }

  onTablePayload(payload: any) {
    this.lastPayload = payload;
    this.getData(payload);
  }

  addData() {
    this.router.navigate(['/masterData/configuration/formula-master/new']);
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/configuration/formula-master', selected.id]);
  }

  viewData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToView', 'Please select a row to view.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/configuration/formula-master', selected.id], { state: { viewOnly: true } });
  }

  confirmDelete(items: any[] | any | string) {
    const idArray = Array.isArray(items)
      ? items.map((item: any) => item?.id ?? item).filter(Boolean)
      : typeof items === 'string'
        ? [items]
        : items?.id
          ? [items.id]
          : [];

    if (!idArray.length) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.formulaService.delete(idArray).subscribe({
          next: (res: any) => {
            this.getData(this.lastPayload);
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
