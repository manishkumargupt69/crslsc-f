import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { environment } from 'src/environment/environment';
import { MultiSelect } from "primeng/multiselect";
import { DOCTYPE_STATUS_ENDPOINTS, QUICK_CODE_ENDPOINTS, STATUS_MANAGEMENT_ENDPOINTS } from '@/apiEndPoint'
import { GlobalService } from '@/pages/masterData/global/global.service';
import { ConfigurationService } from '../configuration.service';
import { CheckboxModule } from 'primeng/checkbox';

@Component({
  selector: 'app-status-management',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    DropdownModule,
    FormsModule,
    CommonModule,
    CheckboxModule,
    MultiSelect],
  templateUrl: './status-management.component.html',
  styleUrl: './status-management.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class StatusManagementComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private configurationService = inject(ConfigurationService);
  private quickService = inject(GlobalService);
  private commonFunctionService = inject(CommonFunctionService);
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
  moduleName = '';
  componentName = '';
  columnDefs = [];
  documentStatus = true;
  endpoints = {
    status: 'codeType/search-codeType',
    docStatus: 'quick/search-generalCode'
  }

  showUpsertStatusDialog = false;
  readOnlyStatus = false;
  upsertStatusData = {
    id: null,
    docTypeId: null,
    currentStatusId: null,
    nextStatusIds: [],
    editAllowed: false
  };
  statusType: string = '';
  allStatusOptions: any[] = [];
  currentStatusOptions: any[] = [];
  nextStatusOptions: any[] = [];

  // Document Status Dialog properties
  showDocumentStatusDialog = false;
  documentStatusData = {
    statusType: null,
    docTypeId: null
  };

  // Dropdown options
  statusOptions: any[] = [];
  documentOptions: any[] = [];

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
    const finalPayload = this.buildPayload(payload);
    return this.configurationService.getStatus(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
      include: {
        docType: { select: { codeValue: true } },
        currentStatus: { select: { codeValue: true } },
        nextStatusIds: {
          include: { nextStatus: { select: { codeValue: true, id: true } } }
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
  }

  getData(payload: any) {
    this.configurationService.getStatus(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['/masterData/configuration/status-management/status-management-form'], {
      info: {
        master: 'status',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }
    this.router.navigate(['/masterData/configuration/status-management/status-management-form'], {
      info: {
        master: 'status',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.configurationService.getStatus(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/configuration/status-management/status-management-form'], {
      info: {
        master: 'status',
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
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        `Are you sure you want to delete ${idArray.length} record(s)?`,
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configurationService.deleteStatus(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  // Load Status Options
  loadStatusOptions() {
    this.quickService.getCodeType({
      filters: { key: { contains: 'Status' } },
      sortBy: 'key',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.statusOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.key,
        value: item.key
      }));
    });
  }

  // Load Document Type Options
  loadDocumentOptions() {
    this.quickService.getQuickCode({
      filters: { codeType: 'DocumentType' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.documentOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.codeValue,
        value: item.id
      }));
      if (this.showUpsertStatusDialog && this.upsertStatusData.docTypeId) {
        this.fetchDoctypelink(this.upsertStatusData.docTypeId);
      }
    });
  }

  // Open Document Status Dialog
  openDoctypeStatus(event: any) {
    this.showDocumentStatusDialog = true;
    // Reset form data
    this.documentStatusData = {
      statusType: null,
      docTypeId: null
    };
    // Load dropdown options
    this.loadStatusOptions();
    this.loadDocumentOptions();
  }

  // Close Document Status Dialog
  closeDocumentStatusDialog() {
    this.showDocumentStatusDialog = false;
    this.documentStatusData = {
      statusType: null,
      docTypeId: null
    };
  }

  // Submit Document Status
  submitDocumentStatus() {
    // Validate inputs
    if (!this.documentStatusData.statusType || !this.documentStatusData.docTypeId) {
      this.utilityService.showWarn(
        this.t('errorMessages.fillAllFields', 'Please fill in all fields.')
      );
      return;
    }

    // Prepare payload
    const payload = {
      statusType: this.documentStatusData.statusType,
      docTypeId: this.documentStatusData.docTypeId
    };

    // Call addStatus API
    this.configurationService.addDocStatus(payload).subscribe({
      next: (response: any) => {
        this.utilityService.showSuccess(response?.message);
        this.closeDocumentStatusDialog();
        // Optionally refresh the data
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.message);
      }
    });
  }

  onDocDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.docStatus}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filters: { codeType: 'DocumentType' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.documentOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.codeValue,
      }));
    });
  }

  onStatusDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.status}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'key',
      { filters: { key: { contains: 'Status' } }, sortBy: 'key', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.statusOptions = arr.map((s: any) => ({
        value: s.key,
        label: s.key,
      }));
    });
  }

  // Open Document Status Dialog
  addStatus() {
    this.readOnlyStatus = false;
    this.showUpsertStatusDialog = true;
    this.upsertStatusData = {
      id: null,
      docTypeId: null,
      currentStatusId: null,
      nextStatusIds: [],
      editAllowed: false
    };
    this.loadDocumentOptions();
  }

  editStatus(row: any) {
    this.readOnlyStatus = false;
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }
    this.showUpsertStatusDialog = true;
    this.upsertStatusData = {
      id: selected.id,
      docTypeId: selected.docTypeId,
      currentStatusId: selected.currentStatusId,
      nextStatusIds: selected.nextStatusIds.length && selected.nextStatusIds.map((item: any) => item.nextStatusId) || [],
      editAllowed: selected.editAllowed ?? false
    };
    this.loadDocumentOptions();
  }

  viewStatus(row: any) {
    if (!row) {
      this.configurationService.getStatus(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      }); return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToView', 'You are not allowed to view this record.')
      );
      return;
    }
    this.showUpsertStatusDialog = true;
    this.readOnlyStatus = true;
    this.upsertStatusData = {
      id: selected.id,
      docTypeId: selected.docTypeId,
      currentStatusId: selected.currentStatusId,
      nextStatusIds: selected.nextStatusIds.length && selected.nextStatusIds.map((item: any) => item.nextStatusId) || [],
      editAllowed: selected.editAllowed ?? false
    };
    this.loadDocumentOptions();
  }

  onChangeDocumentType(event: any) {
    this.upsertStatusData.docTypeId = event.value;
    this.upsertStatusData.currentStatusId = null;
    this.upsertStatusData.nextStatusIds = [];
    this.nextStatusOptions = [];
    this.fetchDoctypelink(event.value);
  }

  fetchDoctypelink(id: string) {
    if (!id) {
      return;
    }
    const url = environment.baseUrls.api + DOCTYPE_STATUS_ENDPOINTS.GET_ALL;
    const payload: any = {
      limit: 25,
      page: 1,
      sortBy: "statusType", sortOrder: "asc",
      select: { id: true, statusType: true, docTypeId: true },
      filters: { docTypeId: id }
    };
    this.commonFunctionService.postApi(url, payload)
      .subscribe((response: any) => {
        this.statusType = response?.data?.data?.[0]?.statusType || '';
        this.loadQuickCodeOptions();
      }, (error: any) => {
        this.statusType = ''
      });
  }

  loadQuickCodeOptions() {
    if (!this.statusType) {
      return;
    }
    const url = environment.baseUrls.api + QUICK_CODE_ENDPOINTS.GET_ALL;
    const payload = { filters: { codeType: this.statusType }, sortBy: "codeValue", sortOrder: "asc" };
    this.commonFunctionService.postApi(url, payload)
      .subscribe((response: any) => {
        this.currentStatusOptions = (response?.data?.data || []).map((item: any) => ({
          id: item.id,
          codeValue: item.codeValue || '',
        }));
        this.allStatusOptions = [...this.currentStatusOptions];
        this.loadNextStatusOptions();
      }, (error: any) => {
        this.currentStatusOptions = [];
        this.allStatusOptions = [];
      });
  }

  onCurrentstatusChanged(event: any) {
    this.upsertStatusData.currentStatusId = event.value;
    this.nextStatusOptions = [];
    this.upsertStatusData.nextStatusIds = [];
    this.loadNextStatusOptions();
  }

  loadNextStatusOptions() {
    if (!this.upsertStatusData.currentStatusId) {
      return;
    }
    this.nextStatusOptions = this.allStatusOptions.filter((item: any) => item.id !== this.upsertStatusData.currentStatusId);
  }


  closeStatusDialog() {
    this.showUpsertStatusDialog = false;
    this.upsertStatusData = {
      id: null,
      docTypeId: null,
      currentStatusId: null,
      nextStatusIds: [],
      editAllowed: false
    };
  }

  submitStatus() {
    let url = environment.baseUrls.api;
    let payload: any = {};
    let apiMethod: 'postApi' | 'putApi' = 'postApi';

    if (this.upsertStatusData.id) {
      apiMethod = 'putApi';
      url += STATUS_MANAGEMENT_ENDPOINTS.UPDATE + '/' + this.upsertStatusData.id;
    } else {
      url += STATUS_MANAGEMENT_ENDPOINTS.ADD;
    }

    payload = {
      docTypeId: this.upsertStatusData.docTypeId,
      currentStatusId: this.upsertStatusData.currentStatusId,
      nextStatusIds: this.upsertStatusData.nextStatusIds || [],
      editAllowed: this.upsertStatusData.editAllowed
    };

    if (!payload.docTypeId || !payload.currentStatusId || !payload.nextStatusIds.length) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all mandatory fields.')
      );
      return;
    }

    this.commonFunctionService[apiMethod](url, payload)
      .subscribe((response: any) => {
        if (apiMethod === 'postApi') {
          this.utilityService.showSuccess(response?.message);
        }
        this.closeStatusDialog();
        this.getData(this.lastPayload);
      }, (error: any) => {

      });
  }


  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}




