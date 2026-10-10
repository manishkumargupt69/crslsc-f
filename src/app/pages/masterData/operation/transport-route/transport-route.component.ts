import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { ConfirmationService } from 'primeng/api';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { CommonModule } from '@angular/common';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { OperationService } from '../operation.service';
import { TranslationService } from '@/core/i18n/translation.service';
@Component({
  selector: 'app-transport-route',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, CommonModule],
  templateUrl: './transport-route.component.html',
  styleUrl: './transport-route.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class TransportRouteComponent implements OnDestroy {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private operationService = inject(OperationService);
  private formEvents = inject(MasterFormEventsService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService)

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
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

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload); // payload = { format: 'Excel' }
    return this.operationService.getTransportRoute(finalPayload);
  };
  constructor(private route: ActivatedRoute) { }
  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      this.moduleName = params && params['moduleName'] ? params['moduleName'] : (sessionStorage.getItem('currentModule') ? sessionStorage.getItem('currentModule')! : '');
      this.componentName = params && params['componentName'] ? params['componentName'] : (sessionStorage.getItem('currentComponent') ? sessionStorage.getItem('currentComponent')! : '');
      if (params && params['moduleName'] && params['componentName']) {
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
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
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName) || [];
    this.showView = permissions.includes('read') ? true : false;
    this.showAdd = permissions.includes('write') ? true : false;
    this.showEdit = permissions.includes('write') ? true : false;
    this.showDelete = permissions.includes('delete') ? true : false;
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page || 1,
      limit: this.lastPayload.limit || 10,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        transportMode: { select: { codeValue: true } },
        geoType: { select: { codeValue: true } },
        via: true
      },
      ...extra
    };
  }

  getData(payload: any) {
    this.operationService.getTransportRoute(this.buildPayload()).subscribe(response => {
      this.rowData = response && response.data && response.data.data ? response.data.data : [];
      this.totalItems = response && response.data && response.data.totalRecords ? response.data.totalRecords : 0;
    });
  }

  addData() {
    this.router.navigate(['masterData/operation/service-network-leg/service-network-leg-form'], {
      state: {
        initialValue: null,
        returnUrl: this.router.url,
        mode: 'add'
      }
    });
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['masterData/operation/service-network-leg/service-network-leg-form'], {
      state: {
        initialValue: selected,
        returnUrl: this.router.url,
        mode: 'edit'
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.operationService.getTransportRoute(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected.id) {
      this.utilityService.showWarn(this.t('errorMessages.invalidTransportRoute', 'Invalid transport route selected.'));
      return;
    }
    this.router.navigate(['masterData/operation/service-network-leg/service-network-leg-form'], {
      state: {
        initialValue: selected,
        returnUrl: this.router.url,
        mode: 'view'
      }
    });
  }

  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => (row && row.id ? row.id : row)).filter((id: any) => !!id)
      : (typeof item === 'string' ? [item] : (item && typeof item === 'object' && item.id ? [item.id] : []));

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.operationService.deleteTransportRoute(idArray).subscribe({
          next: () => {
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
