import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { OperationService } from '../operation.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-activity',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './activity.component.html',
  styleUrl: './activity.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ActivityComponent implements OnDestroy {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private operationService = inject(OperationService);
  private commonfunctionservice = inject(CommonFunctionService)

  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs = []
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
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.operationService.getActivity(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      include: {
        taskActions: true, status: { select: { codeValue: true } },
        jobMaster: { select: { jobName: true } },
        jobMasterData: { select: { nameCode: true } }, taskInstructions: { include: { instruction: true } }
      },
      filters: { jobMasterId: null }
    };
  }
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
  }

  getData(payload: any) {
    this.operationService.getActivity(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  addData() {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const loggedInClientId = userData.clientId;

    if (loggedInClientId !== 1000) {
      this.utilityService.showWarn(this.t('errorMessages.onlySuperAdminAction', 'Only Super Admin can perform this action.'));
      return;
    }
    this.router.navigate(['/masterData/operation/activity/activity-form'], {
      info: {
        master: 'activityMaster',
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
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }

    this.router.navigate(['/masterData/operation/activity/activity-form'], {
      info: {
        master: 'activityMaster',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.operationService.getActivity(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;

    this.router.navigate(['/masterData/operation/activity/activity-form'], {
      info: {
        master: 'activityMaster',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  confirmDelete(ids: string | string[]) {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.operationService.deleteActivity(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
