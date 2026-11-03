import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { CommonModule } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';
import { FileUploadConfig, SimpleDocumentUploadComponent } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { TextareaModule } from 'primeng/textarea';
import { EditorModule } from 'primeng/editor';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { APPLICATION_ENDPOINTS, DEPARTMENT_ENDPOINTS, EMPLOYEE_ENDPOINTS, PROBLEM_TYPE_ENDPOINTS, PROCESS_MASTER_ENDPOINTS, QUICK_CODE_ENDPOINTS, SUB_PROCESS_FORM_ENDPOINTS } from '@/apiEndPoint';
import { TicketService } from '../../ticket.service';
import { SupportTicketService } from '@/pages/masterData/supportTicket/support-ticket.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-support-ticket-form',
  standalone: true,
  imports: [LazyDropdownComponent, CommonModule, ReactiveFormsModule, SimpleDocumentUploadComponent, InputTextModule, ButtonModule, DropdownModule, CheckboxModule, TextareaModule, EditorModule],
  templateUrl: './support-ticket-form.component.html',
  styleUrl: './support-ticket-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class SupportTicketFormComponent implements OnInit {
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  editForm!: FormGroup;
  get typeOptions(): any[] {
    return [
      { label: this.t('label.bug', 'Bug'), value: 'BUG' },
      { label: this.t('label.enhancement', 'Enhancement'), value: 'ENHANCEMENT' },
      { label: this.t('label.dataRequest', 'Data Request'), value: 'DATA_REQUEST' },
      { label: this.t('label.other', 'Other'), value: 'OTHER' }
    ];
  }
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  isEditMode = false;
  ticketId: string | null = null;
  displayDocumentArray: any[] = [];
  uploadedFiles: any[] = [];
  selectedApplicationData: any = null;

  // New properties for view mode
  ticketDetails: any = null;
  assignedToName: string = '';
  statusName: string = '';
  ticketHistory: any[] = [];
  ticketNumber: string = '';
  showHistoryDialog: boolean = false;
  selectedHistoryChanges: any[] = [];
  selectedReportedByOption: any = null;
  selectedDepartmentOption: any = null;
  selectedProcessOption: any = null;
  selectedTicketOwnerOption: any = null;
  selectedSubProcessOption: any = null;
  selectedProblemTypeOption: any = null;
  selectedApplicationOption: any = null;
  selectedAppEnvironmentOption: any = null;
  selectedPriorityOption: any = null;
  selectedSeverityOption: any = null;
  quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  employeeEndpoint = EMPLOYEE_ENDPOINTS.GET_ALL;
  applicationEndpoint = APPLICATION_ENDPOINTS.GET_ALL;
  departmentEndpoint = DEPARTMENT_ENDPOINTS.GET_ALL;
  processEndpoint = PROCESS_MASTER_ENDPOINTS.GET_ALL;
  subProcessEndpoint = SUB_PROCESS_FORM_ENDPOINTS.GET_ALL;
  problemTypeEndpoint = PROBLEM_TYPE_ENDPOINTS.GET_ALL;
  ticketOwnerEndpoint = EMPLOYEE_ENDPOINTS.GET_ALL;

  fileUploadConfig: FileUploadConfig = {
    maxFileSize: 25, // in MB
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: true
  };

  // documentTypeOptionsConfig: any = {
  //   apiUrl: environment.baseUrls.api + 'quick/search-generalCode',
  //   payload: {
  //     filters: { codeType: 'ContractDocument' },
  //     sortBy: 'codeValue',
  //     sortOrder: 'asc'
  //   },
  //   labelField: 'codeValue',
  //   valueField: 'id'
  // };

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private ticketService: TicketService,
    private supportTicketService: SupportTicketService
  ) { }

  returnUrl: string = '';

  ngOnInit(): void {
    this.initForm();
    this.setupConditionalValidations();
    this.setupAppUrlAutoPopulation();

    const state = window.history.state;
    if (state && state.returnUrl) {
      this.returnUrl = state.returnUrl;
    }
    if (state && state.row && state.row.id) {
      this.isEditMode = true;
      this.ticketId = state.row.id;
      this.addEditType = 'Update';
      this.getSupportTicketDetails(state.row.id);
    } else {
      this.addEditType = 'Save';
    }
    if (state && state.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  initForm(): void {
    this.editForm = this.fb.group({
      referenceNumber: [''],
      reportedById: [null, Validators.required],
      appEnvironmentId: [''],
      appUrl: [''],
      applicationId: ['', Validators.required],
      type: ['', Validators.required],
      typeSummary: ['', Validators.required],
      typeDetails: ['', Validators.required],
      processId: ['', Validators.required],
      subProcessId: [''],
      departmentId: ['', Validators.required],
      priorityId: ['', Validators.required],
      severityId: ['', Validators.required],
      remarks: [''],
      problemTypeId: ['', Validators.required],
      ticketOwnerId: ['', Validators.required]
    });
  }

  setupAppUrlAutoPopulation(): void {
    this.editForm.get('applicationId')?.valueChanges.subscribe((appId) => {
      const envId = this.editForm.get('appEnvironmentId')?.value;
      if (appId && envId) {
        this.populateAppUrl(envId, appId);
      } else if (!appId) {
        this.editForm.patchValue({ appUrl: '' }, { emitEvent: false });
      }
    });

    // Listen to appEnvironmentId changes
    this.editForm.get('appEnvironmentId')?.valueChanges.subscribe((envId) => {
      const appId = this.editForm.get('applicationId')?.value;
      if (envId && appId) {
        this.populateAppUrl(envId, appId);
      } else if (!envId) {
        this.editForm.patchValue({ appUrl: '' }, { emitEvent: false });
      }
    });
  }

  get processPayload(): any {
    const departmentId = this.editForm?.get('departmentId')?.value;
    return {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { nameCode: true, id: true },
      ...(departmentId ? { filters: { departmentId: { equals: departmentId } } } : {})
    };
  }

  get subProcessPayload(): any {
    const processId = this.editForm?.get('processId')?.value;
    return {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { nameCode: true, id: true },
      ...(processId ? { filters: { processId: { equals: processId } } } : {})
    };
  }

  get problemTypePayload(): any {
    const departmentId = this.editForm?.get('departmentId')?.value;
    const processId = this.editForm?.get('processId')?.value;
    return {
      sortBy: 'name',
      sortOrder: 'asc',
      select: { name: true, id: true },
      ...(departmentId && processId ? { filters: { departmentId, processId } } : {})
    };
  }

  get priorityPayload(): any {
    return { filters: { codeType: 'Priority' }, sortBy: 'codeValue', sortOrder: 'asc', select: { codeValue: true, id: true } };
  }

  get severityPayload(): any {
    return { filters: { codeType: 'SupportTicketSeverity' }, sortBy: 'codeValue', sortOrder: 'asc', select: { codeValue: true, id: true } };
  }

  get appEnvironmentPayload(): any {
    return { filters: { codeType: 'AppEnv' }, sortBy: 'codeValue', sortOrder: 'asc', select: { codeValue: true, id: true } };
  }

  get ticketOwnerPayload(): any {
    const departmentId = this.editForm?.get('departmentId')?.value;
    return {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { nameCode: true, id: true },
      ...(departmentId ? { filters: { departmentId: { equals: departmentId } } } : {})
    };
  }

  setupConditionalValidations(): void {
    // Listen to applicationId changes to make appEnvironmentId and appUrl mandatory
    this.editForm.get('applicationId')?.valueChanges.subscribe((applicationId) => {
      const appEnvControl = this.editForm.get('appEnvironmentId');
      const appUrlControl = this.editForm.get('appUrl');

      if (applicationId) {
        appEnvControl?.setValidators([Validators.required]);
        appUrlControl?.setValidators([Validators.required]);
      } else {
        appEnvControl?.clearValidators();
        appUrlControl?.clearValidators();
      }
      appEnvControl?.updateValueAndValidity({ emitEvent: false });
      appUrlControl?.updateValueAndValidity({ emitEvent: false });
    });
  }

  populateAppUrl(envId: string, appId: string): void {
    const selectedEnv = this.selectedAppEnvironmentOption;

    if (!selectedEnv) {
      console.warn('Environment not found in options');
      return;
    }

    // Fetch application details to get URLs
    this.supportTicketService
      .getApplication({
        filters: { id: { equals: appId } },
        page: 1,
        limit: 1,
        select: {
          id: true,
          applicationName: true,
          applicationDevURL: true,
          applicationStagingURL: true,
          applicationProdURL: true
        }
      })
      .subscribe({
        next: (res: any) => {
          const appData = res?.data?.data?.[0];

          if (!appData) {
            console.warn('Application data not found');
            return;
          }

          this.selectedApplicationData = appData;

          let urlToSet = '';

          // Map environment codeValue to corresponding URL field
          const envCodeValue = (selectedEnv.codeValue || selectedEnv.label || '').toLowerCase().trim();

          if (envCodeValue === 'dev' || envCodeValue === 'development') {
            urlToSet = appData.applicationDevURL || '';
          } else if (envCodeValue === 'prod' || envCodeValue === 'production') {
            urlToSet = appData.applicationProdURL || '';
          } else if (envCodeValue === 'test' || envCodeValue === 'staging' || envCodeValue === 'uat') {
            urlToSet = appData.applicationStagingURL || '';
          }

          this.editForm.patchValue({ appUrl: urlToSet }, { emitEvent: false });
        },
        error: (err) => {
          console.error('Error fetching application:', err);
        }
      });
  }

  getSupportTicketDetails(id: string): void {
    if (!id) return;

    const apiPayload = {
      page: 1,
      limit: 10,
      include: {
        attachments: true,
        priority: { select: { codeValue: true } },
        severity: { select: { codeValue: true } },
        // statusQuick: { select: { codeValue: true } },
        assignedTo: { select: { nameCode: true } },
        process: { select: { nameCode: true } },
        subProcess: { select: { nameCode: true } },
        department: { select: { nameCode: true } },
        problemType: { select: { name: true } },
        appEnvironment: { select: { codeValue: true } },
        resolvedBy: { select: { id: true, nameCode: true, email: true } },
        reportedBy: { select: { id: true, nameCode: true } },
        ticketOwner: { select: { nameCode: true } },
        status: { select: { codeValue: true } },
        company: { select: { nameCode: true } },
        application: {
          select: {
            applicationName: true,
            applicationDevURL: true,
            applicationStagingURL: true,
            applicationProdURL: true
          }
        },
        history: {
          include: {
            changedByUser: { select: { nameCode: true } }
          }
        }
      }
    };

    // Use detailSupportTicket API from service
    this.ticketService.detailSupportTicket(id, apiPayload).subscribe((res: any) => {
      const ticketData = res?.data;
      this.ticketDetails = ticketData;

      // Extract view-only information
      this.ticketNumber = ticketData?.ticketNumber || '';
      this.assignedToName = ticketData?.assignedTo?.nameCode || '';
      this.statusName = ticketData?.status?.codeValue || '';
      this.ticketHistory = ticketData?.history?.sort((a: any, b: any) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime()) || [];

      this.patchFormWithInitialValue(ticketData);
    });
  }

  patchFormWithInitialValue(initialValue: any): void {
    if (!initialValue) return;
    this.selectedReportedByOption = initialValue.reportedBy
      ? { ...initialValue.reportedBy, id: initialValue.reportedById }
      : null;

    this.selectedDepartmentOption = initialValue.department
      ? { ...initialValue.department, id: initialValue.departmentId }
      : null;

    this.selectedProcessOption = initialValue.process
      ? { ...initialValue.process, id: initialValue.processId }
      : null;

    this.selectedSubProcessOption = initialValue.subProcess
      ? { ...initialValue.subProcess, id: initialValue.subProcessId }
      : null;

    this.selectedPriorityOption = initialValue.priority
      ? { ...initialValue.priority, id: initialValue.priorityId }
      : null;

    this.selectedSeverityOption = initialValue.severity
      ? { ...initialValue.severity, id: initialValue.severityId }
      : null;

    this.selectedApplicationOption = initialValue.application
      ? { ...initialValue.application, id: initialValue.applicationId }
      : null;

    this.selectedProblemTypeOption = initialValue.problemType
      ? { ...initialValue.problemType, id: initialValue.problemTypeId }
      : null;

    this.selectedAppEnvironmentOption = initialValue.appEnvironment
      ? { ...initialValue.appEnvironment, id: initialValue.appEnvironmentId }
      : null;

    this.selectedTicketOwnerOption = initialValue.ticketOwner
      ? { ...initialValue.ticketOwner, id: initialValue.ticketOwnerId }
      : null;

    this.editForm.patchValue({
      referenceNumber: initialValue.referenceNumber || '',
      reportedById: initialValue.reportedById || null,
      appEnvironmentId: initialValue.appEnvironmentId || '',
      appUrl: initialValue.appUrl || '',
      applicationId: initialValue.applicationId || '',
      type: initialValue.type || '',
      typeSummary: initialValue.typeSummary || '',
      typeDetails: initialValue.typeDetails || '',
      departmentId: initialValue.departmentId || null,
      ticketOwnerId: initialValue.ticketOwnerId || null,
      processId: initialValue.processId || null,
      subProcessId: initialValue.subProcessId || null,
      priorityId: initialValue.priorityId || null,
      severityId: initialValue.severityId || null,
      remarks: initialValue.remarks || '',
      problemTypeId: initialValue.problemTypeId || null
    }, { emitEvent: false });

    if (initialValue.attachments && Array.isArray(initialValue.attachments)) {
      this.displayDocumentArray = initialValue.attachments;
    }

    this.editForm.updateValueAndValidity();
  }

  onFilesChange(files: any[]): void {
    const newFiles = files.filter((f) => f && f.originalFile);
    if (newFiles && newFiles.length) {
      // Add metadata from parent form if needed
      this.uploadedFiles = newFiles.map((file) => ({
        ...file,
        documentType: 'SUPPORT_TICKET',
        documentNumber: 'TKT101',
        description: 'Support ticket attachment'
      }));
    }
  }

  onFilePreview(file: any): void {
    // Implement preview logic if needed
  }

  onFileDownload(file: any): void {
    // Implement download logic if needed
  }

  onFileDelete(fileId: string): void {
    // File deletion is handled in the file-upload component
  }

  cleanPayload(payload: any): any {
    // Remove problemTypeId from payload as it's only for UI
    // const cleanedPayload = payload;

    return Object.fromEntries(Object.entries(payload).filter(([key, value]) => value !== null && value !== '' && value !== undefined));
  }

  onSubmit(): void {
    if (!this.editForm.valid) return;

    const formValue = this.editForm.value;
    let payload = this.cleanPayload(formValue);

    // Prepare FormData
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));

    // Append files
    this.uploadedFiles.length &&
      (this.uploadedFiles || []).forEach((item, idx) => {
        const uniqueId = item.id;
        const meta = { ...item, uniqueId };
        const fileName = item.originalFile instanceof File ? item.originalFile.name : 'unnamed_blob';
        formData.append('files', item.originalFile, `${uniqueId}_${fileName}`);
        formData.append(`filesMeta`, JSON.stringify(meta));
      });
    const request$ = this.isEditMode && this.ticketId ? this.ticketService.updateSupportTicket(this.ticketId, formData) : this.ticketService.addSupportTicket(formData);
    request$.subscribe({
      next: () => {
        if (this.returnUrl) {
          this.router.navigateByUrl(this.returnUrl);
        } else {
          this.router.navigate(['/operations/ticket/support-ticket']);
        }
      },
      error: (err: any) => {
      }
    });
  }

  onCancel(): void {
    if (this.returnUrl) {
      this.router.navigateByUrl(this.returnUrl);
    } else {
      this.router.navigate(['/operations/ticket/support-ticket']);
    }
  }

  onReset(): void {
    this.editForm.reset();
    if (!this.isEditMode) {
      this.editForm.patchValue({ emitEvent: false });
    }
    this.selectedDepartmentOption = null;
    this.selectedProcessOption = null;
    this.selectedSubProcessOption = null;
    this.selectedProblemTypeOption = null;
    this.selectedApplicationOption = null;
    this.selectedAppEnvironmentOption = null;
    this.selectedPriorityOption = null;
    this.selectedSeverityOption = null;
    this.selectedTicketOwnerOption = null;
    this.uploadedFiles = [];
    this.displayDocumentArray = [];
  }

  onDepartmentValueChange(departmentId: any): void {
    this.editForm.get('departmentId')?.setValue(departmentId);
    this.editForm.patchValue({ processId: null, subProcessId: null, problemTypeId: null, ticketOwnerId: null });
    this.selectedProcessOption = null;
    this.selectedSubProcessOption = null;
    this.selectedProblemTypeOption = null;
  }

  onDepartmentSelect(option: any): void {
    this.selectedDepartmentOption = option;
  }

  onProcessValueChange(processId: any): void {
    this.editForm.get('processId')?.setValue(processId);
    this.editForm.patchValue({ subProcessId: null, problemTypeId: null });
    this.selectedSubProcessOption = null;
    this.selectedProblemTypeOption = null;
  }

  onProcessSelect(option: any): void {
    this.selectedProcessOption = option;
  }

  onTicketOwnerSelect(option: any): void {
    this.selectedTicketOwnerOption = option;
  }

  onSubProcessValueChange(subProcessId: any): void {
    this.editForm.get('subProcessId')?.setValue(subProcessId);
  }

  onSubProcessSelect(option: any): void {
    this.selectedSubProcessOption = option;
  }

  onProblemTypeValueChange(problemTypeId: any): void {
    this.editForm.get('problemTypeId')?.setValue(problemTypeId);
  }

  onProblemTypeSelect(option: any): void {
    this.selectedProblemTypeOption = option;
  }

  onApplicationValueChange(applicationId: any): void {
    this.editForm.get('applicationId')?.setValue(applicationId);
  }

  onTicketOwnerValueChange(ticketOwnerId: any): void {
    this.editForm.get('ticketOwnerId')?.setValue(ticketOwnerId);
  }

  onApplicationSelect(option: any): void {
    this.selectedApplicationOption = option;
  }

  onAppEnvironmentValueChange(appEnvironmentId: any): void {
    this.editForm.get('appEnvironmentId')?.setValue(appEnvironmentId);
  }

  onAppEnvironmentSelect(option: any): void {
    this.selectedAppEnvironmentOption = option;
    const appId = this.editForm.get('applicationId')?.value;
    const envId = this.editForm.get('appEnvironmentId')?.value;
    if (appId && envId && option) {
      this.populateAppUrl(envId, appId);
    }
  }

  onPriorityValueChange(priorityId: any): void {
    this.editForm.get('priorityId')?.setValue(priorityId);
  }

  onPrioritySelect(option: any): void {
    this.selectedPriorityOption = option;
  }

  onSeverityValueChange(severityId: any): void {
    this.editForm.get('severityId')?.setValue(severityId);
  }

  onSeveritySelect(option: any): void {
    this.selectedSeverityOption = option;
  }

  onReportedByValueChange(reportedById: any): void {
    this.editForm.get('reportedById')?.setValue(reportedById);
  }

  onReportedBySelect(option: any): void {
    this.selectedReportedByOption = option;
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  parseHistoryChanges(changes: any): any {
    try {
      if (typeof changes === 'string') {
        return JSON.parse(changes);
      }
      return changes || {};
    } catch (e) {
      return { action: changes };
    }
  }

  openHistoryDialog(changes: any): void {
    const parsedChanges = this.parseHistoryChanges(changes);
    this.selectedHistoryChanges = [];

    Object.keys(parsedChanges).forEach((key) => {
      if (key === 'action' || key === 'ticketNumber') return;

      const change = parsedChanges[key];

      if (typeof change === 'object' && change !== null) {
        if (change.from !== undefined || change.to !== undefined) {
          this.selectedHistoryChanges.push({
            field: this.formatFieldName(key),
            from: change.from ?? 'N/A',
            to: change.to ?? 'N/A'
          });
        }
      } else {
        this.selectedHistoryChanges.push({
          field: this.formatFieldName(key),
          from: 'N/A',
          to: change ?? 'N/A'
        });
      }
    });

    this.showHistoryDialog = true;
  }

  formatFieldName(fieldName: string): string {
    // Convert camelCase to Title Case with spaces
    return fieldName
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase())
      .trim();
  }

  closeHistoryDialog(): void {
    this.showHistoryDialog = false;
    this.selectedHistoryChanges = [];
  }
}
