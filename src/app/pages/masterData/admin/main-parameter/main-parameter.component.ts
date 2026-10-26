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
  moduleName = 'Admin';
  componentName = 'Main Parameter';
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

  buildPayload(extra: any = {}) {
    const mergedFilters = {
      ...(this.lastPayload.filters || {}),
      ...(extra?.filters || {})
    };

    return {
      page: extra?.page ?? this.lastPayload.page,
      limit: extra?.limit ?? this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: this.lastPayload.search } : {}),
      sortBy: this.lastPayload.sortBy,
      sortOrder: this.lastPayload.sortOrder,
      ...(Object.keys(mergedFilters).length > 0 ? { filters: mergedFilters } : {}),
      include: {
        ...this.mainParameterService.defaultInclude,
        ...(this.lastPayload.include || {})
      },
      ...extra,
      ...(Object.keys(mergedFilters).length > 0 ? { filters: mergedFilters } : {})
    };
  }

  private mapRelationLabel(relation: any): string {
    if (!relation) return '';
    if (Array.isArray(relation)) {
      return relation
        .map((r) =>
          typeof r === 'object' && r !== null
            ? r.displayName || r.serviceName?.codeValue || r.serviceName?.nameCode || r.nameCode || r.codeValue || r.codeDescription || r.name || r.label || ''
            : String(r)
        )
        .filter(Boolean)
        .join(', ');
    }
    if (typeof relation === 'string') return relation;
    if (typeof relation === 'object') {
      return (
        relation.displayName ||
        relation.serviceName?.codeValue ||
        relation.serviceName?.nameCode ||
        relation.nameCode ||
        relation.codeValue ||
        relation.codeDescription ||
        relation.name ||
        relation.label ||
        ''
      );
    }
    return String(relation);
  }

  exportFn = (payload: any) => {
    const rows = Array.isArray(this.lastSelectedRows)
      ? this.lastSelectedRows
      : this.lastSelectedRows
        ? [this.lastSelectedRows]
        : [];
    const selectedIds = rows.map((r: any) => r?.id).filter(Boolean);
    const extraFilters = selectedIds.length > 0 ? { filters: { id: { in: selectedIds } } } : {};
    const finalPayload = this.buildPayload({ ...payload, ...extraFilters });
    return this.mainParameterService.getMainParameters(finalPayload);
  };

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      this.moduleName = params['moduleName'] || sessionStorage.getItem('currentModule') || '';
      this.componentName = params['componentName'] || sessionStorage.getItem('currentComponent') || '';
      if (params['moduleName'] && params['componentName']) {
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      }
      this.setToolbarPermissions();
    });

    this.getData(this.lastPayload);
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onSelectionChange(rows: any) {
    if (Array.isArray(rows)) {
      this.lastSelectedRows = rows;
    } else if (rows) {
      this.lastSelectedRows = [rows];
    } else {
      this.lastSelectedRows = [];
    }
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read') || permissions.includes('view');
    this.showAdd = permissions.includes('write') || permissions.includes('create');
    this.showEdit = permissions.includes('write') || permissions.includes('update');
    this.showDelete = permissions.includes('delete') || permissions.includes('remove');
  }

  getData(payload?: any) {
    if (payload) {
      this.lastPayload = { ...this.lastPayload, ...payload };
    }
    this.mainParameterService
      .getMainParameters(this.buildPayload())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          const list = response?.data?.data || (Array.isArray(response?.data) ? response.data : []);
          this.rowData = list.map((item: any) => ({
            ...item,
            mainParameter: this.mapRelationLabel(item.mainParameter),
            parameterType: this.mapRelationLabel(item.parameterType),
            domain: this.mapRelationLabel(item.domain),
            apiSource: this.mapRelationLabel(item.apiSource),
            responseType: this.mapRelationLabel(item.responseType),
            service: this.mapRelationLabel(item.service),
            subService: this.mapRelationLabel(item.subService),
            source: this.mapRelationLabel(item.source),
            overallGroupingValue: this.mapRelationLabel(item.overallGroupingValue),
            specialCommodityValue: this.mapRelationLabel(item.specialCommodityValue),
            productCategory: this.mapRelationLabel(item.productCategory),
            country: typeof item.country === 'object' ? (item.country?.name || item.country?.nameCode) : item.country,
            state: typeof item.state === 'object' ? (item.state?.name || item.state?.nameCode) : item.state,
            _rawRelations: {
              mainParameter: item.mainParameter,
              parameterType: item.parameterType,
              domain: item.domain,
              apiSource: item.apiSource,
              responseType: item.responseType,
              service: item.service,
              subService: item.subService,
              source: item.source,
              overallGroupingValue: item.overallGroupingValue,
              specialCommodityValue: item.specialCommodityValue,
              productCategory: item.productCategory,
              country: item.country,
              state: item.state
            }
          }));
          this.totalItems = response?.data?.totalRecords || response?.totalRecords || list.length;
        },
        error: () => {
          this.rowData = [];
          this.totalItems = 0;
        }
      });
  }

  addData() {
    if (!this.showAdd) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAuthorizedToAdd', 'You are not authorized to add records.')
      );
      return;
    }
    const navData = {
      master: 'mainParameter',
      initialValue: {},
      returnUrl: this.router.url,
      moduleName: this.moduleName,
      componentName: this.componentName
    };
    this.router.navigate(['/masterData/admin/main-parameter/main-parameter-form'], {
      info: navData,
      queryParams: {
        moduleName: this.moduleName,
        componentName: this.componentName
      },
      state: navData
    });
  }

  editData(row: any) {
    const target = row || (this.lastSelectedRows.length > 0 ? this.lastSelectedRows[0] : null);
    if (!target) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }
    if (!this.showEdit) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAuthorizedToEdit', 'You are not authorized to edit records.')
      );
      return;
    }
    const selected = Array.isArray(target) ? target[0] : target;
    if (selected?.clientId != null && !this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }
    const initial = selected?._rawRelations ? { ...selected, ...selected._rawRelations } : selected;
    const navData = {
      master: 'mainParameter',
      initialValue: initial,
      returnUrl: this.router.url,
      moduleName: this.moduleName,
      componentName: this.componentName
    };
    this.router.navigate(['/masterData/admin/main-parameter/main-parameter-form'], {
      queryParams: {
        id: selected?.id,
        moduleName: this.moduleName,
        componentName: this.componentName
      },
      info: navData,
      state: navData
    });
  }

  viewData(row: any) {
    const target = row || (this.lastSelectedRows.length > 0 ? this.lastSelectedRows[0] : null);
    if (!target) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(target) ? target[0] : target;
    const initial = selected?._rawRelations ? { ...selected, ...selected._rawRelations } : selected;
    const navData = {
      master: 'mainParameter',
      initialValue: initial,
      returnUrl: this.router.url,
      viewOnly: true,
      moduleName: this.moduleName,
      componentName: this.componentName
    };
    this.router.navigate(['/masterData/admin/main-parameter/main-parameter-form'], {
      queryParams: {
        id: selected?.id,
        viewOnly: 'true',
        moduleName: this.moduleName,
        componentName: this.componentName
      },
      info: navData,
      state: navData
    });
  }

  confirmDelete(ids: string[] | string) {
    if (!this.showDelete) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAuthorizedToDelete', 'You are not authorized to delete records.')
      );
      return;
    }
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
