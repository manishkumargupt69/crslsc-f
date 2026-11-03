import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ConfirmationService } from 'primeng/api';
import { GlobalService } from '../global.service';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { RoleMenuMappingComponent } from '../role-menu-mapping/role-menu-mapping.component';
import { FileUploadModule } from 'primeng/fileupload';
import { TranslationService } from '@/core/i18n/translation.service';
import { AdminService } from '../../admin/admin.service';

@Component({
  selector: 'app-client',
  standalone: true,
  providers: [ConfirmationService],
  imports: [CommonModule, MasterListComponent, ConfirmDialogModule, DialogModule, InputSwitchModule, ButtonModule, InputTextModule, FormsModule, RoleMenuMappingComponent, FileUploadModule],
  templateUrl: './client.component.html',
  styleUrl: './client.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ClientComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private globalService = inject(GlobalService);
  private adminService = inject(AdminService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);


  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showMenuAccess = false;
  showMenuAccessDialog = false;
  isUpdatingMenuAccess = false;
  selectedClientForMenuAccess: any = null;
  selectedClientRow: any = null;
  showApiAssignmentDialog = false;
  selectedClientForAssignment: any = null;
  showApiAssignment = false;
  moduleName = '';
  componentName = '';
  showStatusUpdate = false;
  showStatusDialog = false;
  isUpdatingStatus = false;
  selectedClientForStatus: any = null;
  showLogoUpload = false;
  showLogoUploadDialog = false;
  selectedClientForLogo: any = null;
  isUploadingLogo = false;
  showCompany = true;
  showCompanyDialog = false;
  isLoadingCompanies = false;
  clientCompanies: any[] = [];
  selectedClientForCompany: any = null;
  statusForm = {
    isActive: true,
    reason: '',
    remarks: ''
  };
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
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload); // payload = { format: 'Excel' }
    return this.globalService.getClient(finalPayload);
  };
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
    if (this.commonfunctionservice.getCurrentUserClientId() === 1000 || this.commonfunctionservice.getCurrentUserClientId() === 1001) {
      this.showMenuAccess = true;
    }
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onSelectionChange(selection: any): void {
    this.selectedClientRow = selection;
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showApiAssignment = permissions.includes('write');
    this.showStatusUpdate = permissions.includes('write');
    this.showLogoUpload = permissions.includes('write');
  }
  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        state: { select: { name: true } },
        city: { select: { name: true } },
        activeInactiveHistory: true,
        apiAssignments: {
          include: { api: true }
        }
      },
      ...extra
    };
  }

  getData(payload: any) {
    this.globalService.getClient(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['/masterData/global/client/client-form'], {
      info: {
        master: 'client',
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
    const userClientId = this.commonfunctionservice.getCurrentUserClientId();
    // if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
    //   this.utilityService.showWarn('You are not allowed to edit this record.');
    //   return;
    // }
    this.router.navigate(['/masterData/global/client/client-form'], {
      info: {
        master: 'client',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }
  viewData(row: any) {
    if (!row) {
      this.globalService.getClient(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/global/client/client-form'], {
      info: {
        master: 'client',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  openMenuAccessDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToManageMenuAccess', 'Please select a row to manage menu access.'));
      return;
    }

    if (Array.isArray(row) && row.length !== 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleClientForMenuAccess', 'Please select a single client for menu access.'));
      return;
    }

    this.selectedClientForMenuAccess = Array.isArray(row) ? row[0] : row;
    this.showMenuAccessDialog = true;
  }

  onMenuAccessConfirm(payload: any): void {
    if (!this.selectedClientForMenuAccess?.id || this.isUpdatingMenuAccess) {
      return;
    }

    this.isUpdatingMenuAccess = true;

    this.globalService.updateClient(this.selectedClientForMenuAccess?.id, payload).subscribe({
      next: () => {
        this.isUpdatingMenuAccess = false;
        this.showMenuAccessDialog = false;
        this.selectedClientForMenuAccess = null;
        this.getData(this.lastPayload);
      },
      error: () => {
        this.isUpdatingMenuAccess = false;
      }
    });
  }

  onMenuAccessCancel(): void {
    if (this.isUpdatingMenuAccess) {
      return;
    }

    this.showMenuAccessDialog = false;
    this.selectedClientForMenuAccess = null;
  }

  get enableMenuAccess(): boolean {
    if (Array.isArray(this.selectedClientRow)) {
      return this.selectedClientRow.length === 1;
    }

    return !!this.selectedClientRow;
  }

  get enableLogoUpload(): boolean {
    if (Array.isArray(this.selectedClientRow)) {
      return this.selectedClientRow.length === 1;
    }

    return !!this.selectedClientRow;
  }

  get enableCompany(): boolean {
    if (Array.isArray(this.selectedClientRow)) {
      return this.selectedClientRow.length === 1;
    }

    return !!this.selectedClientRow;
  }

  openCompanyDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToViewCompanies', 'Please select a row to view companies.'));
      return;
    }
    if (Array.isArray(row) && row.length !== 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleClientToViewCompanies', 'Please select a single client to view companies.'));
      return;
    }
    this.selectedClientForCompany = Array.isArray(row) ? row[0] : row;
    this.showCompanyDialog = true;
    this.loadClientCompanies(this.selectedClientForCompany?.clientId ?? this.selectedClientForCompany?.id);
  }

  loadClientCompanies(clientId: any): void {
    if (clientId === undefined || clientId === null || clientId === '') {
      this.clientCompanies = [];
      return;
    }
    this.isLoadingCompanies = true;
    this.clientCompanies = [];
    const payload = {
      filters: {
        clientId: !isNaN(Number(clientId)) ? Number(clientId) : clientId
      },
      include: {
        state: { select: { name: true } },
        city: { select: { name: true } },
        postalCode: { select: { code: true } },
        gstDetail: {
          include: { state: { select: { nameCode: true } } }
        }
      }
    };
    this.adminService.getCompany(payload).subscribe({
      next: (response: any) => {
        this.isLoadingCompanies = false;
        this.clientCompanies = response?.data?.data || [];
      },
      error: (err: any) => {
        this.isLoadingCompanies = false;
        this.clientCompanies = [];
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadCompanies', 'Failed to load company details.'));
      }
    });
  }

  closeCompanyDialog(): void {
    this.showCompanyDialog = false;
    this.selectedClientForCompany = null;
    this.clientCompanies = [];
  }



  openApiAssignmentDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToViewApiAssignments', 'Please select a row to view API assignments.'));
      return;
    }
    if (Array.isArray(row) && row.length !== 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleClientToViewApiAssignments', 'Please select a single client to view API assignments.'));
      return;
    }
    this.selectedClientForAssignment = Array.isArray(row) ? row[0] : row;
    this.showApiAssignmentDialog = true;
  }

  closeApiAssignmentDialog(): void {
    this.showApiAssignmentDialog = false;
    this.selectedClientForAssignment = null;
  }


  openStatusDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdateStatus', 'Please select a row to update status.'));
      return;
    }
    if (Array.isArray(row) && row.length !== 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleClientToUpdateStatus', 'Please select a single client to update status.'));
      return;
    }

    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    if (userData?.isSuperAdmin !== true) {
      this.utilityService.showWarn(this.t('errorMessages.noPermissionAction', 'You do not have permission to perform this action.'));
      return;
    }

    this.selectedClientForStatus = Array.isArray(row) ? row[0] : row;

    this.statusForm = {
      isActive: this.selectedClientForStatus?.active === true ||
        this.selectedClientForStatus?.active === 'true' ||
        this.selectedClientForStatus?.active === 'ACTIVE',
      reason: '',
      remarks: ''
    };

    this.showStatusDialog = true;
  }

  confirmStatusUpdate(): void {
    if (!this.statusForm.reason?.trim()) {
      this.utilityService.showWarn(this.t('errorMessages.reasonIsRequired', 'Reason is required.'));
      return;
    }

    const action = this.statusForm.isActive ? 'activate' : 'deactivate';

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmClientStatusChange', 'Are you sure you want to {action} this client?', { action }),
      header: this.t('dialogs.confirmStatusChange', 'Confirm Status Change'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.isUpdatingStatus = true;

        const payload = {
          isActive: this.statusForm.isActive,
          reason: this.statusForm.reason.trim(),
          remarks: this.statusForm.remarks?.trim() || undefined
        };

        this.globalService.clientStatus(
          this.selectedClientForStatus?.id,
          payload
        ).subscribe({
          next: () => {
            this.isUpdatingStatus = false;
            this.showStatusDialog = false;
            this.selectedClientForStatus = null;
            this.getData(this.lastPayload);
          },
          error: () => {
            this.isUpdatingStatus = false;
          }
        });
      },
      reject: () => {
      }
    });
  }

  closeStatusDialog(): void {
    if (this.isUpdatingStatus) return;
    this.showStatusDialog = false;
    this.selectedClientForStatus = null;
    this.statusForm = { isActive: true, reason: '', remarks: '' };
  }

  openLogoUploadDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectClientToUploadLogo', 'Please select a client to upload a logo.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const userClientId = this.commonfunctionservice.getCurrentUserClientId();
    const selectedClientId = selected.clientId || selected.id;
    if (!userClientId || Number(selectedClientId) !== Number(userClientId)) {
      this.utilityService.showWarn(this.t('errorMessages.onlyClientUploadLogoAllowed', 'Only the client company itself can upload its own logo. Superadmins or other clients are not allowed.'));
      return;
    }
    this.selectedClientForLogo = selected;
    this.showLogoUploadDialog = true;
  }

  onLogoFileSelect(event: any): void {
    const file = event.files && event.files[0];
    if (!file) {
      return;
    }
    this.isUploadingLogo = true;
    this.globalService.uploadClientLogo(this.selectedClientForLogo.id, file).subscribe({
      next: (res: any) => {
        this.showLogoUploadDialog = false;
        this.isUploadingLogo = false;

        // Update local storage/session storage with the new logo path so the top bar updates immediately
        const userClientId = this.commonfunctionservice.getCurrentUserClientId();
        const uploadedClientId = this.selectedClientForLogo.clientId || this.selectedClientForLogo.id;

        if (userClientId && Number(uploadedClientId) === Number(userClientId)) {
          const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
          if (userDataStr) {
            try {
              const userData = JSON.parse(userDataStr);
              const newPath = res?.data?.logoPath || res?.logoPath || res?.data?.path || res?.path;
              if (newPath) {
                if (userData.client) {
                  userData.client.logoPath = newPath;
                }
                userData.logoPath = newPath;

                if (sessionStorage.getItem('userData')) {
                  sessionStorage.setItem('userData', JSON.stringify(userData));
                }
                if (localStorage.getItem('userData')) {
                  localStorage.setItem('userData', JSON.stringify(userData));
                }

                const loginInfoStr = localStorage.getItem('loginInfo');
                if (loginInfoStr) {
                  const loginInfo = JSON.parse(loginInfoStr);
                  if (loginInfo.userData) {
                    if (loginInfo.userData.client) {
                      loginInfo.userData.client.logoPath = newPath;
                    }
                    loginInfo.userData.logoPath = newPath;
                    localStorage.setItem('loginInfo', JSON.stringify(loginInfo));
                  }
                }

                // Reload the window to re-trigger OnInit hooks and load client logo
                window.location.reload();
              }
            } catch (e) {
              console.error('Error updating local client logo info:', e);
            }
          }
        }

        this.selectedClientForLogo = null;
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.isUploadingLogo = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUploadLogo', 'Failed to upload logo.'));
      }
    });
  }
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
