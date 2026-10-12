import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-maintenace-work-item',
  imports: [MasterListComponent, ConfirmDialogModule],
  providers: [ConfirmationService],

  templateUrl: './maintenace-work-item.component.html',
  styleUrl: './maintenace-work-item.component.scss'
})
export class MaintenaceWorkItemComponent {

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(FleetMaintenanceService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private route = inject(ActivatedRoute);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);


  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showWorkSubGroupForm = false;
  moduleName = '';
  componentName = '';

  generalCodeMap = new Map<string, string>();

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

  exportFn = (payload: any) => {
    return this.config_Service.getAllMaintenanceWorkItem(this.buildPayload(payload));
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { workItem: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      "include": {
        "workGroup": {
          "select": {
            "id": true,
            "description": true,
            "itemWorkGroup": {
              "select": {
                "id": true,
                "codeValue": true
              }
            }
          }
        },
        "maintenanceWorkItems": {
          "select": {
            "skills": {
              "select": {
                "skill": {
                  "select": {
                    "codeValue": true
                  }
                }
              }
            },
            "workItemDescription": true,
            "workItem": {
              "select": {
                "itemName": true
              }
            },
            "workSubGroup": {
              "select": {
                "itemWorkSubGroup": {
                  "select": {
                    "codeValue": true
                  }
                }
              }
            }
          }
        }
      },
      ...extra,
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {})
    };
  }

  ngOnInit() {
    // 1. Parse route params for permission check
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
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

    this.roleManagementService.accessControl$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.setToolbarPermissions();
    });

    // 4. Initial API Load
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showWorkSubGroupForm = permissions.includes('write');
  }

  getData(payload: any) {
    this.config_Service.getAllMaintenanceWorkItem(this.buildPayload(payload)).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  async addData() {

    this.router.navigate(['/masterData/fleet-maintenance/work-item-skill-mapping/work-item-skill-mapping-form'], {
      info: {
        master: 'work-item-skill-mapping',
        initialValue: {},
        returnUrl: this.router.url
      }
    } as any);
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
    this.router.navigate(['/masterData/fleet-maintenance/work-item-skill-mapping/work-item-skill-mapping-form'], {
      info: {
        master: 'work-item-skill-mapping',
        initialValue: selected,
        returnUrl: this.router.url
      }
    } as any);
  }

  viewData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToView', 'Please select a row to view.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/fleet-maintenance/work-item-skill-mapping/work-item-skill-mapping-form'], {
      info: {
        master: 'work-item-skill-mapping',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    } as any);
  }

  onWorkSubGroup(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToManageWorkItems', 'Please select a row to manage work items.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/fleet-maintenance/work-item-skill-mapping/sub-work-item-form'], {
      state: { row: selected }
    });
  }

  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item) ? item.map((row: any) => row.id || row).filter((id: any) => !!id) : typeof item === 'string' ? [item] : item && typeof item === 'object' && item.id ? [item.id] : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', `Are you sure you want to delete ${idArray.length} record(s)?`, { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const deleteCalls = idArray.map((id) => this.config_Service.deleteMaintenanceWorkItem(id));
        forkJoin(deleteCalls).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
