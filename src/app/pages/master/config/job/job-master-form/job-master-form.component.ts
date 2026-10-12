import { CommonFunctionService } from '@/shared/services/common-function.service';
import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { FormControl, FormGroup, FormBuilder, ReactiveFormsModule, FormArray, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { Table, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule } from '@angular/forms';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { Router } from '@angular/router';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { CheckboxModule } from 'primeng/checkbox';
import { primeNgModules } from '@/importPrimeNg';
import { ConfigService } from '../../config.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-job-master-form',
  standalone: true,
  imports: [
    CommonModule, DialogModule, DropdownModule, TableModule,
    ButtonModule, InputTextModule, FormsModule, ReactiveFormsModule,
    CheckboxModule, primeNgModules
  ],
  templateUrl: './job-master-form.component.html',
  styleUrl: './job-master-form.component.scss'
})
export class JobMasterFormComponent implements OnInit {

  @ViewChild('dataTable') dataTable!: Table;

  // ─── Endpoints ─────────────────────────────────────────────────────────────
  endpoints = {
    searchService: 'service/search-service',
    searchSubService: 'subService/search-subService',
    searchJob: 'job/search-job',
    addJob: 'job/add-job',
    quickCode: 'quick/search-generalCode',
    addTask: 'task/add-task',
    updateTask: 'task/update-task',
    deleteTask: 'task/delete-task',
    getInstructions: 'instruction/search-instruction',
    getActivity: 'task/search-task'
  };

  // ─── Static Options ────────────────────────────────────────────────────────
  jobTypeOptions = [
    { label: 'TRANSPORT', value: 'TRANSPORT' },
    { label: 'NON_TRANSPORT', value: 'NON_TRANSPORT' }
  ];
  actionTypeOptions = [
    { label: 'PRE', value: 'PRE' },
    { label: 'DURING', value: 'DURING' },
    { label: 'POST', value: 'POST' }
  ];

  // ─── Forms ─────────────────────────────────────────────────────────────────
  taskActionsForm: FormGroup;
  taskInstructionsForm: FormGroup;
  popupForm!: FormGroup;
  mainForm!: FormGroup;
  addJobRoleForm!: FormGroup;

  // ─── State ─────────────────────────────────────────────────────────────────
  isEditMode = false;
  isMobile = false;
  loading = true;
  editingRow: any = null;
  model: any = { jobId: '', jobRoles: [], taskMaster: [] };
  currentEditingTask: any = null;

  // Dialog visibility
  showTaskActionsDialog = false;
  showTaskInstructionsDialog = false;
  showDeleteDialog = false;
  showAddJobDialog = false;
  showAddJobRoleDialog = false;

  // Dynamic dropdown options
  serviceOptions: any[] = [];
  mainSubServiceOptions: any[] = [];
  mainJobOptions: any[] = [];
  popupSubServiceOptions: any[] = [];
  quickCodeOptions: any[] = [];
  instructionOptions: any[] = [];
  activityOptions: any[] = [];
  activitySelected: any = null;
  activityMasterList: any[] = [];
  jobNameId: string = '';
  jobId: string = '';


  // Error messages
  mainFormErrorMessage = '';
  errorMessage = '';

  // Delete tracking
  private deleteTaskIndex: number | null = null;
  private deleteTaskObj: any = null;

  // ─── Injected Services ─────────────────────────────────────────────────────
  private router = inject(Router);
  private utilityService = inject(UtilityService);
  private http = inject(HttpClient);
  private navigationDataService = inject(NavigationDataService);
  private commonFunctionService = inject(CommonFunctionService);
  private configService = inject(ConfigService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  constructor(private fb: FormBuilder) {
    this.taskActionsForm = this.fb.group({ taskActions: this.fb.array([]) });
    this.taskInstructionsForm = this.fb.group({ taskInstructions: this.fb.array([]) });
  }

  // ─── Getters ───────────────────────────────────────────────────────────────

  get taskActionsArray(): FormArray {
    return this.taskActionsForm.get('taskActions') as FormArray;
  }

  get taskInstructionsArray(): FormArray {
    return this.taskInstructionsForm.get('taskInstructions') as FormArray;
  }

  get disableAddJobRole(): boolean {
    const tasks = this.model.taskMaster || [];
    if (!Array.isArray(tasks) || tasks.length === 0) return false;
    if (tasks.some((t: any) => t.editing)) return true;
    const last = tasks[tasks.length - 1];
    return !last.name || !last.sequence;
  }

  // ─── Init ──────────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.checkMobile();
    window.addEventListener('resize', this.checkMobile.bind(this));

    // These two are needed for their respective dialog/selector dropdowns
    this.loadInstructionOptions();
    this.loadActivityOptions();

    // ── Form setup ──
    this.popupForm = new FormGroup({
      popupSelectedService: new FormControl(null),
      popupSelectedSubService: new FormControl(null),
      popupSelectedQuickCode: new FormControl(null),
      popupJobType: new FormControl(null),
      popupNewJobDescription: new FormControl(''),
      popupInstructions: new FormControl(''),
      popupSequence: new FormControl(null),
      popupMandatory: new FormControl(true)
    });

    this.mainForm = new FormGroup({
      mainSelectedService: new FormControl(null),
      mainSelectedSubService: new FormControl(null),
      jobId: new FormControl(null),
      mainJobType: new FormControl(null),
      taskMaster: new FormArray([])
    });

    this.addJobRoleForm = new FormGroup({
      selectedQuickCode: new FormControl(null),
      newJobDescription: new FormControl('')
    });

    // ── Prefill from navigation state — no extra API calls needed ──
    // nav?.row already contains the full job object including:
    // subService.serviceMaster (service), subService (sub-service),
    // jobName.nameCode (job label), TaskMaster (task table)
    const nav = window.history.state;
    const navRow = nav?.row ?? null;

    if (navRow) {
      this.isEditMode = true;
      this.jobId = navRow.id;
      this.searchJob();
      // this._prefillFromNavRow(navRow);

      // If navigated from a specific task row via NavigationDataService, override taskMaster
      const taskData = this.navigationDataService.getData();
      if (taskData && taskData.name && taskData.sequence && !taskData.jobName) {
        this.model.taskMaster = [this._mapTaskRow(taskData)];
      }
    }

    this.loading = false;
  }

  searchJob() {
    if (!this.jobId) return;
    const payload = {
      "page": 1,
      "limit": 25,
      "sortBy": "createdAt",
      "sortOrder": "desc",
      "filters": {
        "id": this.jobId
      },
      "include": {
        "TaskMaster": {
          "include": {
            "taskActions": true,
            "taskInstructions": true
          }
        },
        "jobEquipment": {
          "select": {
            "id": true,
            "equipmentId": true,
            "remark": true,
            "quantity": true,
            "locationId": true,
            "equipment": {
              "select": {
                "nameCode": true
              }
            },
            "location": {
              "select": {
                "codeValue": true
              }
            }
          }
        },
        "jobResources": {
          "select": {
            "id": true,
            "resourceType": true,
            "roleId": true,
            "baseQty": true,
            "qty": true,
            "remark": true,
            "baseUom": true,
            "role": {
              "select": {
                "nameCode": true
              }
            }
          }
        },
        "materialIssues": {
          "select": {
            "id": true,
            "itemId": true,
            "articleId": true,
            "buildingConfigurationId": true,
            "uom": true,
            "quantity": true,
            "article": {
              "select": {
                "nameCode": true
              }
            },
            "item": {
              "select": {
                "nameCode": true
              }
            },
            "buildingConfiguration": {
              "select": {
                "codeValue": true
              }
            }
          }
        },
        "jobInstruction": {
          "select": {
            "id": true,
            "instructionId": true,
            "description": true,
            "instruction": {
              "select": {
                "nameCode": true
              }
            }
          }
        },
        "purpose": {
          "select": {
            "id": true,
            "codeValue": true,
            "codeType": true
          }
        },
        "jobName": {
          "include": {
            "jobName": {
              "select": {
                "id": true,
                "moduleName": true,
                "codeValue": true
              }
            }
          }
        },
        "service": {
          "select": {
            "id": true,
            "serviceName": true,
            "serviceCode": true,
            "nameCode": true
          }
        },
        "subService": {
          "select": {
            "id": true,
            "name": true,
            "serviceMaster": {
              "select": {
                "id": true,
                "serviceName": true,
                "serviceCode": true
              }
            }
          }
        }
      }
    };
    this.configService.getJob(payload).subscribe(response => {
      if (response?.data?.data?.length > 0 && response.data.data[0].id) {
        this._prefillFromNavRow(response.data.data[0]);
      }
    });
  }

  // ─── Prefill Helpers ───────────────────────────────────────────────────────

  /** Populate all three dropdowns and task table from the full job object passed via navigation. */
  private _prefillFromNavRow(navRow: any): void {
    // 1. Service
    this.serviceOptions = [{
      id: navRow.subService?.serviceMaster?.id,
      codeValue: navRow.subService?.serviceMaster?.serviceName?.nameCode || ''
    }];
    this.mainForm.get('mainSelectedService')?.setValue(navRow.subService?.serviceMaster?.id);

    // 2. Sub Service
    this.mainSubServiceOptions = [{
      id: navRow.subService?.id,
      name: navRow.subService?.name || ''
    }];
    this.mainForm.get('mainSelectedSubService')?.setValue(navRow.subService?.id);

    this.jobNameId = navRow.jobNameId || '';

    // 3. Job — use mapJobOptions so _jobLabel is available for optionLabel & filterBy
    this.mainJobOptions = this.mapJobOptions([navRow]);
    this.mainForm.get('jobId')?.setValue(navRow.id);
    this.model.jobId = navRow.id;

    // 4. Task table
    this.model.taskMaster = Array.isArray(navRow.TaskMaster)
      ? navRow.TaskMaster.map((t: any, idx: number) => this._mapTaskRow(t, idx))
      : [];

    if (this.jobNameId && this.model.taskMaster.length === 0) {
      this.loadActivityFromSuperAdmin({ jobMasterDataId: this.jobNameId });
    }
  }

  loadActivityFromSuperAdmin(filter: any): void {
    const url = environment.baseUrls.api + this.endpoints.getActivity;
    const payload: any = {
      limit: 25, page: 1,
      sortBy: 'name', sortOrder: 'asc',
      include: { taskActions: true, taskInstructions: { include: { instruction: true } } },
      filters: {}
    };
    if (filter) payload.filters = { ...payload.filters, ...filter };
    this.commonFunctionService.postApi(url, payload).subscribe({
      next: (res: any) => { this.activityMasterList = res?.data?.data || []; this.addActivityToTask(); },
      error: () => { }
    });
  }

  /** Normalise a raw task object into the shape the table expects. */
  private _mapTaskRow(task: any, idx = 0): any {
    return {
      id: task.id || null,
      name: task.name || '',
      repeat: !!task.repeat,
      multiUser: !!task.multiUser,
      mandatory: !!task.mandatory,
      taskActions: Array.isArray(task.taskActions) ? task.taskActions : [],
      taskInstructions: Array.isArray(task.taskInstructions) ? task.taskInstructions : [],
      sequence: task.sequence != null ? task.sequence : idx + 1,
      editing: false
    };
  }

  /**
   * Flatten jobName.nameCode to a top-level _jobLabel property.
   * PrimeNG optionLabel does not support dot-notation paths,
   * so we pre-map once at the data layer; filter also uses _jobLabel.
   */
  private mapJobOptions(jobs: any[]): any[] {
    return (jobs || []).map(j => ({ ...j, _jobLabel: j?.jobName?.nameCode || '' }));
  }

  // ─── Utility ───────────────────────────────────────────────────────────────

  checkMobile(): void {
    this.isMobile = window.innerWidth <= 965;
  }

  goBack(): void {
    this.router.navigate(['/master/config/job']);
  }

  // ─── Activity Dropdown ─────────────────────────────────────────────────────

  onActivityChange(selected: any): void {
    this.activitySelected = selected;
  }

  onActivityDropdownTypeahead(event: any): void {
    this.loadActivityOptions(event?.filter ?? '');
  }

  loadActivityOptions(searchTerm = ''): void {
    if (searchTerm && searchTerm.length < 2) return;
    const url = environment.baseUrls.api + this.endpoints.getActivity;
    const payload: any = {
      limit: 25, page: 1,
      sortBy: 'name', sortOrder: 'asc',
      include: { taskActions: true, taskInstructions: { include: { instruction: true } } },
      filters: { jobMasterId: null, jobMasterDataId: null }
    };
    if (searchTerm) payload.filters = { ...payload.filters, name: { contains: searchTerm } };
    this.commonFunctionService.postApi(url, payload).subscribe({
      next: (res: any) => this.activityOptions = res?.data?.data || [],
      error: () => { }
    });
  }

  addActivityToTask(): void {
    this.activityMasterList.forEach((activity: any) => {
      this.activitySelected = activity;
      this.addNewJobRoleRow(true);
    });
  }

  // ─── Typeahead Handlers ────────────────────────────────────────────────────

  onMainServiceDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + this.endpoints.searchService;
    this.commonFunctionService.typeaheadDropdown(
      endpoint, searchTerm, 'serviceName.nameCode',
      { include: { serviceName: true, SubService: true }, sortBy: 'serviceName.nameCode', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      this.serviceOptions = (res?.data?.data || []).map((item: any) => ({
        id: item.id, codeValue: item.serviceName?.nameCode || '',
        SubService: item.SubService || [], ...item
      }));
    });
  }

  onMainSubServiceDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const selectedServiceId = this.mainForm.get('mainSelectedService')?.value;
    if (!selectedServiceId) return;
    const endpoint = environment.baseUrls.api + this.endpoints.searchSubService;
    this.commonFunctionService.typeaheadDropdown(
      endpoint, searchTerm, 'name',
      { filters: { serviceMasterId: selectedServiceId }, sortBy: 'name', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      this.mainSubServiceOptions = (res?.data?.data || []).map((item: any) => ({
        id: item?.id, name: item?.name || item?.codeValue || '', ...item
      }));
    });
  }

  onMainJobDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const selectedSubServiceId = this.mainForm.get('mainSelectedSubService')?.value;
    if (!selectedSubServiceId) return;
    const endpoint = environment.baseUrls.api + this.endpoints.searchJob;
    this.commonFunctionService.typeaheadDropdown(
      endpoint, searchTerm, 'jobName.nameCode',
      {
        filters: { subServiceId: selectedSubServiceId },
        include: { TaskMaster: true, jobName: true },
        sortBy: 'jobName.nameCode', sortOrder: 'asc'
      }
    ).subscribe((res: any) => {
      // Apply mapJobOptions so filter and display both work correctly
      this.mainJobOptions = this.mapJobOptions(res?.data?.data || []);
    });
  }

  onPopupSubServiceDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const selectedServiceId = this.popupForm.get('popupSelectedService')?.value;
    if (!selectedServiceId) return;
    const endpoint = environment.baseUrls.api + this.endpoints.searchSubService;
    this.commonFunctionService.typeaheadDropdown(
      endpoint, searchTerm, 'name',
      { filters: { serviceMasterId: selectedServiceId }, sortBy: 'name', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      this.popupSubServiceOptions = (res?.data?.data || []).map((item: any) => ({
        id: item.id, name: item.name || item.codeValue || '', ...item
      }));
    });
  }

  onQuickCodeDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode;
    this.commonFunctionService.typeaheadDropdown(
      endpoint, searchTerm, 'codeValue',
      { filters: { codeType: 'JobMaster' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      this.quickCodeOptions = res?.data?.data || [];
    });
  }

  onInstructionDropdownTypeahead(event: any): void {
    this.loadInstructionOptions(event?.filter ?? '');
  }

  // ─── Dropdown Change Handlers ──────────────────────────────────────────────

  onServiceChange(): void { /* Not needed with reactive forms */ }

  onMainServiceChange(callback?: () => void): void {
    const selected = this.serviceOptions.find(s => s.id === this.mainForm.get('mainSelectedService')?.value);
    this.mainSubServiceOptions = selected?.SubService?.map((sub: any) => ({
      id: sub.id, name: sub.name || sub.codeValue || '', ...sub
    })) || [];
    this.mainForm.get('mainSelectedSubService')?.setValue(null);
    this.mainJobOptions = [];
    this.model.jobId = null;
    if (callback) callback();
  }

  onMainSubServiceChange(callback?: () => void): void {
    const subServiceId = this.mainForm.get('mainSelectedSubService')?.value;
    if (!subServiceId) {
      this.mainJobOptions = [];
      this.model.jobId = null;
      this.model.taskMaster = [];
      this.mainForm.get('jobId')?.setValue(null);
      if (callback) callback();
      return;
    }
    const url = environment.baseUrls.api + this.endpoints.searchJob;
    const payload = {
      include: {
        TaskMaster: { include: { taskActions: true, taskInstructions: true } },
        jobName: { include: { jobName: { select: { id: true, moduleName: true, codeValue: true } } } }
      },
      filters: { subServiceId },
      sortBy: 'jobName.jobName.codeValue',
      sortOrder: 'asc'
    };
    this.http.post(url, payload).subscribe((res: any) => {
      this.mainJobOptions = this.mapJobOptions(res?.data?.data || []);
      if (!this.isEditMode) {
        this.model.jobId = null;
        this.model.taskMaster = [];
        this.mainForm.get('jobId')?.setValue(null);
      }
      if (callback) callback();
    });
  }

  onJobChange(): void {
    this.model.jobId = this.mainForm.get('jobId')?.value || '';
    const selected = this.mainJobOptions.find((j: any) => j.id === this.model.jobId);
    this.model.taskMaster = Array.isArray(selected?.TaskMaster)
      ? selected.TaskMaster.map((t: any, idx: number) => this._mapTaskRow(t, idx))
      : [];
  }

  onPopupServiceChange(): void {
    const selected = this.serviceOptions.find(s => s.id === this.popupForm.get('popupSelectedService')?.value);
    this.popupSubServiceOptions = selected?.SubService?.map((sub: any) => ({
      id: sub.id, name: sub.name || sub.codeValue || '', ...sub
    })) || [];
    this.popupForm.get('popupSelectedSubService')?.setValue(null);
  }

  // ─── Add Job Dialog ────────────────────────────────────────────────────────

  openAddJobDialog(): void {
    this.showAddJobDialog = true;
    this.errorMessage = '';
    this.popupForm.reset();
    this.popupSubServiceOptions = [];
    this.loadQuickCodeOptions();
  }

  closeAddJobDialog(): void {
    this.showAddJobDialog = false;
    this.errorMessage = '';
    this.popupForm.reset();
    this.popupSubServiceOptions = [];
  }

  loadQuickCodeOptions(): void {
    const url = environment.baseUrls.api + this.endpoints.quickCode;
    this.http.post(url, { filters: { codeType: 'JobMaster' }, sortBy: 'codeValue', sortOrder: 'asc' })
      .subscribe((res: any) => this.quickCodeOptions = res?.data?.data || []);
  }

  saveNewJob(): void {
    const url = environment.baseUrls.api + this.endpoints.addJob;
    const payload = {
      subServiceId: this.popupForm.get('popupSelectedSubService')?.value,
      quickCodeId: this.popupForm.get('popupSelectedQuickCode')?.value,
      instructions: this.popupForm.get('popupInstructions')?.value,
      descriptions: this.popupForm.get('popupNewJobDescription')?.value,
      jobType: this.popupForm.get('popupJobType')?.value,
      sequence: this.popupForm.get('popupSequence')?.value
    };
    this.http.post(url, payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(this.t('common.jobAdded', 'Job added successfully.'));
        this.closeAddJobDialog();
        this.router.navigate(['/master/config/job']);
      },
      error: (err) => this.errorMessage = err?.error?.message || this.t('errorMessages.failedToAddJob', 'Failed to add job.')
    });
  }

  // ─── Task Table CRUD ───────────────────────────────────────────────────────

  addNewJobRoleRow(isDefaultAdd = false): void {
    const tasks = this.model?.taskMaster || [];
    if (this.activitySelected == null) {
      this.utilityService.showWarn(this.t('errorMessages.selectActivityToAdd', 'Please select an activity to add.'));
      return;
    }
    if (Array.isArray(tasks) && tasks.length > 0) {
      const last = tasks[tasks.length - 1];
      if (!isDefaultAdd && (last.editing || !last.name || !last.sequence)) {
        this.utilityService.showWarn(this.t('errorMessages.subModuleAddValidation', 'Please fill all fields in the current row before adding a new one.'));
        return;
      }
      const nameToCheck = last.name?.trim().toLowerCase();
      if (nameToCheck && tasks.slice(0, -1).some((t: any) => t.name?.trim().toLowerCase() === nameToCheck)) {
        this.utilityService.showWarn(this.t('errorMessages.duplicateTaskName', 'Duplicate task name is not allowed.'));
        return;
      }
    }
    if (!Array.isArray(this.model.taskMaster)) this.model.taskMaster = [];
    this.model.taskMaster.push({
      id: null,
      name: this.activitySelected?.name || '',
      repeat: this.activitySelected?.repeat || false,
      multiUser: this.activitySelected?.multiUser || false,
      mandatory: this.activitySelected?.mandatory || false,
      taskActions: this.activitySelected?.taskActions || [],
      taskInstructions: this.activitySelected?.taskInstructions || [],
      sequence: this.model.taskMaster.length + 1,
      editing: true
    });
    this.activitySelected = null;
    if (this.dataTable && this.model?.taskMaster) {
      setTimeout(() => {
        const totalRecords = this.model.taskMaster.length;
        const rows = this.dataTable.rows || 10;
        const lastPage = Math.ceil(totalRecords / rows) - 1;
        this.dataTable.reset();
        setTimeout(() => { this.dataTable.first = lastPage * rows; }, 50);
      }, 100);
    }
  }

  editJobRoleRow(task: any): void {
    this.model.taskMaster.forEach((t: any) => t.editing = false);
    task.editing = true;
  }

  saveJobRoleEdit(task: any): void {
    if (!task.name || !task.sequence) {
      this.utilityService.showWarn(this.t('errorMessages.fillAllFieldsBeforeSaving', 'Please fill all fields before saving.'));
      return;
    }
    const nameToCheck = task.name.trim().toLowerCase();
    const isDuplicate = (this.model.taskMaster || []).some(
      (t: any) => t !== task && t.name?.trim().toLowerCase() === nameToCheck
    );
    if (isDuplicate) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateTaskName', 'Duplicate task name is not allowed.'));
      return;
    }
    const payload = {
      name: task.name,
      repeat: !!task.repeat,
      multiUser: !!task.multiUser,
      mandatory: !!task.mandatory,
      sequence: task.sequence,
      jobMasterId: this.model.jobId,
      taskActions: task.taskActions || [],
      taskInstructions: task.taskInstructions || []
    };
    if (!task.id) {
      this.http.post(environment.baseUrls.api + this.endpoints.addTask, payload).subscribe({
        next: (res: any) => {
          if (res?.data?.id) task.id = res.data.id;
          task.editing = false;
          this.utilityService.showSuccess(this.t('common.taskAdded', 'Task added successfully'));
        },
        error: (err) => this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToAddTask', 'Failed to add task.'))
      });
    } else {
      this.http.put(environment.baseUrls.api + this.endpoints.updateTask + '/' + task.id, payload).subscribe({
        next: () => { task.editing = false; this.utilityService.showSuccess(this.t('common.taskUpdated', 'Task updated successfully')); },
        error: (err) => this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateTask', 'Failed to update task.'))
      });
    }
  }

  cancelJobRoleEdit(task: any): void {
    if (!task.id) {
      const idx = this.model.taskMaster.indexOf(task);
      if (idx > -1) this.model.taskMaster.splice(idx, 1);
    } else {
      task.editing = false;
    }
  }

  confirmDeleteJobRole(task: any, index: number): void {
    this.deleteTaskObj = task;
    this.deleteTaskIndex = index;
    this.showDeleteDialog = true;
  }

  handleDeleteConfirmed(): void {
    if (this.deleteTaskObj != null && this.deleteTaskIndex != null) {
      this.deleteJobRole(this.deleteTaskObj, this.deleteTaskIndex);
    }
    this.showDeleteDialog = false;
    this.deleteTaskObj = null;
    this.deleteTaskIndex = null;
  }

  handleDeleteCancelled(): void {
    this.showDeleteDialog = false;
    this.deleteTaskObj = null;
    this.deleteTaskIndex = null;
  }

  deleteJobRole(task: any, index: number): void {
    this.http.delete(environment.baseUrls.api + this.endpoints.deleteTask + '/' + task.id).subscribe({
      next: () => {
        if (Array.isArray(this.model.taskMaster)) this.model.taskMaster.splice(index, 1);
        this.utilityService.showSuccess(this.t('common.taskDeleted', 'Task deleted successfully'));
      },
      error: (err) => this.errorMessage = err?.error?.message || this.t('errorMessages.failedToDeleteTask', 'Failed to delete task.')
    });
  }

  // ─── Task Actions Dialog ───────────────────────────────────────────────────

  openTaskActionsDialog(taskActions: any[], task?: any): void {
    this.currentEditingTask = task || null;
    this.taskActionsArray.clear();
    (Array.isArray(taskActions) ? taskActions : [])
      .forEach(a => this.taskActionsArray.push(this.createTaskActionFormGroup(a)));
    this.showTaskActionsDialog = true;
  }

  addTaskAction(): void {
    this.taskActionsArray.push(this.createTaskActionFormGroup());
  }

  removeTaskAction(index: number): void {
    this.taskActionsArray.removeAt(index);
  }

  saveTaskActions(): void {
    if (this.taskActionsForm.invalid) {
      this.taskActionsArray.controls.forEach(c =>
        Object.values((c as FormGroup).controls).forEach(f => f.markAsTouched())
      );
      this.utilityService.showWarn(this.t('errorMessages.requiredValidation', 'Please fill all required fields.'));
      return;
    }
    if (this.currentEditingTask) {
      this.currentEditingTask.taskActions = this.taskActionsArray.value;
    }
    this.closeTaskActionsDialog();
    this.utilityService.showSuccess(this.t('common.taskActionsUpdated', 'Task actions updated successfully.'));
  }

  closeTaskActionsDialog(): void {
    this.showTaskActionsDialog = false;
    this.currentEditingTask = null;
    this.taskActionsArray.clear();
  }

  createTaskActionFormGroup(action?: any): FormGroup {
    return this.fb.group({
      id: [action?.id || null],
      actionType: [action?.actionType || null, Validators.required],
      actionText: [action?.actionText || '', Validators.required],
      mandatory: [action?.mandatory || false]
    });
  }

  // ─── Task Instructions Dialog ──────────────────────────────────────────────

  openTaskInstructionsDialog(taskInstructions: any[], task?: any): void {
    this.currentEditingTask = task || null;
    this.taskInstructionsArray.clear();
    (Array.isArray(taskInstructions) ? taskInstructions : [])
      .forEach(i => this.taskInstructionsArray.push(this.createTaskInstructionFormGroup(i)));
    this.showTaskInstructionsDialog = true;
  }

  addTaskInstruction(): void {
    this.taskInstructionsArray.push(this.createTaskInstructionFormGroup());
  }

  removeTaskInstruction(index: number): void {
    this.taskInstructionsArray.removeAt(index);
  }

  saveTaskInstructions(): void {
    if (this.taskInstructionsForm.invalid) {
      this.taskInstructionsArray.controls.forEach(c =>
        Object.values((c as FormGroup).controls).forEach(f => f.markAsTouched())
      );
      this.utilityService.showWarn(this.t('errorMessages.requiredValidation', 'Please fill all required fields.'));
      return;
    }
    if (this.currentEditingTask) {
      this.currentEditingTask.taskInstructions = this.taskInstructionsArray.value;
    }
    this.closeTaskInstructionsDialog();
    this.utilityService.showSuccess(this.t('common.taskInstructionsUpdated', 'Task instructions updated successfully.'));
  }

  closeTaskInstructionsDialog(): void {
    this.showTaskInstructionsDialog = false;
    this.currentEditingTask = null;
    this.taskInstructionsArray.clear();
  }

  createTaskInstructionFormGroup(instruction?: any): FormGroup {
    return this.fb.group({
      id: [instruction?.id || null],
      instructionId: [instruction?.instructionId || null, Validators.required],
      remarks: [instruction?.remarks || '']
    });
  }

  // ─── Instruction Options ───────────────────────────────────────────────────

  loadInstructionOptions(searchTerm = ''): void {
    if (searchTerm && searchTerm.length < 2) return;
    const url = environment.baseUrls.api + this.endpoints.getInstructions;
    const payload: any = {
      limit: 25, page: 1,
      sortBy: 'nameCode', sortOrder: 'asc',
      select: { id: true, name: true, nameCode: true, description: true },
      filters: { instructionType: { codeValue: 'Delivery' } }
    };
    if (searchTerm) payload.filters = { ...payload.filters, nameCode: { contains: searchTerm } };
    this.commonFunctionService.postApi(url, payload).subscribe({
      next: (res: any) => {
        this.instructionOptions = (res?.data?.data || []).map((item: any) => ({
          label: item.nameCode, value: item.id, data: item
        }));
      },
      error: () => { }
    });
  }
}