import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfigService } from '../config.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject, takeUntil } from 'rxjs';
import { MasterService } from '../../master.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-auto-mail-config',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './auto-mail-config.component.html',
  styleUrl: './auto-mail-config.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class AutoMailConfigComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private masterService = inject(MasterService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonFunctionService = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showToggleStatus = false;
  moduleName = '';
  componentName = '';
  selectedRowForStatus: any = null;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };

  columnDefs = [

  ];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true,
  };

  // theme = themeQuartz.withParams({ accentColor: 'blue' });
  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.config_Service.getAutoMailConfig(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),      ...extra,
      include: {
        reportName: { select: { codeValue: true } },
        roles: {
          include: { role:true }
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
    this.showToggleStatus = permissions.includes('write');
  }

  getData(payload: any) {
    this.config_Service.getAutoMailConfig(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['/master/config/auto-mail-config/auto-mail-config-form'], {
      info: {
        master: 'autoMailConfig',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    // Before navigating, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;
    const userClientId = this.commonFunctionService.getCurrentUserClientId();
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/master/config/auto-mail-config/auto-mail-config-form'], {
      info: {
        master: 'autoMailConfig',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }
  viewData(row: any) {
    if (!row) {
      this.config_Service.getAutoMailConfig(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/master/config/auto-mail-config/auto-mail-config-form'], {
      info: {
        master: 'autoMailConfig',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }
  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string'
        ? [item]
        : item && typeof item === 'object' && item.id
          ? [item.id]
          : [];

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
        this.config_Service.deleteAutoMailConfig(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          },
          error: (err) => {
            console.error('Delete API error:', err);
          }
        });
      }
    });
  }

  get toggleButtonLabel(): string {
    return this.selectedRowForStatus?.isActive
      ? this.t('buttons.deactivate', 'Deactivate')
      : this.t('buttons.activate', 'Activate');
  }

  get toggleButtonIcon(): string {
    return this.selectedRowForStatus?.isActive
      ? 'pi pi-ban'
      : 'pi pi-check-circle';
  }

  // Selection change handler
  onSelectionChange(row: any) {
    this.selectedRowForStatus = Array.isArray(row) ? row[0] : row;
  }

  // Toggle status
  toggleActiveStatus(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRow', 'Please select a row.'));
      return;
    }
    const newStatus = !selected.isActive;
    this.config_Service.autoMailStatus(selected.id, { isActive: newStatus }).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message
        );
        this.getData(this.lastPayload);
        this.selectedRowForStatus = null;
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message);
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
