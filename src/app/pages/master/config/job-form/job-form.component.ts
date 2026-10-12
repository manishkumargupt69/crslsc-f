import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfigService } from '../config.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-job-form',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './job-form.component.html',
  styleUrl: './job-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class JobFormComponent implements OnDestroy {

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private commonfunctionservice = inject(CommonFunctionService)
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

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
  showUpsert = false;
  get buttonLabel(): string {
    return this.t('buttons.upsertActivities', 'Upsert Activities');
  }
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
    return this.config_Service.getJobMaster(finalPayload);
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
        TaskMaster: { include: { taskActions: true, taskInstructions: true } },
        jobEquipment: { select: { id: true, equipmentId: true, remark: true, quantity: true, locationId: true, equipment: { select: { nameCode: true } }, location: { select: { codeValue: true } } } },
        jobResources: {
          select: {
            id: true, resourceType: true, roleId: true, baseQty: true, qty: true, remark: true, baseUom: true,
            role: { select: { nameCode: true } }
          }
        },
        materialIssues: {
          select: {
            id: true, itemId: true, articleId: true, buildingConfigurationId: true, uom: true, quantity: true,
            article: { select: { nameCode: true } }, item: { select: { nameCode: true } }, buildingConfiguration: { select: { codeValue: true } }
          }
        },
        jobInstruction: { select: { id: true, instructionId: true, description: true, instruction: { select: { nameCode: true } } } },
        purpose: {
          select: {
            id: true,
            codeValue: true,
            codeType: true
          }
        },
        jobName: {
          select: {
            id: true,
            moduleName: true,
            codeValue: true
          }
        }
      }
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
    this.showUpsert = permissions.includes('write');
  }

  upsertTask(row: any) {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const loggedInClientId = userData.clientId;

    if (loggedInClientId !== 1000) {
      this.utilityService.showWarn(this.t('errorMessages.onlySuperAdminAction', 'Only Super Admin can perform this action.'));
      return;
    }
    this.router.navigate(['/master/config/job-form/upsert-activity'], {
      state: { row: row },
      queryParams: {
        mode: 'add',
        returnUrl: this.router.url
      }
    });
  }

  getData(payload: any) {
    this.config_Service.getJobMaster(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const loggedInClientId = userData.clientId;

    if (loggedInClientId !== 1000) {
      this.utilityService.showWarn(this.t('errorMessages.onlySuperAdminAction', 'Only Super Admin can perform this action.'));
      return;
    }
    this.router.navigate(['/master/config/job-form/form'], { state: {} });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const loggedInClientId = userData.clientId;
    if (loggedInClientId !== 1000) {
      this.utilityService.showWarn(this.t('errorMessages.onlySuperAdminAction', 'Only Super Admin can perform this action.'));
      return;
    }
    this.router.navigate(['/master/config/job-form/form'], { state: { row: selected } });
  }

  viewData(row: any) {
    if (!row) {
      this.config_Service.getJobMaster(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected.id) {
      this.utilityService.showWarn(this.t('errorMessages.invalidJobSelected', 'Invalid job selected.'));
      return;
    }
    this.router.navigate(['/master/config/job-form/form'], {
      state: { row: selected, viewOnly: true }
    });
  }

  confirmDelete(ids: string | string[]) {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.config_Service.deleteJobMaster(idArray).subscribe({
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
