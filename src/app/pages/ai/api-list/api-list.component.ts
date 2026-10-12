import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputTextarea } from 'primeng/inputtextarea';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { AiService } from '../ai.service';
import { MultiSelectModule } from 'primeng/multiselect';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-api-list',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    DropdownModule,
    CheckboxModule,
    ToggleSwitchModule,
    ButtonModule,
    InputTextModule,
    InputTextarea,
    MultiSelectModule
  ],
  templateUrl: './api-list.component.html',
  styleUrl: './api-list.component.scss'
})
export class ApiListComponent implements OnDestroy {

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private aiservice = inject(AiService);
  private fb = inject(FormBuilder);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService)
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  statusOptions = [
    { label: this.t('label.on', 'On'), value: 'ON' },
    { label: this.t('label.off', 'Off'), value: 'OFF' }
  ];

  assignmentStatusOptions = [
    { label: this.t('label.active', 'ACTIVE'), value: 'ACTIVE' },
    { label: this.t('label.inactive', 'INACTIVE'), value: 'INACTIVE' }
  ];

  rowData: any[] = [];
  totalItems: number = 0;
  selectedRow: any = null;
  selectedAssignmentRow: any = null;
  selectedConfigRow: any = null;
  selectedScheduleRow: any = null;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showAssignDialog = false;
  showAssignFormDialog = false;
  showConfigDialog = false;
  showScheduleDialog = false;
  assignSubmitting = false;
  configSubmitting = false;
  scheduleSubmitting = false;
  editingConfigId: string | null = null;
  editingScheduleId: string | null = null;
  showAssign = false;
  moduleName = '';
  componentName = '';
  columnDefs = [];
  clientOptions: Array<{ label: string; value: number }> = [];
  apiOptions: Array<{ label: string; value: string; allowClientOverride: boolean }> = [];
  configApiOptions: Array<{ label: string; value: string; assignmentId: string }> = [];
  scheduleApiOptions: Array<{ label: string; value: string; assignmentId: string }> = [];
  editingAssignmentId: string | null = null;
  assignmentRows: any[] = [];
  assignForm = this.fb.group({
    clientId: [null as number | null, Validators.required],
    apiIds: [[] as string[], Validators.required],
    status: ['ACTIVE', Validators.required],
    isCustomConfigAllowed: [false],
    remarks: ['']
  });
  configForm = this.fb.group({
    apiId: [null as string | null, Validators.required],
    configName: ['', Validators.required],
    baseUrlOverride: [''],
    secretConfig: [''],
    isActive: [true]
  });
  scheduleForm = this.fb.group({
    apiId: [null as string | null, Validators.required],
    scheduleName: ['', Validators.required],
    intervalMinutes: [null as number | null, [Validators.required, Validators.min(1)]],
    isActive: [true]
  });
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
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.aiservice.getApi(finalPayload);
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
        apis: {
          include: {
            assignments: {
              include: {
                configs: true,
                schedules: true
              }
            }
          }
        }
      }
    };
  }
  constructor(private route: ActivatedRoute) { }
  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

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
    this.configForm.get('apiId')?.valueChanges.subscribe((apiId) => {
      this.prefillConfigForm(apiId);
    });
    this.scheduleForm.get('apiId')?.valueChanges.subscribe((apiId) => {
      this.prefillScheduleForm(apiId);
    });

    if (this.commonfunctionservice.getCurrentUserClientId() === 1000) {
      this.showAssign = true;
    }

  }

  addScheduler(event: any) {
    const selectedRows = Array.isArray(event) ? event : event ? [event] : [];
    if (selectedRows.length !== 1 || !selectedRows[0]?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToAddScheduler', 'Please select a row to add scheduler.'));
      return;
    }

    const selected = selectedRows[0];
    const apisWithAssignments = (Array.isArray(selected?.apis) ? selected.apis : []).filter(
      (api: any) =>
        Array.isArray(api?.assignments) &&
        api.assignments.length > 0 &&
        api.assignments[0]?.isCustomConfigAllowed === true
    );

    if (apisWithAssignments.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.noCustomConfigApisFound', 'No custom config allowed APIs found in this row.'));
      return;
    }

    this.selectedScheduleRow = selected;
    this.scheduleApiOptions = apisWithAssignments.map((api: any) => ({
      label: api?.apiName || api?.apiCode || api?.id,
      value: api?.id,
      assignmentId: api?.assignments?.[0]?.id
    }));

    this.scheduleForm.reset({
      apiId: this.scheduleApiOptions[0]?.value ?? null,
      scheduleName: '',
      intervalMinutes: null,
      isActive: true
    });
    this.prefillScheduleForm(this.scheduleApiOptions[0]?.value ?? null);
    this.showScheduleDialog = true;
  }


  addConfig(event: any) {
    const selectedRows = Array.isArray(event) ? event : event ? [event] : [];
    if (selectedRows.length !== 1 || !selectedRows[0]?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToAddConfig', 'Please select a row to add config.'));
      return;
    }

    const selected = selectedRows[0];
    const apisWithAssignments = (Array.isArray(selected?.apis) ? selected.apis : []).filter(
      (api: any) =>
        Array.isArray(api?.assignments) &&
        api.assignments.length > 0 &&
        api.assignments[0]?.isCustomConfigAllowed === true
    );

    if (apisWithAssignments.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.noCustomConfigApisFound', 'No custom config allowed APIs found in this row.'));
      return;
    }

    this.selectedConfigRow = selected;
    this.configApiOptions = apisWithAssignments.map((api: any) => ({
      label: api?.apiName || api?.apiCode || api?.id,
      value: api?.id,
      assignmentId: api?.assignments?.[0]?.id
    }));

    this.configForm.reset({
      apiId: this.configApiOptions[0]?.value ?? null,
      configName: '',
      baseUrlOverride: '',
      secretConfig: '',
      isActive: true
    });
    this.prefillConfigForm(this.configApiOptions[0]?.value ?? null);
    this.showConfigDialog = true;
  }

  assignApi(event: any) {
    const selectedRows = Array.isArray(event) ? event : event ? [event] : [];

    if (!(this.commonfunctionservice.getCurrentUserClientId() === 1000)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToAssignApi', 'You are not allowed to assign API for this record.'));
      return;
    }

    if (selectedRows.length !== 1 || !selectedRows[0]?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToAssign', 'Please select a row to assign.'));
      return;
    }
    const selected = selectedRows[0];
    const apis = Array.isArray(selected?.apis) ? selected.apis : [];
    if (apis.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.noApisFoundInRow', 'No APIs found in the selected row.'));
      return;
    }

    this.selectedAssignmentRow = selected;
    this.apiOptions = apis.map((api: any) => ({
      label: api?.apiName || api?.apiCode || api?.id,
      value: api?.id,
      allowClientOverride: api?.allowClientOverride ?? true
    }));

    this.loadClientOptions();
    this.assignForm.reset({
      clientId: null,
      apiIds: [],
      status: null,
      isCustomConfigAllowed: false,
      remarks: ''
    });
    this.prepareAssignmentRows();
    this.showAssignDialog = true;
  }

  openAssignFormDialog() {
    this.editingAssignmentId = null;
    this.setAssignmentIdentityEditable(true);
    this.assignForm.reset({
      clientId: null,
      apiIds: [],
      status: 'ACTIVE',
      isCustomConfigAllowed: false,
      remarks: ''
    });
    this.showAssignFormDialog = true;
  }

  private setAssignmentIdentityEditable(isEditable: boolean) {
    const clientControl = this.assignForm.get('clientId');
    const apiIdsControl = this.assignForm.get('apiIds');

    if (isEditable) {
      clientControl?.enable({ emitEvent: false });
      apiIdsControl?.enable({ emitEvent: false });
      return;
    }

    clientControl?.disable({ emitEvent: false });
    apiIdsControl?.disable({ emitEvent: false });
  }

  onSelectionChange(event: any) {
    this.selectedRow = event || null;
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
    this.aiservice.getApi(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
      if (this.selectedAssignmentRow?.id) {
        this.selectedAssignmentRow = this.rowData.find((row: any) => row?.id === this.selectedAssignmentRow?.id) || this.selectedAssignmentRow;
      }
      this.prepareAssignmentRows();
    });
  }

  loadClientOptions() {
    const payload = {
      page: 1,
      limit: 1000,
      sortBy: 'createdAt',
      sortOrder: 'desc'
    };

    this.aiservice.getClients(payload).subscribe({
      next: (response) => {
        const rows = response?.data?.data || response?.data || [];
        this.clientOptions = (Array.isArray(rows) ? rows : []).map((client: any) => ({
          label: `${client?.displayName || client?.nameCode || client?.name || 'Client'} (${client?.clientId})`,
          value: Number(client?.clientId)
        }));
      },
      error: () => {
        this.clientOptions = [];
      }
    });
  }

  closeAssignDialog() {
    this.showAssignDialog = false;
    this.showAssignFormDialog = false;
    this.assignSubmitting = false;
    this.selectedAssignmentRow = null;
    this.apiOptions = [];
    this.setAssignmentIdentityEditable(true);
    this.assignForm.reset({
      clientId: null,
      apiIds: [],
      status: null,
      isCustomConfigAllowed: false,
      remarks: ''
    });
  }

  closeAssignFormDialog() {
    this.showAssignFormDialog = false;
    this.assignSubmitting = false;
    this.editingAssignmentId = null;
    this.setAssignmentIdentityEditable(true);
    this.assignForm.reset({
      clientId: null,
      apiIds: [],
      status: 'ACTIVE',
      isCustomConfigAllowed: false,
      remarks: ''
    });
  }

  closeConfigDialog() {
    this.showConfigDialog = false;
    this.configSubmitting = false;
    this.editingConfigId = null;
    this.selectedConfigRow = null;
    this.configApiOptions = [];
    this.configForm.reset({
      apiId: null,
      configName: '',
      baseUrlOverride: '',
      secretConfig: '',
      isActive: true
    });
  }

  closeScheduleDialog() {
    this.showScheduleDialog = false;
    this.scheduleSubmitting = false;
    this.editingScheduleId = null;
    this.selectedScheduleRow = null;
    this.scheduleApiOptions = [];
    this.scheduleForm.reset({
      apiId: null,
      scheduleName: '',
      intervalMinutes: null,
      isActive: true
    });
  }

  private prefillConfigForm(apiId: string | null) {
    const api = (Array.isArray(this.selectedConfigRow?.apis) ? this.selectedConfigRow.apis : []).find(
      (item: any) => item?.id === apiId
    );
    const config = api?.assignments?.[0]?.configs?.[0];
    this.editingConfigId = config?.id || null;

    this.configForm.patchValue({
      apiId: apiId ?? null,
      configName: config?.configName || '',
      baseUrlOverride: config?.baseUrlOverride || '',
      secretConfig: config?.secretConfig ? JSON.stringify(config.secretConfig, null, 2) : '',
      isActive: config?.isActive ?? true
    }, { emitEvent: false });
  }

  private prefillScheduleForm(apiId: string | null) {
    const api = (Array.isArray(this.selectedScheduleRow?.apis) ? this.selectedScheduleRow.apis : []).find(
      (item: any) => item?.id === apiId
    );
    const schedule = api?.assignments?.[0]?.schedules?.[0];
    this.editingScheduleId = schedule?.id || null;

    this.scheduleForm.patchValue({
      apiId: apiId ?? null,
      scheduleName: schedule?.scheduleName || '',
      intervalMinutes: schedule?.intervalMinutes ?? null,
      isActive: schedule?.isActive ?? true
    }, { emitEvent: false });
  }

  submitConfig() {
    if (this.configForm.invalid) {
      this.configForm.markAllAsTouched();
      return;
    }

    const formValue = this.configForm.getRawValue();
    const selectedApi = this.configApiOptions.find((option) => option.value === formValue.apiId);

    if (!selectedApi?.assignmentId) {
      this.utilityService.showWarn(this.t('errorMessages.assignmentRequiredToAddConfig', 'Selected module has no assignment. Please assign client before configuring.'));
      return;
    }

    let secretConfig: any = {};

    try {
      secretConfig = formValue.secretConfig?.trim()
        ? JSON.parse(formValue.secretConfig)
        : {};
    } catch {
      this.utilityService.showWarn(this.t('errorMessages.secretConfigValidJson', 'Secret Config must be valid JSON.'));
      return;
    }

    const payload = {
      assignmentId: selectedApi.assignmentId,
      configName: formValue.configName?.trim(),
      baseUrlOverride: formValue.baseUrlOverride?.trim() || '',
      secretConfig,
      isActive: !!formValue.isActive
    };

    this.configSubmitting = true;
    const request$ = this.editingConfigId
      ? this.aiservice.updateClientApiConfig(this.editingConfigId, payload)
      : this.aiservice.addClientApiConfig(payload);

    request$.subscribe({
      next: () => {
        this.getData(this.lastPayload);
        this.closeConfigDialog();
      },
      error: (err) => {
        this.configSubmitting = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.errorAddingApiConfig', 'Error adding API configuration'));
      }
    });
  }

  submitSchedule() {
    if (this.scheduleForm.invalid) {
      this.scheduleForm.markAllAsTouched();
      return;
    }

    const formValue = this.scheduleForm.getRawValue();
    const selectedApi = this.scheduleApiOptions.find((option) => option.value === formValue.apiId);

    if (!selectedApi?.assignmentId) {
      this.utilityService.showWarn(this.t('errorMessages.assignmentRequiredToAddScheduler', 'Selected module has no assignment. Please assign client before scheduling.'));
      return;
    }

    const payload = {
      assignmentId: selectedApi.assignmentId,
      scheduleName: formValue.scheduleName?.trim(),
      intervalMinutes: Number(formValue.intervalMinutes),
      isActive: !!formValue.isActive
    };

    this.scheduleSubmitting = true;
    const request$ = this.editingScheduleId
      ? this.aiservice.updateClientApiSchedule(this.editingScheduleId, payload)
      : this.aiservice.addClientApiSchedule(payload);

    request$.subscribe({
      next: () => {
        this.getData(this.lastPayload);
        this.closeScheduleDialog();
      },
      error: (err) => {
        this.scheduleSubmitting = false;
      }
    });
  }

  prepareAssignmentRows() {
    const apis = Array.isArray(this.selectedAssignmentRow?.apis)
      ? this.selectedAssignmentRow.apis
      : [];

    this.assignmentRows = apis.flatMap((api: any) =>
      (Array.isArray(api?.assignments) ? api.assignments : []).map((assignment: any) => ({
        assignmentId: assignment?.id,
        apiId: api?.id,
        apiName: api?.apiName || api?.apiCode || api?.id || '-',
        apiCode: api?.apiCode || '-',
        clientId: assignment?.clientId ?? '-',
        status: assignment?.status || '-',
        isCustomConfigAllowed: !!assignment?.isCustomConfigAllowed,
        grantedBy: assignment?.grantedBy || '-',
        grantedAt: assignment?.grantedAt || '-',
        remarks: assignment?.remarks || ''
      }))
    );
  }

  submitAssignment() {
    if (this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      return;
    }

    const formValue = this.assignForm.getRawValue();
    const payload = {
      clientId: Number(formValue.clientId),
      status: formValue.status,
      isCustomConfigAllowed: !!formValue.isCustomConfigAllowed,
      remarks: formValue.remarks || '',
      ...(this.editingAssignmentId
        ? { apiId: (formValue.apiIds ?? [])[0] }
        : { apiIds: formValue.apiIds })
    };

    this.assignSubmitting = true;

    const request$ = this.editingAssignmentId
      ? this.aiservice.updateClientApiAssignment(this.editingAssignmentId, payload)
      : this.aiservice.addClientApiAssignment(payload);

    request$.subscribe({
      next: () => {
        this.getData(this.lastPayload);
        this.closeAssignFormDialog();
      },
      error: (err) => {
        this.assignSubmitting = false;
        console.error('Error saving assignment:', err);
      }
    });
  }

  editAssignment(row: any) {
    this.editingAssignmentId = row.assignmentId;
    this.setAssignmentIdentityEditable(false);

    this.aiservice.getClientApiAssignmentDetail(row.assignmentId).subscribe({
      next: (response) => {
        const data = response?.data;
        const selectedApiId = data?.apiId ?? data?.api?.id ?? row.apiId ?? null;
        const selectedClientId = data?.clientId ?? data?.client?.clientId ?? row.clientId ?? null;

        this.assignForm.patchValue({
          clientId: selectedClientId,
          apiIds: selectedApiId ? [selectedApiId] : [],
          status: data?.status ?? row.status,
          isCustomConfigAllowed: data?.isCustomConfigAllowed ?? row.isCustomConfigAllowed,
          remarks: data?.remarks ?? row.remarks ?? ''
        });
      },
      error: (err) => {
        console.error('Error fetching assignment details:', err);
      }
    });

    this.showAssignFormDialog = true;
  }

  confirmDeleteAssignment(assignmentId: string) {

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteAssignment', 'Are you sure you want to delete this assignment?'),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.aiservice.deleteClientApiAssignment([assignmentId]).subscribe({
          next: () => {
            this.getData(this.lastPayload);
            if (this.selectedAssignmentRow?.id) {
              setTimeout(() => {
                this.selectedAssignmentRow = this.rowData.find(
                  (row: any) => row?.id === this.selectedAssignmentRow?.id
                ) || null;
              }, 300);
            }
          },
          error: (err) => {
            console.error('Delete assignment error:', err);
          }
        });
      }
    });
  }

  async addData() {
    this.router.navigate(['/ai/api-module/form'], {
      info: {
        master: 'api',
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
    let isSuperAdmin = this.commonfunctionservice.getCurrentUserClientId() === 1000;
    let isOwnerClient = row?.ownerType === 'CLIENT'

    const selected = Array.isArray(row) ? row[0] : row;
    if (!(isSuperAdmin && !isOwnerClient) && !(!isSuperAdmin && isOwnerClient)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/ai/api-module/form'], {
      info: {
        master: 'api',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }
  viewData(row: any) {
    if (!row) {
      this.aiservice.getApi(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/ai/api-module/form'], {
      info: {
        master: 'api',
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
        this.aiservice.deleteApi(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          },
          error: (err) => {
            console.error('Delete API error:', err);
          },
        });
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
