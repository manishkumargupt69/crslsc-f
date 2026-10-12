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
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-upsert-activity-form',
  standalone: true,
  imports: [
    CommonModule, DialogModule, DropdownModule, TableModule,
    ButtonModule, InputTextModule, FormsModule, ReactiveFormsModule,
    CheckboxModule, primeNgModules
  ],
  templateUrl: './upsert-activity-form.component.html',
  styleUrl: './upsert-activity-form.component.scss'
})
export class UpsertActivityFormComponent implements OnInit {

  @ViewChild('dataTable') dataTable!: Table;

  // ─── Endpoints ─────────────────────────────────────────────────────────────
  endpoints = {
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
  get jobTypeOptions() {
    return [
      { label: this.t('label.transport', 'TRANSPORT'), value: 'TRANSPORT' },
      { label: this.t('label.nonTransport', 'NON_TRANSPORT'), value: 'NON_TRANSPORT' }
    ];
  }

  get actionTypeOptions() {
    return [
      { label: this.t('label.pre', 'PRE'), value: 'PRE' },
      { label: this.t('label.during', 'DURING'), value: 'DURING' },
      { label: this.t('label.post', 'POST'), value: 'POST' }
    ];
  }

  // ─── Forms ─────────────────────────────────────────────────────────────────
  taskActionsForm: FormGroup;
  taskInstructionsForm: FormGroup;
  popupForm!: FormGroup;
  mainForm!: FormGroup;

  // ─── State ─────────────────────────────────────────────────────────────────
  isEditMode = false;
  isMobile = false;
  loading = true;
  editingRow: any = null;
  model: any = { jobNameId: '', jobRoles: [], taskMaster: [] };
  currentEditingTask: any = null;

  // Dialog visibility
  showTaskActionsDialog = false;
  showTaskInstructionsDialog = false;
  showDeleteDialog = false;
  showAddJobDialog = false;

  // Dynamic dropdown options
  mainJobOptions: any[] = [];
  quickCodeOptions: any[] = [];
  instructionOptions: any[] = [];
  activityOptions: any[] = [];
  activitySelected: any = null;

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
  private translationService = inject(TranslationService);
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

    this.loadInstructionOptions();
    this.loadActivityOptions();

    // ── Form setup ──
    this.popupForm = new FormGroup({
      popupSelectedQuickCode: new FormControl(null),
      popupJobType: new FormControl(null),
      popupNewJobDescription: new FormControl(''),
      popupInstructions: new FormControl(''),
      popupSequence: new FormControl(null),
      popupMandatory: new FormControl(true)
    });

    this.mainForm = new FormGroup({
      jobNameId: new FormControl(null),
      taskMaster: new FormArray([])
    });

    // ── Prefill from navigation state ──
    const nav = window.history.state;
    const navRow = nav?.row ?? null;

    if (navRow) {
      this.isEditMode = true;
      this._prefillFromNavRow(navRow);

      const taskData = this.navigationDataService.getData();
      if (taskData && taskData.name && taskData.sequence && !taskData.jobName) {
        this.model.taskMaster = [this._mapTaskRow(taskData)];
      }
    }

    this.loading = false;
  }

  // ─── Prefill Helpers ───────────────────────────────────────────────────────

  private _prefillFromNavRow(navRow: any): void {
    this.mainJobOptions = this.mapJobOptions([navRow]);
    this.mainForm.get('jobNameId')?.setValue(navRow.id);
    this.model.jobNameId = navRow.id;

    this.model.taskMaster = Array.isArray(navRow.TaskMaster)
      ? navRow.TaskMaster.map((t: any, idx: number) => this._mapTaskRow(t, idx))
      : [];
  }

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

  private mapJobOptions(jobs: any[]): any[] {
    return (jobs || []).map(j => ({ ...j, _jobLabel: j?.jobName?.codeValue || '' }));
  }

  // ─── Utility ───────────────────────────────────────────────────────────────

  checkMobile(): void {
    this.isMobile = window.innerWidth <= 965;
  }

  goBack(): void {
    this.router.navigate(['/master/config/job-form']);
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

  // ─── Typeahead Handlers ────────────────────────────────────────────────────

  onMainJobDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + this.endpoints.searchJob;
    this.commonFunctionService.typeaheadDropdown(
      endpoint, searchTerm, 'jobName.nameCode',
      {
        include: { TaskMaster: true, jobName: true },
        sortBy: 'jobName.nameCode', sortOrder: 'asc'
      }
    ).subscribe((res: any) => {
      this.mainJobOptions = this.mapJobOptions(res?.data?.data || []);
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

  onJobChange(): void {
    this.model.jobNameId = this.mainForm.get('jobNameId')?.value || '';
    const selected = this.mainJobOptions.find((j: any) => j.id === this.model.jobNameId);
    this.model.taskMaster = Array.isArray(selected?.TaskMaster)
      ? selected.TaskMaster.map((t: any, idx: number) => this._mapTaskRow(t, idx))
      : [];
  }

  // ─── Add Job Dialog ────────────────────────────────────────────────────────

  openAddJobDialog(): void {
    this.showAddJobDialog = true;
    this.errorMessage = '';
    this.popupForm.reset();
    this.loadQuickCodeOptions();
  }

  closeAddJobDialog(): void {
    this.showAddJobDialog = false;
    this.errorMessage = '';
    this.popupForm.reset();
  }

  loadQuickCodeOptions(): void {
    const url = environment.baseUrls.api + this.endpoints.quickCode;
    this.http.post(url, { filters: { codeType: 'JobMaster' }, sortBy: 'codeValue', sortOrder: 'asc' })
      .subscribe((res: any) => this.quickCodeOptions = res?.data?.data || []);
  }

  saveNewJob(): void {
    const url = environment.baseUrls.api + this.endpoints.addJob;
    const payload = {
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
        this.router.navigate(['/master/config/job-form']);
      },
      error: (err) => this.errorMessage = err?.error?.message || this.t('errorMessages.failedToAddJob', 'Failed to add job.')
    });
  }

  // ─── Task Table CRUD ───────────────────────────────────────────────────────

  addNewJobRoleRow(): void {
    const tasks = this.model?.taskMaster || [];
    if (Array.isArray(tasks) && tasks.length > 0) {
      const last = tasks[tasks.length - 1];
      if (last.editing || !last.name || !last.sequence) {
        this.utilityService.showWarn(this.t('errorMessages.fillAllFieldsInCurrentRow', 'Please fill all fields in the current row before adding a new one.'));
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
      jobMasterDataId: this.model.jobNameId,
      taskActions: task.taskActions || [],
      taskInstructions: task.taskInstructions || []
    };
    if (!task.id) {
      this.http.post(environment.baseUrls.api + this.endpoints.addTask, payload).subscribe({
        next: (res: any) => {
          if (res?.data?.id) task.id = res.data.id;
          task.editing = false;
          this.utilityService.showSuccess(this.t('common.taskAdded', 'Task added successfully.'));
        },
        error: (err) => this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToAddTask', 'Failed to add task.'))
      });
    } else {
      this.http.put(environment.baseUrls.api + this.endpoints.updateTask + '/' + task.id, payload).subscribe({
        next: () => { task.editing = false; this.utilityService.showSuccess(this.t('common.taskUpdated', 'Task updated successfully.')); },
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
        this.utilityService.showSuccess(this.t('common.taskDeleted', 'Task deleted successfully.'));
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
      this.utilityService.showWarn(this.t('errorMessages.fillAllRequiredFields', 'Please fill all required fields.'));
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
      this.utilityService.showWarn(this.t('errorMessages.fillAllRequiredFields', 'Please fill all required fields.'));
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
    };
    if (searchTerm) payload.filters = { nameCode: { contains: searchTerm } };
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