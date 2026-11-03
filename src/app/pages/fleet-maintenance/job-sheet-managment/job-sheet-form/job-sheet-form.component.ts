import { TranslationService } from '@/core/i18n/translation.service';
import {
  Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef, Input, Output, EventEmitter, OnChanges, SimpleChanges, ViewChild, effect
} from '@angular/core';
import {
  FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule, FormsModule
} from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { JobSheetFacadeService, VehicleDropdowType } from './job-sheet-facade.service';
import { buildUpdatePayload, formatToISODate } from './job-sheet-utils';
import { StepperComponent } from '@/shared/components/stepper/stepper.component';
import type { StepChangeEvent } from '@/shared/components/stepper/stepper.interfaces';

import { ConfirmationService, MessageService } from 'primeng/api';
import { debounceTime } from 'rxjs/operators';
import { MaterialAgainstJobsheetService } from '@/pages/operations/Fleet-operations/material-against-jobsheet/material-against-jobsheet.service';
import { JobSheetFormStore } from './job-sheet-form.store';

import { Step1BasicInfoComponent } from './steps/step1-basic-info/step1-basic-info.component';
import { Step2ComplaintsComponent } from './steps/step2-complaints/step2-complaints.component';
import { Step3OrmComponent } from './steps/step3-orm/step3-orm.component';
import { Step4PreventiveComponent } from './steps/step4-preventive/step4-preventive.component';
import { Step6MaterialComponent } from './steps/step6-material/step6-material.component';
import { Step6ToolsVerificationComponent } from './steps/step6-tools-verification/step6-tools-verification.component';
import { Step7DocumentAttachmentComponent } from './steps/step7-document-attachment/step7-document-attachment.component';
import { Step7MissedPreventiveComponent } from './steps/step7-missed-preventive/step7-missed-preventive.component';
import { Step8ReviewComponent } from './steps/step8-review/step8-review.component';
import { JobSheetSummaryHeaderComponent } from './job-sheet-summary-header/job-sheet-summary-header.component';
import { PrintPreviewModalComponent } from '@/shared/print-preview-modal/print-preview-modal.component';
import { PrintConfig } from '@/shared/services/print-preview.service';
import { JOB_SHEET_MANAGMENT_ENDPOINTS } from '@/apiEndPoint';

import type {
  StepConfig, DropdownOption,
  PreventiveMaintenanceItem,
  JobSheetToolPayload
} from './job-sheet.interfaces';

@Component({
  selector: 'app-job-sheet-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    primeNgModules,
    StepperComponent,
    Step1BasicInfoComponent,
    Step2ComplaintsComponent,
    Step3OrmComponent,
    Step4PreventiveComponent,
    Step6MaterialComponent,
    Step6ToolsVerificationComponent,
    Step7DocumentAttachmentComponent,
    Step7MissedPreventiveComponent,
    Step8ReviewComponent,
    JobSheetSummaryHeaderComponent,
    PrintPreviewModalComponent,
  ],
  providers: [JobSheetFormStore, MessageService, ConfirmationService],
  templateUrl: './job-sheet-form.component.html',
  styleUrl: './job-sheet-form.component.scss'
})
export class JobSheetFormComponent implements OnInit, OnChanges {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private facade = inject(JobSheetFacadeService);
  private materialAgainstJobsheetService = inject(MaterialAgainstJobsheetService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);
  private lastJobSheetNoFetched = false;

  // ── Cascade-reset: previous-value snapshots ──────────────────────────────
  /** Snapshot of vehicleId taken just before user attempts to change it */
  private _prevVehicleId: any = null;
  /** Snapshot of vehicleInDate taken just before user changes it */
  private _prevVehicleInDate: any = null;
  /**
   * True while the form is being patched programmatically (e.g. on load/edit).
   * Prevents field-change confirmation dialogs from firing during data pre-fill.
   */
  private _suppressFieldChangeConfirm = false;
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  /** Central state store — provided at this component level, not global */
  readonly store = inject(JobSheetFormStore);

  @ViewChild(Step4PreventiveComponent) step4PreventiveComponent?: Step4PreventiveComponent;
  @ViewChild(Step6MaterialComponent) step6MaterialComponent?: Step6MaterialComponent;

  @Input() jobSheetId: string | null = null;
  @Input() viewOnly = false;
  @Input() returnUrl = '/fleet-maintenance/job-sheet';
  @Input() showActions = true;

  @Output() cancelClicked = new EventEmitter<void>();

  // ── Dropdown options (owned by parent, passed down as inputs) ─────────────
  locationOptions: DropdownOption[] = [];
  jobSheetTypeOptions: DropdownOption[] = [];
  vehicleOptions: VehicleDropdowType[] = [];
  selectedVehicleOption: any = null;
  workshopTypeOptions: DropdownOption[] = [
    { label: 'Own', value: 'OWN' },
    { label: 'Outside', value: 'OUTSIDE' }
  ];
  workshopOptions: DropdownOption[] = [];
  supervisorOptions: DropdownOption[] = [];
  tyreSupervisorOptions: DropdownOption[] = [];
  workGroupOptions: DropdownOption[] = [];
  workGroupsLoaded = false;
  workItemOptions: DropdownOption[] = [];
  storeOptions: DropdownOption[] = [];

  hubSupervisorRoleName = '';
  tyreSupervisorRoleName = '';
  selectedLocationCompanyId: string | null = null;

  selectedLocationOption: any = null;
  selectedTypeOption: any = null;
  selectedWorkshopOption: any = null;
  selectedStoreOption: any = null;
  selectedSupervisorOption: any = null;
  selectedTyreSupervisorOption: any = null;

  existingFiles: any[] = [];

  // ── Step 3 (ORM) state ────────────────────────────────────────────────────
  ormLoading = false;
  ormList: any[] = [];
  ormVerifyingIds = new Set<string>();

  ormFileUploadConfig = {
    showPreview: true,
    showDownload: true,
    showDelete: false,
    viewMode: 'both' as const,
    groupByDocumentType: true
  };

  // ── Step 4 (PM) state ─────────────────────────────────────────────────────
  pmLoading = false;
  showPmFormPanel = false;
  editingPmIndex: number | null = null;
  filteredDialogWorkItemOptions: DropdownOption[] = [];

  // ── Step 5 (Mechanic) state ───────────────────────────────────────────────
  showMechanicFormPanel = false;
  filteredMechanicOptions: DropdownOption[] = [];
  selectedMechanicDetails: any = null;
  missingSkillGroups: string[] = [];

  // ── Step 6 (Material) state ───────────────────────────────────────────────
  materialItemGroupOptions: DropdownOption[] = [];
  materialItemSubGroupOptions: DropdownOption[] = [];
  materialItemOptions: DropdownOption[] = [];
  uomOptions: DropdownOption[] = [];
  showMaterialFormPanel = false;
  editingMaterialIndex: number | null = null;
  materialLoading = false;



  // Issue History Dialog state
  issueHistoryDialogVisible = false;
  issueHistoryLoading = false;
  issueHistoryLoadingId: string | null = null;
  selectedItemHistory: Array<{ issueQty: number; issuedBy: string; remarks: string; issuedAt: string }> = [];
  selectedItemHistoryLabel = '';
  selectedItemTotalRequired = 0;
  selectedItemTotalIssued = 0;

  private materialIssueDetailsLoaded = false;

  // ── Wizard config ──────────────────────────────────────────────────────────
  steps: StepConfig[] = [
    { index: 1, label: 'Vehicle & Job Details', key: 'basic_info', icon: 'pi pi-truck' },
    { index: 2, label: 'Driver Complaints', key: 'step_complaints', icon: 'pi pi-comment' },
    { index: 3, label: 'On-Road Maintenance', key: 'step_orm', icon: 'pi pi-exclamation-triangle' },
    { index: 4, label: 'Work List', key: 'step_preventive', icon: 'pi pi-shield' },
    { index: 5, label: 'Material Requirements', key: 'step_material', icon: 'pi pi-box' },
    { index: 6, label: 'Tools Verification', key: 'step_tools', icon: 'pi pi-wrench' },
    { index: 7, label: 'Documents', key: 'step_document', icon: 'pi pi-file' },
    { index: 8, label: 'Missed Preventive', key: 'step_missed_preventive', icon: 'pi pi-exclamation-circle' },
    { index: 9, label: 'Review & Submit', key: 'step_review', icon: 'pi pi-check-circle' }
  ];

  private navInfo: any = null;
  private isComponentInitialized = false;

  // ── Convenience passthroughs to store ───────────────────────────────────
  get jobSheetForm(): FormGroup { return this.store.jobSheetForm; }
  get currentStep(): number { return this.store.currentStep(); }
  get totalSteps(): number { return this.store.totalSteps; }
  get isReadOnly(): boolean { return this.store.isReadOnly(); }
  get isEditMode(): boolean { return this.store.isEditMode(); }
  get initialValue(): any { return this.store.initialValue(); }
  get kmRun(): number { return this.store.kmRun; }
  get driverComplaints(): FormArray { return this.store.driverComplaints; }
  get preventiveMaintenances(): FormArray { return this.store.preventiveMaintenances; }
  get materials(): FormArray { return this.store.materials; }
  get selectedPreventiveMaintenances(): any[] { return this.store.selectedPreventiveMaintenances; }

  /**
   * True when Step 1 (basic info) should be read-only:
   *  - mechanics have been assigned to this job sheet, OR
   *  - any material requirement has been issued (issuedQty > 0)
   * Set from raw API detail in patchJobSheetForm; reset to false for new job sheets.
   */
  isStep1Locked = false;

  // ── Header Summary Getters ────────────────────────────────────────────────
  get jobSheetNumberHeader(): string {
    const initVal = this.initialValue;
    if (initVal?.jobSheetNumber) return initVal.jobSheetNumber;
    if (initVal?.jobSheetNo) return initVal.jobSheetNo;
    if (initVal?.number) return initVal.number;
    if (initVal?.code) return initVal.code;
    return this.jobSheetId ? '-' : this.t('placeholder.autoGenerated', 'Auto Generated');
  }

  get jobSheetStatusHeader(): string {
    const initVal = this.initialValue;
    const statusStr = this.getStatusString(initVal);
    if (statusStr) return statusStr;
    const statusObj = initVal?.status;
    if (typeof statusObj === 'string') return statusObj;
    if (statusObj?.codeValue) return statusObj.codeValue;
    if (statusObj?.name) return statusObj.name;
    if (initVal?.statusName) return initVal.statusName;
    return this.jobSheetId ? '-' : 'Draft';
  }

  get locationHeaderName(): string {
    const id = this.jobSheetForm?.get('basic_info.locationId')?.value;
    if (!id) return '-';
    const opt: any = this.locationOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label || opt.nameCode || '-';
    if (this.selectedLocationOption && (this.selectedLocationOption.value === id || this.selectedLocationOption.id === id)) {
      return this.selectedLocationOption.label || this.selectedLocationOption.nameCode || '-';
    }
    const initVal = this.initialValue;
    return initVal?.locationName || initVal?.location?.nameCode || initVal?.location?.name || '-';
  }

  get jobSheetTypeHeaderName(): string {
    const id = this.jobSheetForm?.get('basic_info.typeId')?.value;
    if (!id) return '-';
    const opt: any = this.jobSheetTypeOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label || opt.codeValue || '-';
    if (this.selectedTypeOption && (this.selectedTypeOption.value === id || this.selectedTypeOption.id === id)) {
      return this.selectedTypeOption.label || this.selectedTypeOption.codeValue || '-';
    }
    const initVal = this.initialValue;
    return initVal?.typeName || initVal?.jobSheetType?.codeValue || initVal?.type?.codeValue || '-';
  }

  get storeHeaderName(): string {
    const id = this.jobSheetForm?.get('basic_info.storeId')?.value;
    if (!id) return '-';
    const opt: any = this.storeOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label || opt.storeName || '-';
    if (this.selectedStoreOption && (this.selectedStoreOption.value === id || this.selectedStoreOption.id === id)) {
      return this.selectedStoreOption.label || this.selectedStoreOption.storeName || '-';
    }
    const initVal = this.initialValue;
    return initVal?.storeName || initVal?.store?.storeName || '-';
  }

  get vehicleNumberHeader(): string {
    if (this.store.vehicleNumber) return this.store.vehicleNumber;
    const id = this.jobSheetForm?.get('basic_info.vehicleId')?.value;
    if (id && this.vehicleOptions?.length) {
      const opt = this.vehicleOptions.find((o: any) => o.value === id);
      if (opt?.label) return opt.label;
      if (opt?.vehicle?.vehicleNumber) return opt.vehicle.vehicleNumber;
    }
    const initVal = this.initialValue;
    return initVal?.vehicleNumber || initVal?.vehicle?.vehicleNumber || '-';
  }

  get driverNameHeader(): string {
    if (this.store.driverInfo?.driverName) return this.store.driverInfo.driverName;
    const driverNameForm = this.jobSheetForm?.get('basic_info.driverName')?.value;
    if (driverNameForm) return driverNameForm;
    const initVal = this.initialValue;
    return initVal?.driverName || initVal?.driver?.name || '-';
  }

  get tripSheetNumberHeader(): string {
    if (this.store.tripSheetNumber) return this.store.tripSheetNumber;
    const formVal = this.jobSheetForm?.get('basic_info.tripSheetNumber')?.value;
    if (formVal) return formVal;
    const initVal = this.initialValue;
    return initVal?.tripSheetNumber || initVal?.tripSheet?.tripSheetNumber || '-';
  }

  get tripSheetStatusHeader(): string {
    if (this.store.tripSheetStatus) return this.store.tripSheetStatus;
    const formVal = this.jobSheetForm?.get('basic_info.tripSheetStatus')?.value;
    if (formVal) return formVal;
    const initVal = this.initialValue;
    return initVal?.tripSheetStatus || initVal?.tripSheet?.status || '-';
  }

  get supervisorHeaderName(): string {
    const id = this.jobSheetForm?.get('basic_info.supervisorId')?.value;
    if (!id) return '-';
    const opt = this.supervisorOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label || opt.name || '-';
    if (this.selectedSupervisorOption && (this.selectedSupervisorOption.value === id || this.selectedSupervisorOption.id === id)) {
      return this.selectedSupervisorOption.label || this.selectedSupervisorOption.name || '-';
    }
    const initVal = this.initialValue;
    return initVal?.supervisorName || initVal?.supervisor?.name || '-';
  }

  get tyreSupervisorHeaderName(): string {
    const id = this.jobSheetForm?.get('basic_info.tyreSupervisorId')?.value;
    if (!id) return '-';
    const opt = this.tyreSupervisorOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label || opt.name || '-';
    if (this.selectedTyreSupervisorOption && (this.selectedTyreSupervisorOption.value === id || this.selectedTyreSupervisorOption.id === id)) {
      return this.selectedTyreSupervisorOption.label || this.selectedTyreSupervisorOption.name || '-';
    }
    const initVal = this.initialValue;
    return initVal?.tyreSupervisorName || initVal?.tyreSupervisor?.name || '-';
  }

  get canShowSubmitButton(): boolean {
    if (this.isReadOnly) return false;
    if (this.currentStep >= 2) return true;
    return !!(this.isEditMode || this.store.jobSheetId());
  }

  showPrintModal = false;
  printConfig: PrintConfig = {
    endPoint: JOB_SHEET_MANAGMENT_ENDPOINTS.GET_DETAIL,
    print: true,
    download: false,
    dialogHeader: 'Job Sheet Print Preview'
  };

  printRow: any = null;

  openPrintPreview(): void {
    const id = this.store.jobSheetId();
    if (!id) {
      this.utilityService.showError(this.t('errorMessages.jobSheetNotFound', 'Job Sheet ID not found. Save the Job Sheet first to print.'));
      return;
    }
    this.printRow = { id };
    this.showPrintModal = true;
    this.cdr.markForCheck();
  }

  // ── Step 6 (Tools Verification) state ────────────────────────────────────
  toolsList: any[] = [];
  toolVerificationHistories: any[] = [];
  toolsLoading = false;
  private toolsLoaded = false;

  get currentVehicleId(): string | null {
    const rawVehicleId = this.jobSheetForm?.get('basic_info.vehicleId')?.value;
    return rawVehicleId && typeof rawVehicleId === 'object' ? rawVehicleId.value : (rawVehicleId || null);
  }

  constructor() {
    const nav: any = this.router.getCurrentNavigation();
    if (nav?.extras?.info) {
      this.navInfo = nav.extras.info;
    }

    effect(() => {
      const step = this.store.currentStep();
      if ((step === 5 || step === 9) && this.store.jobSheetId()) {
        this.loadMaterialIssueDetailsIfNeeded();
      }
      if (step === 6) {
        this.loadToolsIfNeeded();
      }
    });
  }

  ngOnInit(): void {
    this.store.initForm();
    this.resolveNavigationState();
    this.jobSheetForm.get('basic_info')?.valueChanges.subscribe(() => {
      this.cdr.markForCheck();
    });
    if (!this.isReadOnly) {
      this.facade.getHubSupervisorRole().subscribe(role => {
        this.hubSupervisorRoleName = role;
        this.cdr.markForCheck();
      });
      this.facade.getTyreSupervisorRole().subscribe(role => {
        this.tyreSupervisorRoleName = role;
        this.cdr.markForCheck();
      });
      this.loadLookups();
      this.setupConditionalValidation();
    }
    this.isComponentInitialized = true;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['viewOnly']) {
      this.store.setReadOnly(this.viewOnly);
    }

    if (changes['jobSheetId'] && !changes['jobSheetId'].firstChange) {
      const newId = changes['jobSheetId'].currentValue;
      if (newId) {
        this.loadDetail(newId);
      } else {
        this.store.jobSheetId.set(null);
        this.store.initialValue.set({});
        this.store.isEditMode.set(false);
        this.store.initForm();
        this.isStep1Locked = false;
        this.cdr.markForCheck();
      }
    }
  }

  // ── PM Methods (delegated to by child via outputs) ─────────────────────────

  addPmItem(item?: any): void {
    if (item?.workItemId) {
      const existingCtrl = this.preventiveMaintenances.controls.find(
        ctrl => ctrl.get('workItemId')?.value === item.workItemId
      );
      if (existingCtrl) {
        if (existingCtrl.get('isRemoved')?.value) {
          existingCtrl.patchValue({ isRemoved: false, selected: true, reason: null });
          this.cdr.markForCheck();
          return;
        }
        return;
      }
    }

    const workGroupName = item?.workGroupName || item?.workGroup?.itemWorkSubGroup?.codeValue || item?.workGroup?.description || '';
    const workItemName = item?.workItemName || item?.workItem?.nameCode || item?.workItem?.itemName || '';

    const workItemId = item?.workItemId;
    const sched = workItemId ? this.store.findScheduleDetail(workItemId) : null;

    const isPreventive = item?.isPreventive !== undefined && item?.isPreventive !== null
      ? item.isPreventive
      : (item?.scheduleDetailId || sched?.id ? true : false);
    const isRemoved = item?.isRemoved ?? false;

    const everyRunKm = item?.everyRunKm !== undefined && item?.everyRunKm !== null
      ? item.everyRunKm
      : (item?.scheduleDetail?.everyRunKm !== undefined && item?.scheduleDetail?.everyRunKm !== null
        ? item.scheduleDetail.everyRunKm
        : (sched?.everyRunKm !== undefined && sched?.everyRunKm !== null ? sched.everyRunKm : null));
    const periodDays = item?.periodDays !== undefined && item?.periodDays !== null
      ? item.periodDays
      : (item?.scheduleDetail?.periodDays !== undefined && item?.scheduleDetail?.periodDays !== null
        ? item.scheduleDetail.periodDays
        : (sched?.periodDays !== undefined && sched?.periodDays !== null ? sched.periodDays : null));
    const mandatory = item?.mandatory !== undefined && item?.mandatory !== null
      ? item.mandatory
      : (item?.scheduleDetail?.mandatory !== undefined && item?.scheduleDetail?.mandatory !== null
        ? item.scheduleDetail.mandatory
        : (sched?.mandatory || false));

    // Baseline details — use ?? null (not || null) so numeric 0 and ISO date strings are preserved
    const initialDueStatus = {
      lastJobKmRun: (item?.lastJobKmRun !== undefined && item?.lastJobKmRun !== null) ? item.lastJobKmRun : null,
      lastJobDate: item?.lastJobDate || null,
      dueKm: (item?.dueKm !== undefined && item?.dueKm !== null) ? item.dueKm : null,
      dueDate: item?.dueDate || null,
      overdueKm: (item?.overdueKm !== undefined && item?.overdueKm !== null) ? item.overdueKm : null,
      overdueDays: (item?.overdueDays !== undefined && item?.overdueDays !== null) ? item.overdueDays : null,
      isDue: item?.selected ?? false
    };

    let audioUrl = item?.audioUrl || null;
    let uniqueId = item?.uniqueId || null;

    // Check nested attachments first
    let attachments = item?.attachments;
    if (!attachments && this.store.initialValue()?.attachments) {
      // Find in global attachments
      attachments = this.store.initialValue().attachments.filter(
        (a: any) => a.preventiveMaintenanceId === item?.id
      );
    }

    if (attachments && Array.isArray(attachments) && attachments.length > 0) {
      const attachment = attachments[0];
      audioUrl = attachment.signedUrl || attachment.attachmentUrl;
      if (!uniqueId) {
        uniqueId = attachment.uniqueId || null;
      }
    }

    const pmMechanicsArray = new FormArray<any>([]);
    if (item?.mechanics && Array.isArray(item.mechanics)) {
      item.mechanics.forEach((mech: any) => {
        if (mech.status?.codeValue !== 'Removed') {
          const matchSkill = (mech.mechanic?.skillMatrix || mech.skillMatrix || []).find((s: any) =>
            s.workSubGroupId === mech.workSubGroupId ||
            s.workSubGroup?.itemWorkSubGroupId === mech.workSubGroupId ||
            s.workSubGroup?.id === mech.workSubGroupId
          ) || mech.mechanic?.skillMatrix?.[0] || mech.skillMatrix?.[0];

          pmMechanicsArray.push(this.fb.group({
            id: [mech.id || mech._id || mech.jobSheetMechanicId || null],
            isSaved: [true],
            mechanicId: [mech.mechanicId || null, Validators.required],
            name: [mech.name || mech.mechanic?.name || mech.mechanic?.nameCode || ''],
            email: [mech.email || mech.mechanic?.email || ''],
            phone: [mech.phone || mech.mechanic?.phone || ''],
            mechanicType: [mech.mechanicType || mech.mechanic?.mechanicType?.codeValue || ''],
            skillLevel: [mech.skillLevel || matchSkill?.skillLevel?.codeValue || matchSkill?.skillLevel || ''],
            fromDate: [mech.fromDate || matchSkill?.fromDate || null],
            toDate: [mech.toDate || matchSkill?.toDate || null],
            workSubGroupId: [mech.workSubGroupId || ''],
            workSubGroupName: [mech.workSubGroupName || ''],
            workItemId: [mech.workItemId || workItemId || '']
          }));
        }
      });
    }

    const isDriverComplaint = item?.isDriverComplaint === true ||
      (typeof item?.remarks === 'string' && item.remarks.trim().toLowerCase() === 'from driver complaint');

    const group = this.fb.group({
      id: [item?.id || null],
      lineNo: [item?.lineNo || (this.preventiveMaintenances.length + 1)],
      selected: [initialDueStatus.isDue],
      additional: [item?.additional ?? false],
      isPreventive: [isPreventive],
      isRemoved: [isRemoved],
      isDriverComplaint: [isDriverComplaint],
      complaintId: [item?.complaintId || null],
      scheduleDetailId: [item?.scheduleDetailId || sched?.id || null],
      workGroupId: [item?.workGroupId || null, Validators.required],
      workItemId: [workItemId || null, Validators.required],
      lastJobDate: [initialDueStatus.lastJobDate],
      lastJobKmRun: [initialDueStatus.lastJobKmRun],
      lastJobSheetNumber: [item?.lastJobSheetNumber || null],
      dueKm: [initialDueStatus.dueKm],
      dueDate: [initialDueStatus.dueDate],
      overdueKm: [initialDueStatus.overdueKm],
      overdueDays: [initialDueStatus.overdueDays],
      remarks: [item?.remarks || ''],
      reason: [item?.reason || null],
      workGroupName: [workGroupName],
      workItemName: [workItemName],
      everyRunKm: [everyRunKm],
      periodDays: [periodDays],
      mandatory: [mandatory],
      workStatus: [item?.workStatus?.codeValue || item?.workStatus?.nameCode || item?.workStatus || ''],
      uniqueId: [uniqueId],
      audioBlob: [item?.audioBlob || null],
      mechanics: pmMechanicsArray
    });

    this.preventiveMaintenances.push(group);
    this.cdr.markForCheck();
  }

  addMissedPmAndSave(item: any): void {
    if (this.isReadOnly) return;
    this.addPmItem(item);

    // In Angular, we need to defer the save slightly to allow FormArray to update fully
    setTimeout(() => {
      // Using bracket notation to bypass private access for saveStep3 if needed,
      // but since we are in the same class, we can call it directly:
      (this as any).saveStep3(() => {
        this.utilityService.showSuccess(this.t('successMessages.pmAdded', 'Preventive Maintenance item added successfully.'));
        this.cdr.markForCheck();
      });
    }, 50);
  }

  recalculateAllPmDueStatuses(): void {
    if (!this.preventiveMaintenances || !this.preventiveMaintenances.controls.length) return;

    this.preventiveMaintenances.controls.forEach((ctrl) => {
      const lastJobKmRunVal = ctrl.get('lastJobKmRun')?.value;
      const lastJobDateVal = ctrl.get('lastJobDate')?.value;
      const everyRunKm = ctrl.get('everyRunKm')?.value;
      const periodDays = ctrl.get('periodDays')?.value;

      const fallbackKm = (lastJobKmRunVal !== null && lastJobKmRunVal !== undefined)
        ? Number(lastJobKmRunVal)
        : (this.store.vehicleInfo?.initialKm ?? 0);

      const fallbackDate = lastJobDateVal
        || this.store.vehicleInfo?.registrationDate
        || null;

      const res = this.store.calculateDueStatusWithValues({
        lastJobKmRun: fallbackKm,
        lastJobDate: fallbackDate,
        everyRunKm: everyRunKm,
        periodDays: periodDays,
        currentKm: this.store.currentKm
      });

      const overdueKmVal = res.overDueKm !== undefined ? res.overDueKm : null;
      const overdueDaysVal = res.overDueDays !== undefined ? res.overDueDays : null;
      const isDue = (overdueKmVal !== null && overdueKmVal > 0) || (overdueDaysVal !== null && overdueDaysVal > 0);

      ctrl.patchValue({
        overdueKm: overdueKmVal,
        overdueDays: overdueDaysVal,
        dueDate: ctrl.get('id')?.value ? (ctrl.get('dueDate')?.value || null) : (res.dueDate || null),
        dueKm: everyRunKm ? (fallbackKm + everyRunKm) : null,
        selected: isDue
      }, { emitEvent: false });
    });

    // Trigger formArray valueChanges once after all patching is done
    this.preventiveMaintenances.updateValueAndValidity();
    this.cdr.markForCheck();
  }

  findMatchingComplaintCtrl(pmCtrl: FormGroup): FormGroup | undefined {
    if (!this.driverComplaints || !this.driverComplaints.controls.length) return undefined;

    const pmUniqueId = pmCtrl.get('uniqueId')?.value;
    const pmComplaintId = pmCtrl.get('complaintId')?.value;
    const pmWorkItemId = pmCtrl.get('workItemId')?.value;
    const pmWorkGroupId = pmCtrl.get('workGroupId')?.value;

    // 1. Match by uniqueId
    if (pmUniqueId) {
      const matchByUnique = this.driverComplaints.controls.find(
        (ctrl) => ctrl.get('uniqueId')?.value && ctrl.get('uniqueId')?.value === pmUniqueId
      );
      if (matchByUnique) return matchByUnique as FormGroup;
    }

    // 2. Match by complaintId
    if (pmComplaintId) {
      const matchById = this.driverComplaints.controls.find(
        (ctrl) => ctrl.get('id')?.value && ctrl.get('id')?.value === pmComplaintId
      );
      if (matchById) return matchById as FormGroup;
    }

    // 3. Match by workItemId (and workItemIds)
    if (pmWorkItemId) {
      const matches = this.driverComplaints.controls.filter((ctrl) => {
        const wiId = ctrl.get('workItemId')?.value;
        const wiIds = ctrl.get('workItemIds')?.value;
        return (wiId && String(wiId) === String(pmWorkItemId)) ||
          (Array.isArray(wiIds) && wiIds.some((id: any) => String(id) === String(pmWorkItemId)));
      }) as FormGroup[];

      if (matches.length === 1) return matches[0];
      if (matches.length > 1) {
        // Prioritize one that currently has moveToWorkList === true
        const activeMatches = matches.filter((c) => c.get('moveToWorkList')?.value === true);
        if (activeMatches.length === 1) return activeMatches[0];
        if (pmWorkGroupId) {
          const groupMatch = (activeMatches.length ? activeMatches : matches).find(
            (c) => String(c.get('workGroupId')?.value) === String(pmWorkGroupId)
          );
          if (groupMatch) return groupMatch;
        }
        return activeMatches.length ? activeMatches[0] : matches[0];
      }
    }

    return undefined;
  }

  removePmItem(target: FormGroup | { row: FormGroup; reason?: string } | number, reason?: string): void {
    if (this.isReadOnly) return;

    let pmCtrl: FormGroup | undefined;
    let removalReason: string | null = reason || null;
    let removalReasonFromObj: string | null = null;

    if (target && typeof target === 'object' && 'row' in target) {
      pmCtrl = (target as any).row;
      removalReasonFromObj = (target as any).reason || null;
    } else if (target instanceof FormGroup) {
      pmCtrl = target;
    } else if (typeof target === 'number') {
      const activeControls = this.preventiveMaintenances.controls.filter(
        (ctrl) => !ctrl.get('isRemoved')?.value
      );
      pmCtrl = (activeControls[target] as FormGroup) || (this.preventiveMaintenances.at(target) as FormGroup);
    }

    if (!pmCtrl) return;

    const hasMechanics = pmCtrl && (pmCtrl.get('mechanics') as FormArray)?.length > 0;

    if (hasMechanics) {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotDeleteWorkItemWithMechanics', 'Cannot remove work item with assigned mechanics. Remove the mechanics first.')
      );
      return;
    }

    if (!removalReason && removalReasonFromObj) {
      removalReason = removalReasonFromObj;
    } else if (!removalReason) {
      removalReason = pmCtrl.get('reason')?.value || null;
    }

    const isPreventive = pmCtrl.get('isPreventive')?.value === true;
    const workItemId = pmCtrl.get('workItemId')?.value;
    const actualIdx = this.preventiveMaintenances.controls.indexOf(pmCtrl);
    if (actualIdx === -1) return;

    const workStatusVal = pmCtrl.get('workStatus')?.value;
    const statusCode = typeof workStatusVal === 'string'
      ? workStatusVal
      : (workStatusVal?.codeValue || workStatusVal?.code || '');
    if (typeof statusCode === 'string' && statusCode.trim().toLowerCase() === 'completed') {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotDeleteCompletedWorkItem', 'Cannot remove a completed work item.')
      );
      return;
    }

    const previousIsRemoved = pmCtrl.get('isRemoved')?.value;
    const previousReason = pmCtrl.get('reason')?.value;
    let wasRemovedFromArray = false;
    let complaintCtrlPrevValue: any;
    let complaintCtrl: FormGroup | undefined;

    if (isPreventive) {
      if (!pmCtrl.contains('reason')) {
        pmCtrl.addControl('reason', this.fb.control(removalReason));
      }
      pmCtrl.patchValue({ isRemoved: true, reason: removalReason }, { emitEvent: false });
    } else {
      this.preventiveMaintenances.removeAt(actualIdx, { emitEvent: false });
      wasRemovedFromArray = true;
    }

    const updateLineNos = () => {
      let activeLineNo = 1;
      this.preventiveMaintenances.controls.forEach((ctrl) => {
        if (!ctrl.get('isRemoved')?.value) {
          ctrl.get('lineNo')?.setValue(activeLineNo++, { emitEvent: false });
        }
      });
    };
    updateLineNos();

    const isDriverComplaint = pmCtrl.get('isDriverComplaint')?.value === true ||
      (pmCtrl.get('remarks')?.value || '').toLowerCase().includes('driver complaint');
    const hasBackendId = !!pmCtrl.get('id')?.value;
    const hasJobSheetId = !!this.store.jobSheetId();

    if (isDriverComplaint) {
      complaintCtrl = this.findMatchingComplaintCtrl(pmCtrl);
      if (complaintCtrl) {
        complaintCtrlPrevValue = complaintCtrl.get('moveToWorkList')?.value;
        complaintCtrl.get('moveToWorkList')?.setValue(false);
        const wgCtrl = complaintCtrl.get('workGroupId');
        const wiCtrl = complaintCtrl.get('workItemId');
        const wisCtrl = complaintCtrl.get('workItemIds');
        wgCtrl?.clearValidators();
        wiCtrl?.clearValidators();
        wisCtrl?.clearValidators();
        wgCtrl?.updateValueAndValidity({ emitEvent: false });
        wiCtrl?.updateValueAndValidity({ emitEvent: false });
        wisCtrl?.updateValueAndValidity({ emitEvent: false });
        complaintCtrl.updateValueAndValidity({ emitEvent: false });
        this.driverComplaints.updateValueAndValidity();
      }
    }

    const onSuccess = (res?: any) => {
      this.preventiveMaintenances.updateValueAndValidity();
      const message = res?.message || res?.data?.message || this.t('info.pmRemoved', 'Work item removed successfully.');
      this.utilityService.showSuccess(message);
      this.cdr.markForCheck();
    };

    const revertChanges = () => {
      if (isPreventive) {
        pmCtrl.patchValue({ isRemoved: previousIsRemoved, reason: previousReason }, { emitEvent: false });
      } else if (wasRemovedFromArray) {
        this.preventiveMaintenances.insert(actualIdx, pmCtrl, { emitEvent: false });
      }
      updateLineNos();

      if (complaintCtrl && complaintCtrlPrevValue !== undefined) {
        complaintCtrl.get('moveToWorkList')?.setValue(complaintCtrlPrevValue);
        if (complaintCtrlPrevValue === true) {
          complaintCtrl.get('workGroupId')?.setValidators([Validators.required]);
          complaintCtrl.get('workItemId')?.setValidators([Validators.required]);
          complaintCtrl.get('workItemIds')?.setValidators([Validators.required]);
          complaintCtrl.get('workGroupId')?.updateValueAndValidity({ emitEvent: false });
          complaintCtrl.get('workItemId')?.updateValueAndValidity({ emitEvent: false });
          complaintCtrl.get('workItemIds')?.updateValueAndValidity({ emitEvent: false });
        }
        complaintCtrl.updateValueAndValidity({ emitEvent: false });
        this.driverComplaints.updateValueAndValidity();
      }
    };

    if (!hasJobSheetId) {
      onSuccess();
      return;
    }

    const shouldSaveStep2 = isDriverComplaint && (!!complaintCtrl || complaintCtrlPrevValue === true);

    if (shouldSaveStep2) {
      this.saveStep2(
        () => {
          if (hasBackendId) {
            this.saveStep3(
              onSuccess,
              undefined,
              revertChanges
            );
          } else {
            onSuccess();
          }
        },
        undefined,
        revertChanges
      );
    } else if (hasBackendId) {
      this.saveStep3(
        onSuccess,
        undefined,
        revertChanges
      );
    } else {
      onSuccess();
    }
  }

  onOpenAddPmDialog(): void {
    if (this.isReadOnly) return;
    this.editingPmIndex = null;
    this.store.pmForm.reset();
    if (this.step4PreventiveComponent) {
      this.step4PreventiveComponent.selectedWorkGroupData = null;
      this.step4PreventiveComponent.selectedWorkItemData = null;
      this.step4PreventiveComponent.audioUrl = null;
      this.step4PreventiveComponent.audioBlob = null;
      this.step4PreventiveComponent.isRecording = false;
    }
    const uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    this.store.pmForm.patchValue({ uniqueId, audioUrl: null, audioBlob: null });
    this.store.pmForm.get('workGroupId')?.enable();
    this.store.pmForm.get('workItemId')?.enable();
    this.filteredDialogWorkItemOptions = [];
    this.showPmFormPanel = true;
    this.cdr.markForCheck();
  }

  onOpenEditPmDialog(index: number): void {
    if (this.isReadOnly) return;
    this.editingPmIndex = index;
    const ctrl = this.preventiveMaintenances.at(index);
    const isAdditional = ctrl.get('additional')?.value;
    const uniqueId = ctrl.get('uniqueId')?.value || (Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15));

    this.store.pmForm.patchValue({
      workGroupId: ctrl.get('workGroupId')?.value,
      workItemId: ctrl.get('workItemId')?.value,
      remarks: ctrl.get('remarks')?.value,
      uniqueId,
      audioUrl: ctrl.get('audioUrl')?.value,
      audioBlob: ctrl.get('audioBlob')?.value
    });

    if (this.step4PreventiveComponent) {
      this.step4PreventiveComponent.selectedWorkGroupData = {
        value: ctrl.get('workGroupId')?.value,
        label: ctrl.get('workGroupName')?.value
      };
      this.step4PreventiveComponent.selectedWorkItemData = {
        value: ctrl.get('workItemId')?.value,
        label: ctrl.get('workItemName')?.value
      };
      const url = ctrl.get('audioUrl')?.value;
      this.step4PreventiveComponent.audioUrl = url ? this.step4PreventiveComponent.getAudioUrl(url) : null;
      this.step4PreventiveComponent.audioBlob = ctrl.get('audioBlob')?.value || null;
      this.step4PreventiveComponent.isRecording = false;
    }

    if (isAdditional) {
      this.store.pmForm.get('workGroupId')?.enable();
      this.store.pmForm.get('workItemId')?.enable();
    } else {
      this.store.pmForm.get('workGroupId')?.disable();
      this.store.pmForm.get('workItemId')?.disable();
    }

    this.onDialogWorkGroupChange(true);
    this.showPmFormPanel = true;
    this.cdr.markForCheck();
  }

  onClosePmDialog(): void {
    this.showPmFormPanel = false;
    this.store.pmForm.reset();
    if (this.step4PreventiveComponent) {
      this.step4PreventiveComponent.audioUrl = null;
      this.step4PreventiveComponent.audioBlob = null;
      this.step4PreventiveComponent.isRecording = false;
    }
    this.store.pmForm.get('workGroupId')?.enable();
    this.store.pmForm.get('workItemId')?.enable();
    this.cdr.markForCheck();
  }

  onDialogWorkGroupChange(isInit = false): void {
    const selectedGroupId = this.store.pmForm.get('workGroupId')?.value;
    if (!selectedGroupId) {
      this.filteredDialogWorkItemOptions = [];
      if (!isInit) {
        this.store.pmForm.get('workItemId')?.setValue(null);
      }
      this.cdr.markForCheck();
      return;
    }
    this.facade.getItemsByWorkGroup(selectedGroupId).subscribe({
      next: (options) => {
        this.filteredDialogWorkItemOptions = options;
        if (!isInit) {
          this.store.pmForm.get('workItemId')?.setValue(null);
        }
        this.cdr.markForCheck();
      }
    });
  }

  onDialogWorkItemFilter(event: any): void {
    const search = event?.filter || '';
    const selectedGroupId = this.store.pmForm.get('workGroupId')?.value;
    if (!selectedGroupId) return;

    this.facade.getItemsByWorkGroup(selectedGroupId, search).subscribe({
      next: (options) => {
        this.filteredDialogWorkItemOptions = options;
        this.cdr.markForCheck();
      }
    });
  }

  onSavePmDialog(): void {
    if (this.store.pmForm.invalid) return;

    const formVal = this.store.pmForm.getRawValue();
    let workGroupName = '';
    let workItemName = '';

    if (this.editingPmIndex !== null) {
      const existingRow = this.preventiveMaintenances.at(this.editingPmIndex);
      if (existingRow) {
        workGroupName = existingRow.get('workGroupName')?.value || '';
        workItemName = existingRow.get('workItemName')?.value || '';
      }
    }

    if (this.step4PreventiveComponent?.selectedWorkGroupData?.value === formVal.workGroupId) {
      workGroupName = this.step4PreventiveComponent?.selectedWorkGroupData?.label || '';
    }
    if (this.step4PreventiveComponent?.selectedWorkItemData?.value === formVal.workItemId) {
      workItemName = this.step4PreventiveComponent?.selectedWorkItemData?.label || '';
    }

    const isDuplicate = this.preventiveMaintenances.controls.some((ctrl, idx) => {
      if (this.editingPmIndex !== null && idx === this.editingPmIndex) return false;
      return !ctrl.get('isRemoved')?.value && ctrl.get('workItemId')?.value === formVal.workItemId;
    });

    if (isDuplicate) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateWorkItem', 'This work item is already in the list.'));
      return;
    }

    if (this.editingPmIndex !== null) {
      const ctrl = this.preventiveMaintenances.at(this.editingPmIndex);
      if (ctrl) {
        let uniqueId = formVal.uniqueId;
        if (!uniqueId && formVal.audioBlob) {
          uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        }
        ctrl.patchValue({
          workGroupId: formVal.workGroupId,
          workGroupName: workGroupName,
          workItemId: formVal.workItemId,
          workItemName: workItemName,
          remarks: formVal.remarks || '',
          uniqueId: uniqueId,
          audioUrl: formVal.audioUrl,
          audioBlob: formVal.audioBlob
        });
      }
      this.onClosePmDialog();
    } else {
      let uniqueId = formVal.uniqueId;
      if (!uniqueId && formVal.audioBlob) {
        uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      }
      const pmData: PreventiveMaintenanceItem = {
        selected: true,
        additional: true,
        isPreventive: false,
        isRemoved: false,
        isDriverComplaint: false,
        workGroupId: formVal.workGroupId,
        workGroupName: workGroupName,
        workItemId: formVal.workItemId,
        workItemName: workItemName,
        remarks: formVal.remarks || '',
        lineNo: this.preventiveMaintenances.length + 1,
        scheduleDetailId: null,
        lastJobDate: null,
        lastJobKmRun: null,
        dueKm: null,
        dueDate: null,
        overdueKm: null,
        overdueDays: null,
        uniqueId: uniqueId,
        audioUrl: formVal.audioUrl,
        audioBlob: formVal.audioBlob
      };
      this.addPmItem(pmData);
      this.store.pmForm.get('workItemId')?.reset();
      this.store.pmForm.get('remarks')?.reset();
      this.store.pmForm.get('uniqueId')?.reset();
      this.store.pmForm.get('audioUrl')?.reset();
      this.store.pmForm.get('audioBlob')?.reset();
    }
    this.cdr.markForCheck();
  }

  // ── Mechanic Methods ──────────────────────────────────────────────────────

  onOpenAddMechanicDialog(): void {
    if (this.isReadOnly) return;
    this.store.mechanicForm.reset();
    this.filteredMechanicOptions = [];
    this.selectedMechanicDetails = null;
    this.showMechanicFormPanel = true;
    this.cdr.markForCheck();
  }

  onCloseMechanicDialog(): void {
    this.showMechanicFormPanel = false;
    this.store.mechanicForm.reset();
    this.selectedMechanicDetails = null;
    this.cdr.markForCheck();
  }

  onDialogMechanicWorkGroupChange(): void {
    const selectedGroupId = this.store.mechanicForm.get('workSubGroupId')?.value;
    if (!selectedGroupId) {
      this.filteredMechanicOptions = [];
      this.store.mechanicForm.get('mechanicId')?.setValue(null);
      this.selectedMechanicDetails = null;
      this.cdr.markForCheck();
      return;
    }
    this.facade.searchMechanics(selectedGroupId).subscribe({
      next: (options) => {
        this.filteredMechanicOptions = options;
        this.store.mechanicForm.get('mechanicId')?.setValue(null);
        this.selectedMechanicDetails = null;
        this.cdr.markForCheck();
      }
    });
  }

  onDialogMechanicFilter(event: any): void {
    const search = event?.filter || '';
    const selectedGroupId = this.store.mechanicForm.get('workSubGroupId')?.value;
    if (!selectedGroupId) return;

    this.facade.searchMechanics(selectedGroupId, search).subscribe({
      next: (options) => {
        this.filteredMechanicOptions = options;
        this.cdr.markForCheck();
      }
    });
  }

  onMechanicSelect(event: any): void {
    const mechanicId = event?.value;
    if (!mechanicId) {
      this.selectedMechanicDetails = null;
      return;
    }
    const option = this.filteredMechanicOptions.find(o => o.value === mechanicId);
    this.selectedMechanicDetails = option?.data || null;
    this.cdr.markForCheck();
  }

  onSaveMechanicDialog(): void {
    if (this.store.mechanicForm.invalid || !this.selectedMechanicDetails) return;

    const formVal = this.store.mechanicForm.value;
    const workGroupOpt = this.workGroupOptions.find(o => o.value === formVal.workSubGroupId);

    const data = this.selectedMechanicDetails;
    const matchSkill = (data.skillMatrix || []).find((s: any) =>
      s.workSubGroupId === formVal.workSubGroupId ||
      s.workSubGroup?.itemWorkSubGroupId === formVal.workSubGroupId ||
      s.workSubGroup?.id === formVal.workSubGroupId
    ) || data.skillMatrix?.[0];

    // Find the correct Preventive Maintenance row to attach to
    const pmCtrl = this.preventiveMaintenances.controls.find(
      ctrl => ctrl.get('workItemId')?.value === formVal.workItemId
    );

    if (pmCtrl) {
      const mechanicsArray = pmCtrl.get('mechanics') as FormArray;
      mechanicsArray.push(this.fb.group({
        id: [null],
        isSaved: [false],
        mechanicId: [data.id, Validators.required],
        name: [data.name || data.nameCode || ''],
        email: [data.email || ''],
        phone: [data.phone || ''],
        mechanicType: [data.mechanicType?.codeValue || ''],
        skillLevel: [matchSkill?.skillLevel?.codeValue || matchSkill?.skillLevel || ''],
        fromDate: [matchSkill?.fromDate || null],
        toDate: [matchSkill?.toDate || null],
        workSubGroupId: [formVal.workSubGroupId || ''],
        workSubGroupName: [workGroupOpt?.label || ''],
        workItemId: [formVal.workItemId || '']
      }));
    }

    this.onCloseMechanicDialog();
    this.checkMissingSkillGroups();
  }

  checkMissingSkillGroups(): void {
    const pmGroups = new Set<string>();
    this.preventiveMaintenances.controls.forEach(ctrl => {
      if (ctrl.get('selected')?.value) {
        const wgName = ctrl.get('workGroupName')?.value;
        if (wgName) pmGroups.add(wgName);
      }
    });

    const mechanicGroups = new Set<string>();
    this.preventiveMaintenances.controls.forEach(pmCtrl => {
      const ma = pmCtrl.get('mechanics') as FormArray;
      if (ma) {
        ma.controls.forEach(ctrl => {
          const wgName = ctrl.get('workSubGroupName')?.value;
          if (wgName) mechanicGroups.add(wgName);
        });
      }
    });

    this.missingSkillGroups = Array.from(pmGroups).filter(group => !mechanicGroups.has(group));
    this.cdr.markForCheck();
  }

  // ── Material Methods ──────────────────────────────────────────────────────

  onOpenAddMaterialDialog(): void {
    if (this.isReadOnly) return;
    this.editingMaterialIndex = null;
    this.store.materialForm.reset({
      itemGroupId: null, itemSubGroupId: null, itemCode: null,
      stockStatusId: null, stockStatusName: 'Available (AVL)',
      inventoryStatusId: null, inventoryStatusName: '',
      itemName: '', make: '', model: '', availableQty: 0,
      requiredQty: 1, issuedQty: 0, consumedQty: 0, pendingQty: 0,
      uom: '', uomId: null, uomName: '', remarks: '', approvalStatus: 'DRAFT'
    });
    this.store.materialForm.get('itemSubGroupId')?.disable();
    this.store.materialForm.get('itemCode')?.disable();
    this.store.materialForm.get('inventoryStatusId')?.enable();
    this.materialItemSubGroupOptions = [];
    this.materialItemOptions = [];
    this.showMaterialFormPanel = true;
    if (this.step6MaterialComponent) {
      this.step6MaterialComponent.loadItemGroupParam();
    }
    this.cdr.markForCheck();
  }

  onOpenEditMaterialDialog(index: number): void {
    if (this.isReadOnly) return;
    const ctrl = this.materials.at(index);
    if (!ctrl) return;

    const id = ctrl.get('id')?.value;
    const itemId = ctrl.get('itemCode')?.value;
    const issueData = this.store.materialIssueDetails.get(itemId) || this.store.materialIssueDetails.get(id);
    const issuedQty = Number(issueData?.issuedQty ?? ctrl.get('issuedQty')?.value) || 0;
    if (issuedQty > 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotEditIssuedMaterial', 'Cannot edit material that has already been issued.')
      );
      return;
    }

    this.editingMaterialIndex = index;

    const igId = ctrl.get('itemGroupId')?.value;
    const isgId = ctrl.get('itemSubGroupId')?.value;
    const itemCode = ctrl.get('itemCode')?.value;

    if (igId) {
      this.store.materialForm.get('itemSubGroupId')?.enable();
    } else {
      this.store.materialForm.get('itemSubGroupId')?.disable();
    }

    if (isgId) {
      this.store.materialForm.get('itemCode')?.enable();
    } else {
      this.store.materialForm.get('itemCode')?.disable();
    }

    this.store.materialForm.get('inventoryStatusId')?.enable();

    this.store.materialForm.patchValue({
      workItemId: ctrl.get('workItemId')?.value || null,
      itemGroupId: ctrl.get('itemGroupId')?.value,
      itemSubGroupId: ctrl.get('itemSubGroupId')?.value,
      itemCode: ctrl.get('itemCode')?.value,
      itemName: ctrl.get('itemName')?.value,
      stockStatusId: ctrl.get('stockStatusId')?.value || null,
      stockStatusName: ctrl.get('stockStatusName')?.value || '',
      inventoryStatusId: ctrl.get('inventoryStatusId')?.value || null,
      inventoryStatusName: ctrl.get('inventoryStatusName')?.value || '',
      make: ctrl.get('make')?.value,
      model: ctrl.get('model')?.value,
      availableQty: ctrl.get('availableQty')?.value,
      totalValue: ctrl.get('totalValue')?.value || 0,
      singleValue: ctrl.get('singleValue')?.value || 0,
      requiredQty: ctrl.get('requiredQty')?.value,
      approvedQty: ctrl.get('approvedQty')?.value,
      issuedQty: ctrl.get('issuedQty')?.value,
      consumedQty: ctrl.get('consumedQty')?.value,
      pendingQty: ctrl.get('pendingQty')?.value,
      returnedQty: ctrl.get('returnedQty')?.value,
      toBeReturnedQty: ctrl.get('toBeReturnedQty')?.value,
      uom: ctrl.get('uom')?.value || ctrl.get('uomName')?.value || '',
      uomId: ctrl.get('uomId')?.value,
      uomName: ctrl.get('uomName')?.value || ctrl.get('uom')?.value || '',
      remarks: ctrl.get('remarks')?.value,
      approvalStatus: ctrl.get('approvalStatus')?.value
    });

    if (!ctrl.get('singleValue')?.value) {
      this.fetchMaterialOnHandQty();
    }

    this.showMaterialFormPanel = true;
    this.cdr.markForCheck();
  }

  onCloseMaterialDialog(): void {
    this.showMaterialFormPanel = false;
    this.store.materialForm.reset();
    this.cdr.markForCheck();
  }

  fetchMaterialOnHandQty(): void {
    const itemId = this.store.materialForm.get('itemCode')?.value;
    const itemSubGroupId = this.store.materialForm.get('itemSubGroupId')?.value;
    const stockStatusId = this.store.materialForm.get('stockStatusId')?.value;
    const inventoryStatusId = this.store.materialForm.get('inventoryStatusId')?.value;
    const storeId = this.jobSheetForm.get('basic_info.storeId')?.value;
    const locationId = this.jobSheetForm.get('basic_info.locationId')?.value;

    if (!inventoryStatusId || !itemId || !locationId || !storeId) {
      this.store.materialForm.patchValue({ availableQty: 0, totalValue: 0, singleValue: 0, approxTotalAmount: 0 });
      this.cdr.markForCheck();
      return;
    }

    this.facade.getOnHandQty(locationId, storeId, itemId, itemSubGroupId, stockStatusId, inventoryStatusId).subscribe({
      next: (res) => {
        const dataArray = res?.data?.data || res?.data || res || [];
        const itemData = dataArray[0] || {};
        const qty = itemData?.stockQty ?? itemData?.availableQty ?? 0;
        let totVal = itemData?.totalValue;
        if (totVal === undefined || totVal === null) {
          const lots = itemData?.onHandInventoryLot || [];
          if (Array.isArray(lots) && lots.length > 0) {
            totVal = lots.reduce((acc: number, l: any) => acc + (Number(l.totalValue) || 0), 0);
          }
        }
        const totalValue = Number(totVal) || 0;
        const singleValue = (qty > 0 && totalValue > 0) ? (totalValue / qty) : 0;
        const reqQty = Number(this.store.materialForm.get('requiredQty')?.value) || 0;
        const approxTotalAmount = (singleValue > 0 && reqQty > 0) ? (singleValue * reqQty) : 0;

        const foundStockStatusId = itemData?.stockStatus?.id || itemData?.stockStatusId || itemData?.stock_status_id || null;
        const foundStockStatusName = itemData?.stockStatus?.nameCode || itemData?.stockStatusName || itemData?.stock_status_name || '';

        this.store.materialForm.patchValue({
          availableQty: qty,
          totalValue: totalValue,
          singleValue: singleValue,
          approxTotalAmount: approxTotalAmount,
          ...(foundStockStatusId ? { stockStatusId: foundStockStatusId } : {}),
          ...(foundStockStatusName ? { stockStatusName: foundStockStatusName } : {})
        });
        if (qty <= 0) {
          this.utilityService.showWarn(
            this.t('errorMessages.materialAvailableQtyZeroWarning', 'Selected material has 0 available quantity in stock.')
          );
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.store.materialForm.patchValue({ availableQty: 0, totalValue: 0, singleValue: 0, approxTotalAmount: 0 });
        this.cdr.markForCheck();
      }
    });
  }

  fetchOnHandQtyForMaterials(): void {
    if (!this.materials || this.materials.length === 0) return;
    const storeId = this.jobSheetForm.get('basic_info.storeId')?.value;
    const locationId = this.jobSheetForm.get('basic_info.locationId')?.value;
    if (!locationId || !storeId) return;

    this.materials.controls.forEach((ctrl) => {
      const itemId = ctrl.get('itemCode')?.value;
      const itemSubGroupId = ctrl.get('itemSubGroupId')?.value;
      const stockStatusId = ctrl.get('stockStatusId')?.value;
      const inventoryStatusId = ctrl.get('inventoryStatusId')?.value;
      const currentSingleVal = ctrl.get('singleValue')?.value;

      if (itemId && inventoryStatusId && (!currentSingleVal || currentSingleVal === 0)) {
        this.facade.getOnHandQty(locationId, storeId, itemId, itemSubGroupId, stockStatusId, inventoryStatusId).subscribe({
          next: (res) => {
            const dataArray = res?.data?.data || res?.data || res || [];
            const itemData = dataArray[0] || {};
            const qty = itemData?.stockQty ?? itemData?.availableQty ?? 0;
            let totVal = itemData?.totalValue;
            if (totVal === undefined || totVal === null) {
              const lots = itemData?.onHandInventoryLot || [];
              if (Array.isArray(lots) && lots.length > 0) {
                totVal = lots.reduce((acc: number, l: any) => acc + (Number(l.totalValue) || 0), 0);
              }
            }
            const totalValue = Number(totVal) || 0;
            const singleValue = (qty > 0 && totalValue > 0) ? (totalValue / qty) : 0;
            const reqQty = Number(ctrl.get('requiredQty')?.value) || 0;
            const approxTotalAmount = (singleValue > 0 && reqQty > 0) ? (singleValue * reqQty) : 0;

            const foundStockStatusId = itemData?.stockStatus?.id || itemData?.stockStatusId || itemData?.stock_status_id || null;
            const foundStockStatusName = itemData?.stockStatus?.nameCode || itemData?.stockStatusName || itemData?.stock_status_name || '';

            ctrl.patchValue({
              availableQty: qty,
              totalValue: totalValue,
              singleValue: singleValue,
              approxTotalAmount: approxTotalAmount,
              ...(foundStockStatusId ? { stockStatusId: foundStockStatusId } : {}),
              ...(foundStockStatusName ? { stockStatusName: foundStockStatusName } : {})
            });
            this.cdr.markForCheck();
          }
        });
      }
    });
  }

  onMaterialItemGroupChange(): void {
    const igId = this.store.materialForm.get('itemGroupId')?.value;
    this.store.materialForm.get('itemSubGroupId')?.setValue(null);
    this.store.materialForm.get('itemCode')?.setValue(null);
    this.materialItemSubGroupOptions = [];
    this.materialItemOptions = [];
    this.store.materialForm.patchValue({ make: '', model: '', availableQty: 0, issuedQty: 0, pendingQty: 0, uom: '', uomId: null, uomName: '' });

    if (!igId) {
      this.store.materialForm.get('itemSubGroupId')?.disable();
      this.store.materialForm.get('itemCode')?.disable();
      return;
    }

    this.store.materialForm.get('itemSubGroupId')?.enable();
    this.store.materialForm.get('inventoryStatusId')?.enable();
    this.store.materialForm.get('itemCode')?.disable();
    this.cdr.markForCheck();
  }

  onMaterialItemSubGroupChange(selectedOpt?: any): void {
    const optId = selectedOpt?.value ?? selectedOpt?.id ?? (typeof selectedOpt === 'string' ? selectedOpt : null);
    if (optId && this.store.materialForm.get('itemSubGroupId')?.value !== optId) {
      this.store.materialForm.patchValue({ itemSubGroupId: optId });
    }
    const isgId = this.store.materialForm.get('itemSubGroupId')?.value || optId;
    this.store.materialForm.get('itemCode')?.setValue(null);
    this.materialItemOptions = [];
    this.store.materialForm.patchValue({
      itemSubGroupName: selectedOpt?.label || selectedOpt?.nameCode || selectedOpt?.itemSubGroupName || '',
      make: '', model: '', availableQty: 0, issuedQty: 0, pendingQty: 0, uom: '', uomId: null, uomName: ''
    });

    if (!isgId) {
      this.store.materialForm.get('itemCode')?.disable();
      this.cdr.markForCheck();
      return;
    }

    this.store.materialForm.get('itemCode')?.enable();
    this.store.materialForm.get('inventoryStatusId')?.enable();
    this.cdr.markForCheck();
  }

  onMaterialItemChange(selectedOpt?: any): void {
    const selectedItemId = selectedOpt?.value ?? selectedOpt?.id ?? (typeof selectedOpt === 'string' ? selectedOpt : null);
    if (selectedItemId && this.store.materialForm.get('itemCode')?.value !== selectedItemId) {
      this.store.materialForm.patchValue({ itemCode: selectedItemId });
    }
    const itemId = this.store.materialForm.get('itemCode')?.value || selectedItemId;
    if (!selectedOpt && itemId && this.materialItemOptions?.length) {
      selectedOpt = this.materialItemOptions.find(o => o.value === itemId);
    }

    this.store.materialForm.get('inventoryStatusId')?.enable();

    if (!selectedOpt) {
      this.store.materialForm.patchValue({ make: '', model: '', availableQty: 0, totalValue: 0, singleValue: 0, approxTotalAmount: 0, issuedQty: 0, pendingQty: 0, uom: '', uomId: null, uomName: '' });
      this.cdr.markForCheck();
      return;
    }

    const item = selectedOpt.data || selectedOpt.fullData || selectedOpt;

    let uomStr = '';
    if (item.uom) {
      uomStr = typeof item.uom === 'object' ? (item.uom.codeValue || item.uom.name || item.uom.id || '') : String(item.uom);
    }

    let resolvedUom = null;
    let resolvedUomName = '';
    if (item.uom) {
      if (typeof item.uom === 'object') {
        resolvedUomName = item.uom.codeValue || item.uom.id || '';
        resolvedUom = item.uom.id || item.uom.codeValue || null;
      } else {
        resolvedUomName = String(item.uom);
        resolvedUom = String(item.uom);
      }
    } else {
      resolvedUom = item.uomId || null;
    }

    if (!resolvedUomName && resolvedUom && this.uomOptions && this.uomOptions.length > 0) {
      const foundUom = this.uomOptions.find(o => o.value === resolvedUom);
      if (foundUom) resolvedUomName = foundUom.label;
    }
    if (!resolvedUomName && uomStr) {
      resolvedUomName = uomStr;
    }

    let makeVal = '';
    if (item.make) {
      makeVal = typeof item.make === 'object' ? (item.make.nameCode || '') : String(item.make);
    }

    let modelVal = '';
    if (item.model) {
      modelVal = typeof item.model === 'object' ? (item.model.modelName || item.model.nameCode || '') : String(item.model);
    }

    this.store.materialForm.patchValue({
      itemName: item.itemName || item.nameCode || '',
      make: makeVal,
      model: modelVal,
      uom: uomStr || resolvedUomName || '',
      uomId: resolvedUom,
      uomName: resolvedUomName || uomStr || ''
    });

    const inventoryStatusId = this.store.materialForm.get('inventoryStatusId')?.value;
    if (inventoryStatusId) {
      this.fetchMaterialOnHandQty();
    } else {
      this.store.materialForm.patchValue({ availableQty: 0, totalValue: 0, singleValue: 0, approxTotalAmount: 0 });
      this.cdr.markForCheck();
    }
  }

  onMaterialStockStatusChange(selectedOpt?: any): void {
    const optId = selectedOpt?.value ?? selectedOpt?.id ?? (typeof selectedOpt === 'string' ? selectedOpt : null);
    if (optId && this.store.materialForm.get('stockStatusId')?.value !== optId) {
      this.store.materialForm.patchValue({ stockStatusId: optId });
    }
    const stockStatusId = this.store.materialForm.get('stockStatusId')?.value || optId;
    if (selectedOpt) {
      const statusName = selectedOpt.label || selectedOpt.fullData?.nameCode || selectedOpt.fullData?.status || '';
      this.store.materialForm.patchValue({ stockStatusName: statusName });
    } else if (!stockStatusId) {
      this.store.materialForm.patchValue({ stockStatusName: '' });
    }
    const inventoryStatusId = this.store.materialForm.get('inventoryStatusId')?.value;
    if (inventoryStatusId) {
      this.fetchMaterialOnHandQty();
    }
  }

  onMaterialInventoryStatusChange(selectedOpt?: any): void {
    const optId = selectedOpt?.value ?? selectedOpt?.id ?? (typeof selectedOpt === 'string' ? selectedOpt : null);
    if (optId && this.store.materialForm.get('inventoryStatusId')?.value !== optId) {
      this.store.materialForm.patchValue({ inventoryStatusId: optId });
    }
    const inventoryStatusId = this.store.materialForm.get('inventoryStatusId')?.value || optId;
    if (selectedOpt) {
      const statusName = selectedOpt.label || selectedOpt.fullData?.nameCode || selectedOpt.fullData?.status || '';
      this.store.materialForm.patchValue({ inventoryStatusName: statusName });
    } else if (!inventoryStatusId) {
      this.store.materialForm.patchValue({ inventoryStatusName: '', inventoryStatusId: null });
    }
    if (inventoryStatusId) {
      this.fetchMaterialOnHandQty();
    } else {
      this.store.materialForm.patchValue({ availableQty: 0, totalValue: 0, singleValue: 0, approxTotalAmount: 0 });
      this.cdr.markForCheck();
    }
  }

  onSaveMaterialDialog(): void {
    if (this.store.materialForm.invalid) return;

    const formVal = this.store.materialForm.getRawValue();

    // Duplicate material row safeguard
    const isDuplicate = this.materials.controls.some((ctrl, i) => {
      if (this.editingMaterialIndex !== null && i === this.editingMaterialIndex) {
        return false;
      }
      const existingItemCode = ctrl.get('itemCode')?.value;
      const existingInvStatusId = ctrl.get('inventoryStatusId')?.value;

      const itemMatch = existingItemCode && existingItemCode === formVal.itemCode;
      const invStatusMatch = (!existingInvStatusId && !formVal.inventoryStatusId) || existingInvStatusId === formVal.inventoryStatusId;

      return itemMatch && invStatusMatch;
    });

    if (isDuplicate) {
      this.utilityService.showWarn(this.t('errorMessages.materialDuplicationNotAllowed', 'Material duplication is not allowed'));
      return;
    }

    const igOpt = this.materialItemGroupOptions.find((o: any) => o.value === formVal.itemGroupId)
    const isgOpt = this.materialItemSubGroupOptions.find(o => o.value === formVal.itemSubGroupId);
    const itemOpt = this.materialItemOptions.find(o => o.value === formVal.itemCode);
    const uomOpt = this.uomOptions.find(o => o.value === formVal.uomId);

    let totalVal = formVal.totalValue;
    let singleVal = formVal.singleValue;
    if ((!singleVal || singleVal === 0) && this.editingMaterialIndex !== null) {
      const existingCtrl = this.materials.at(this.editingMaterialIndex);
      if (existingCtrl) {
        totalVal = existingCtrl.get('totalValue')?.value || totalVal || 0;
        singleVal = existingCtrl.get('singleValue')?.value || singleVal || 0;
      }
    }
    const availQty = formVal.availableQty ?? null;
    if ((!singleVal || singleVal === 0) && totalVal > 0 && availQty > 0) {
      singleVal = totalVal / availQty;
    }

    const effectiveQty = formVal.approvedQty ? Number(formVal.approvedQty) : (Number(formVal.requiredQty) || 0);
    const approxVal = (singleVal && singleVal > 0) ? (singleVal * effectiveQty) : 0;

    const uomVal = formVal.uom || (typeof itemOpt?.fullData?.uom === 'string' ? itemOpt.fullData.uom : '') || (typeof itemOpt?.data?.uom === 'string' ? itemOpt.data.uom : '') || formVal.uomName || '';

    const matData = {
      id: this.editingMaterialIndex !== null ? this.materials.at(this.editingMaterialIndex).get('id')?.value : null,
      workItemId: formVal.workItemId || null,
      itemGroupId: formVal.itemGroupId,
      itemGroupName: igOpt?.label || this.step6MaterialComponent?.itemGroupName || formVal.itemGroupName || '',
      itemSubGroupId: formVal.itemSubGroupId,
      itemSubGroupName: formVal.itemSubGroupName || this.step6MaterialComponent?.selectedItemSubGroupData?.label || isgOpt?.label || '',
      itemCode: formVal.itemCode,
      itemName: formVal.itemName || this.step6MaterialComponent?.selectedItemData?.label || itemOpt?.label || '',
      stockStatusId: formVal.stockStatusId || null,
      stockStatusName: formVal.stockStatusName || 'Available (AVL)',
      inventoryStatusId: formVal.inventoryStatusId || null,
      inventoryStatusName: formVal.inventoryStatusName || '',
      make: formVal.make || '',
      model: formVal.model || '',
      availableQty: availQty,
      totalValue: totalVal ?? 0,
      singleValue: singleVal ?? 0,
      approxTotalAmount: approxVal,
      requiredQty: formVal.requiredQty,
      approvedQty: formVal.approvedQty ?? null,
      issuedQty: formVal.issuedQty ?? null,
      consumedQty: formVal.consumedQty ?? null,
      pendingQty: formVal.pendingQty ?? null,
      uom: uomVal,
      uomId: formVal.uomId,
      uomName: formVal.uomName || uomVal || uomOpt?.label || formVal.uomId || '',
      remarks: formVal.remarks || '',
      approvalStatus: formVal.approvalStatus || 'DRAFT'
    };

    if (this.editingMaterialIndex !== null) {
      const ctrl = this.materials.at(this.editingMaterialIndex);
      ctrl.patchValue(matData);
    } else {
      this.addMaterialItem(matData);
    }

    this.onCloseMaterialDialog();
    this.cdr.markForCheck();
  }

  addMaterialItem(item?: any): void {
    const uomVal = item?.uom || (typeof item?.item?.uom === 'string' ? item.item.uom : '') || item?.uomName || '';
    let resolvedUomName = item?.uomName || uomVal || '';
    if (!resolvedUomName && item?.uom) {
      resolvedUomName = typeof item.uom === 'object'
        ? (item.uom.codeValue || item.uom.id || '')
        : String(item.uom);
    }
    if (!resolvedUomName && item?.uomId && this.uomOptions?.length > 0) {
      const foundUom = this.uomOptions.find(o => o.value === item.uomId);
      if (foundUom) resolvedUomName = foundUom.label;
    }
    if (!resolvedUomName && uomVal) {
      resolvedUomName = uomVal;
    }

    const itemCodeVal = item?.itemCode || item?.itemId || null;
    const itemNameVal = item?.itemName || item?.item?.nameCode || item?.item?.itemName || '';
    const itemGroupNameVal = item?.itemGroupName || item?.itemGroup?.nameCode || item?.itemGroup?.itemGroupName || '';
    const itemSubGroupNameVal = item?.itemSubGroupName || item?.itemSubGroup?.nameCode || item?.itemSubGroup?.itemSubGroupName || '';
    let makeVal = item?.make || item?.item?.make || '';
    if (makeVal && typeof makeVal === 'object') {
      makeVal = makeVal.nameCode || '';
    }
    let modelVal = item?.model || item?.item?.model || '';
    if (modelVal && typeof modelVal === 'object') {
      modelVal = modelVal.modelName || modelVal.nameCode || '';
    }
    const statusVal = item?.status || item?.approvalStatus || 'DRAFT';
    const stockStatusIdVal = item?.stockStatusId || item?.stockStatus?.id || item?.stock_status || null;
    const stockStatusNameVal = item?.stockStatusName || item?.stockStatus?.nameCode || item?.stockStatus?.status || item?.stockStatus?.codeValue || '';
    const inventoryStatusIdVal = item?.inventoryStatusId || item?.inventoryStatus?.id || item?.inventory_status || null;
    const inventoryStatusNameVal = item?.inventoryStatusName || item?.inventoryStatus?.nameCode || item?.inventoryStatus?.status || item?.inventoryStatus?.codeValue || '';

    let totalValueVal = item?.totalValue ?? item?.totalAmount;
    if (totalValueVal === undefined || totalValueVal === null) {
      const lots = item?.onHandInventoryLot || item?.on_hand_inventory_lot || [];
      if (Array.isArray(lots) && lots.length > 0) {
        totalValueVal = lots.reduce((acc: number, l: any) => acc + (Number(l.totalValue) || 0), 0);
      }
    }
    const totalVal = Number(totalValueVal) || 0;
    const stockQtyVal = item?.availableQty ?? item?.stockQty ?? 0;
    const singleVal = (item?.singleValue != null && Number(item.singleValue) > 0)
      ? Number(item.singleValue)
      : ((stockQtyVal > 0 && totalVal > 0) ? (totalVal / stockQtyVal) : 0);
    const reqQtyVal = item?.approvedQty != null && Number(item.approvedQty) > 0
      ? Number(item.approvedQty)
      : (Number(item?.requiredQty) || 0);
    const approxTotalVal = (item?.approxTotalAmount != null && Number(item.approxTotalAmount) > 0)
      ? Number(item.approxTotalAmount)
      : ((singleVal > 0 && reqQtyVal > 0) ? (singleVal * reqQtyVal) : 0);

    const group = this.fb.group({
      id: [item?.id || null],
      workItemId: [item?.workItemId || null],
      itemGroupId: [item?.itemGroupId || null, Validators.required],
      itemGroupName: [itemGroupNameVal],
      itemSubGroupId: [item?.itemSubGroupId || null, Validators.required],
      itemSubGroupName: [itemSubGroupNameVal],
      itemCode: [itemCodeVal, Validators.required],
      itemName: [itemNameVal],
      stockStatusId: [stockStatusIdVal],
      stockStatusName: [stockStatusNameVal],
      inventoryStatusId: [inventoryStatusIdVal, Validators.required],
      inventoryStatusName: [inventoryStatusNameVal],
      make: [{ value: makeVal, disabled: true }],
      model: [{ value: modelVal, disabled: true }],
      availableQty: [{ value: item?.availableQty ?? item?.stockQty ?? null, disabled: true }],
      totalValue: [totalVal],
      singleValue: [singleVal],
      approxTotalAmount: [approxTotalVal],
      requiredQty: [item?.requiredQty ?? null, [Validators.required, Validators.min(1)]],
      approvedQty: [{ value: item?.approvedQty ?? null, disabled: true }],
      issuedQty: [{ value: item?.issuedQty ?? null, disabled: true }],
      consumedQty: [{ value: item?.consumedQty ?? null, disabled: true }],
      pendingQty: [{ value: item?.pendingQty ?? null, disabled: true }],
      returnedQty: [{ value: item?.returnedQty ?? null, disabled: true }],
      toBeReturnedQty: [{ value: item?.toBeReturnedQty ?? null, disabled: true }],
      uom: [uomVal],
      uomId: [item?.uomId || null],
      uomName: [resolvedUomName],
      remarks: [item?.remarks || ''],
      approvalStatus: [statusVal]
    });
    this.materials.push(group);
    this.cdr.markForCheck();
  }

  onRemoveMaterialItem(index: number): void {
    if (this.isReadOnly) return;
    const ctrl = this.materials.at(index);
    if (!ctrl) return;

    const id = ctrl.get('id')?.value;
    const itemId = ctrl.get('itemCode')?.value;
    const issueData = this.store.materialIssueDetails.get(itemId) || this.store.materialIssueDetails.get(id);
    const issuedQty = Number(issueData?.issuedQty ?? ctrl.get('issuedQty')?.value) || 0;
    if (issuedQty > 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotDeleteIssuedMaterial', 'Cannot delete material that has already been issued.')
      );
      return;
    }

    this.materials.removeAt(index);
    this.cdr.markForCheck();
  }


  onOpenIssueHistory(rowIndex: number): void {
    const ctrl = this.materials.at(rowIndex);
    const materialRequestId: string = ctrl.get('id')?.value;
    if (!materialRequestId) return;

    this.selectedItemHistoryLabel = ctrl.get('itemName')?.value || '';
    this.selectedItemTotalRequired = ctrl.get('requiredQty')?.value ?? 0;
    this.selectedItemHistory = [];
    this.selectedItemTotalIssued = 0;
    this.issueHistoryLoading = true;
    this.issueHistoryLoadingId = materialRequestId;
    this.issueHistoryDialogVisible = true;
    this.cdr.markForCheck();

    const payload = {
      page: 1, limit: 100, sortBy: 'createdAt', sortOrder: 'desc',
      select: {
        materialRequestId: true, status: true, requiredQty: true,
        approvedQty: true, issuedQty: true, balanceQty: true, issueQty: true, remarks: true,
        item: { select: { itemCode: true, itemName: true, id: true } },
        issueHistory: { select: { issueQty: true, issuedBy: true, remarks: true, issuedAt: true } }
      },
      filters: { materialRequestId }
    };

    this.materialAgainstJobsheetService.getMaterialAgainstJobsheetList(payload).subscribe({
      next: (res: any) => {
        const records: any[] = res?.data?.data || [];
        const first = records[0];
        const history = first?.issueHistory || [];
        this.selectedItemHistory = history.map((h: any) => ({
          issueQty: h.issueQty ?? 0,
          issuedBy: h.issuedBy || '',
          remarks: h.remarks || '',
          issuedAt: h.issuedAt || ''
        }));
        this.selectedItemTotalIssued = this.selectedItemHistory.reduce((sum, h) => sum + (h.issueQty ?? 0), 0);
        this.selectedItemTotalRequired = first?.requiredQty ?? this.selectedItemTotalRequired;
        this.issueHistoryLoading = false;
        this.issueHistoryLoadingId = null;
        this.cdr.markForCheck();
      },
      error: () => {
        this.selectedItemHistory = [];
        this.issueHistoryLoading = false;
        this.issueHistoryLoadingId = null;
        this.utilityService.showError(this.t('errorMessages.failedToLoadIssueHistory', 'Failed to load issue history'));
        this.cdr.markForCheck();
      }
    });
  }

  // ── ORM Methods ───────────────────────────────────────────────────────────

  verifyOrmItem(orm: any): void {
    const id = orm.ormId || orm.id;
    if (!id || this.ormVerifyingIds.has(id)) return;

    this.ormVerifyingIds.add(id);
    this.cdr.markForCheck();

    this.facade.verifyOrm(id).subscribe({
      next: (verificationData) => {
        const idx = this.ormList.findIndex(o => (o.ormId || o.id) === id);
        if (idx !== -1) {
          const updatedOrm = {
            ...this.ormList[idx],
            ...verificationData,
            status: verificationData.status || { codeValue: 'Approved' },
            ormStatus: verificationData.status?.codeValue || verificationData.ormStatus || 'Approved',
            verifiedById: verificationData.verifiedById || this.ormList[idx].verifiedById,
            verifiedBy: verificationData.verifiedBy || this.ormList[idx].verifiedBy,
            verificationRemarks: verificationData.verificationRemarks || this.ormList[idx].verificationRemarks,
            approvedAmount: verificationData.approvedAmount != null ? Number(verificationData.approvedAmount) : this.ormList[idx].approvedAmount,
            verificationDate: verificationData.verificationDate || new Date().toISOString()
          };
          this.ormList = [
            ...this.ormList.slice(0, idx),
            updatedOrm,
            ...this.ormList.slice(idx + 1)
          ];
        }
        this.ormVerifyingIds.delete(id);
        // this.utilityService.showSuccess(this.t('successMessages.ormVerified', 'ORM verified successfully'));
        this.cdr.markForCheck();

        if (this.store.jobSheetId()) {
          const mappedOrms = this.getMappedOrms();
          this.facade.updateJobSheet(this.store.jobSheetId()!, { ormDetails: mappedOrms }).subscribe({
            next: () => {
              this.store.initialValue.set({ ...this.store.initialValue(), ormDetails: mappedOrms });
              this.cdr.markForCheck();
            },
            error: (err) => {
              console.error('Failed to sync verified ORM to Job Sheet:', err);
              this.cdr.markForCheck();
            }
          });
        }
      },
      error: (err) => {
        this.ormVerifyingIds.delete(id);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.ormVerifyFailed', 'Failed to verify ORM'));
        this.cdr.markForCheck();
      }
    });
  }

  private getMappedOrms(): any[] {
    return this.ormList.map((orm: any) => ({
      ormId: orm.ormId || orm.id || null,
      ormNumber: orm.ormNumber || null,
      ormType: orm.ormType?.codeValue || orm.ormType || null,
      ormNature: orm.ormNature?.codeValue || orm.ormNature || null,
      ormPlace: orm.ormPlace || null,
      ormStatus: orm.status?.codeValue || orm.ormStatus?.codeValue || orm.ormStatus || orm.status || null,
      ormDate: formatToISODate(orm.ormDate),
      approvedAmount: orm.approvedAmount != null ? Number(orm.approvedAmount) : null,
      requestedAmount: orm.approxAmount != null ? Number(orm.approxAmount) : (orm.requestedAmount != null ? Number(orm.requestedAmount) : null),
      approxAmount: orm.approxAmount != null ? Number(orm.approxAmount) : (orm.requestedAmount != null ? Number(orm.requestedAmount) : null),
      driverComments: orm.driverComments || null,
      remarks: orm.remarks || null,
      fleetSupervisorRemarks: orm.fleetSupervisorRemarks || null,
      maintenanceSupervisorRemarks: orm.maintenanceSupervisorRemarks || null,
      maintenanceSupervisorName: orm.maintenanceSupervisorName || orm.maintenanceSupervisor?.nameCode || orm.maintenanceSupervisor?.name || null,
      verificationDate: formatToISODate(orm.verificationDate),
      verifiedBy: orm.verifiedBy || null,
      verificationRemarks: orm.verificationRemarks || null,
    }));
  }

  private normalizeOrmList(orms: any[]): any[] {
    return (orms || []).map((orm: any) => {
      const typeVal = orm.ormType?.codeValue || orm.ormType || null;
      const natureVal = orm.ormNature?.codeValue || orm.ormNature || null;
      const statusVal = orm.status?.codeValue || orm.ormStatus?.codeValue || orm.ormStatus || orm.status || null;
      const reqAmt = orm.approxAmount !== undefined ? orm.approxAmount : orm.requestedAmount;
      const maintSupName = orm.maintenanceSupervisorName || orm.maintenanceSupervisor?.nameCode || orm.maintenanceSupervisor?.name || null;
      return {
        ...orm,
        ormType: typeVal,
        ormNature: natureVal,
        ormStatus: statusVal,
        requestedAmount: reqAmt,
        approxAmount: reqAmt,
        maintenanceSupervisorName: maintSupName
      };
    });
  }

  loadOrmsIfNeeded(force = false): void {
    if (this.isReadOnly) return;

    // Check if ORMs are already loaded/cached in this.ormList or initialValue
    const hasCachedOrms = (this.ormList && this.ormList.length > 0) ||
      (this.store.initialValue()?.ormDetails && this.store.initialValue().ormDetails.length > 0);

    if (!force && hasCachedOrms) {
      return;
    }

    const rawVehicleId = this.jobSheetForm.get('basic_info.vehicleId')?.value;
    const vehicleId = rawVehicleId && typeof rawVehicleId === 'object' ? rawVehicleId.value : rawVehicleId;

    if (!vehicleId) {
      this.ormList = [];
      this.cdr.markForCheck();
      return;
    }

    this.ormLoading = true;
    this.cdr.markForCheck();

    this.facade.getOrmsForVehicle(vehicleId, this.store.prevJobSheetCompletionDate).subscribe({
      next: (orms) => {
        this.ormList = this.normalizeOrmList(orms);
        this.ormLoading = false;
        this.cdr.markForCheck();

        // Save immediately to Job Sheet if jobSheetId exists and we have ORMs loaded
        if (this.store.jobSheetId() && this.ormList.length > 0) {
          const mappedOrms = this.getMappedOrms();
          this.facade.updateJobSheet(this.store.jobSheetId()!, { ormDetails: mappedOrms }).subscribe({
            next: () => {
              this.store.initialValue.set({ ...this.store.initialValue(), ormDetails: mappedOrms });
              this.cdr.markForCheck();
            },
            error: (err) => {
              console.error('Failed to sync loaded ORMs to Job Sheet:', err);
            }
          });
        }
      },
      error: (err) => {
        console.error('Error loading ORMs:', err);
        this.ormList = [];
        this.ormLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  loadWorkGroupsIfNeeded(): void {
    if (this.isReadOnly || this.workGroupsLoaded) return;

    this.facade.getMechanicWorkGroups().subscribe({
      next: (options) => {
        this.workGroupOptions = options;
        this.workGroupsLoaded = true;
        this.cdr.markForCheck();
      }
    });
  }

  loadToolsIfNeeded(force = false): void {
    if (this.toolsLoading) {
      return;
    }

    const hasCachedTools = (this.toolsList && this.toolsList.length > 0) ||
      (this.store.initialValue()?.tools && this.store.initialValue().tools.length > 0);

    const jobSheetId = this.store.jobSheetId() || this.jobSheetId;

    if (!force && (this.toolsLoaded || hasCachedTools)) {
      if ((!this.toolsList || this.toolsList.length === 0) && this.store.initialValue()?.tools?.length > 0) {
        if (this.store.initialValue()?.toolVerificationHistories) {
          this.toolVerificationHistories = this.store.initialValue().toolVerificationHistories;
        }
        this.toolsList = this.normalizeToolsList(this.store.initialValue().tools, this.toolVerificationHistories);
        this.toolsLoaded = true;
        this.cdr.markForCheck();
      }
      return;
    }

    if (force && jobSheetId) {
      this.toolsLoading = true;
      this.cdr.markForCheck();
      this.facade.getJobSheetDetail(jobSheetId).subscribe({
        next: (detail: any) => {
          if (detail?.toolVerificationHistories && Array.isArray(detail.toolVerificationHistories)) {
            this.toolVerificationHistories = detail.toolVerificationHistories;
          }
          const toolsSource = detail?.tools;
          if (toolsSource && Array.isArray(toolsSource) && toolsSource.length > 0) {
            this.toolsList = this.normalizeToolsList(toolsSource, this.toolVerificationHistories);
            this.store.initialValue.set({
              ...this.store.initialValue(),
              tools: toolsSource,
              toolVerificationHistories: this.toolVerificationHistories
            });
            this.toolsLoaded = true;
          }
          this.toolsLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.toolsLoading = false;
          this.cdr.markForCheck();
        }
      });
      return;
    }

    const rawVehicleId = this.jobSheetForm.get('basic_info.vehicleId')?.value;
    const vehicleId = rawVehicleId && typeof rawVehicleId === 'object' ? rawVehicleId.value : rawVehicleId;

    if (!vehicleId) {
      this.toolsList = [];
      this.toolsLoaded = false;
      this.toolsLoading = false;
      this.cdr.markForCheck();
      return;
    }

    this.toolsLoading = true;
    this.cdr.markForCheck();
    this.fetchActiveToolsByVehicle(vehicleId);
  }

  private fetchActiveToolsByVehicle(vehicleId: string): void {
    this.facade.getActiveToolsByVehicle(vehicleId).subscribe({
      next: (tools: any[]) => {
        const histories = this.toolVerificationHistories.length > 0
          ? this.toolVerificationHistories
          : (this.store.initialValue()?.toolVerificationHistories || []);
        this.toolsList = this.normalizeToolsList(tools, histories);
        this.toolsLoading = false;
        this.toolsLoaded = true;
        this.cdr.markForCheck();
      },
      error: () => {
        this.toolsList = [];
        this.toolsLoading = false;
        this.toolsLoaded = false;
        this.utilityService.showError(this.t('errorMessages.failedToLoadTools', 'Failed to load vehicle tools.'));
        this.cdr.markForCheck();
      }
    });
  }

  private normalizeToolsList(tools: any[], extraHistories?: any[]): any[] {
    if (!Array.isArray(tools)) return [];
    const allHistories = Array.isArray(extraHistories) && extraHistories.length > 0
      ? extraHistories
      : (this.toolVerificationHistories && this.toolVerificationHistories.length > 0
        ? this.toolVerificationHistories
        : (this.store.initialValue()?.toolVerificationHistories || []));

    return tools.map(tool => {
      const vt = (tool && typeof tool.vehicleTool === 'object' && tool.vehicleTool) ? tool.vehicleTool : {};

      const toolItemId = tool.itemId || tool.item?.id || vt.itemId || vt.item?.id;
      const toolVehicleToolId = tool.vehicleToolId || vt.id || tool.id;
      const toolSerial = tool.serialNo ?? vt.serialNo ?? null;

      const directHistories = Array.isArray(tool.verificationHistories)
        ? tool.verificationHistories
        : (Array.isArray(vt.verificationHistories)
          ? vt.verificationHistories
          : (Array.isArray(tool.verifications) ? tool.verifications : []));

      const matchedFromGlobal = allHistories.filter((hist: any) => {
        if (!hist) return false;
        const itemIdMatches = toolItemId && (hist.itemId === toolItemId);
        const vehicleToolIdMatches = toolVehicleToolId && (hist.vehicleToolId === toolVehicleToolId);
        if (!itemIdMatches && !vehicleToolIdMatches) return false;
        const histSerial = hist.serialNo ?? null;
        if (toolSerial && histSerial && String(toolSerial).trim() !== String(histSerial).trim()) {
          return false;
        }
        return true;
      });

      const histories = [...directHistories];
      for (const h of matchedFromGlobal) {
        const alreadyExists = histories.some((m: any) =>
          (h.id && m.id && h.id === m.id) ||
          (h.verifiedAt && m.verifiedAt && h.verifiedAt === m.verifiedAt && h.quantity === m.quantity)
        );
        if (!alreadyExists) {
          histories.push(h);
        }
      }

      histories.sort((a: any, b: any) => {
        const timeA = new Date(a.verifiedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.verifiedAt || b.createdAt || 0).getTime();
        return timeB - timeA;
      });

      let latestHistory: any = histories.length > 0 ? histories[0] : null;

      // Only read quantity from verificationHistories, keeping status as PENDING so user can verify it
      const isVerifiedOnThisJobSheet = tool.isVerified === true;
      const isVerified = isVerifiedOnThisJobSheet;

      const verificationStatus = isVerifiedOnThisJobSheet
        ? (tool.verificationStatus || vt.verificationStatus || 'Present')
        : 'PENDING';

      // In a scenario when there is verificationHistories:
      // If already verified on this job sheet, issueQty is tool.issueQty (equipment qty) and quantity is userEnteredQty
      // If not yet verified on this job sheet, equipment quantity is latestHistory.quantity and current quantity is also that
      const equipmentQty = isVerifiedOnThisJobSheet
        ? Number(tool.issueQty ?? tool.issuedQty ?? vt.quantity ?? vt.qty ?? tool.qty ?? (latestHistory?.issueQty) ?? (latestHistory?.quantity) ?? tool.quantity ?? 1)
        : ((latestHistory?.quantity !== undefined && latestHistory.quantity !== null)
          ? Number(latestHistory.quantity)
          : Number(tool.issueQty ?? tool.issuedQty ?? vt.quantity ?? vt.qty ?? tool.qty ?? tool.quantity ?? 1));

      const userEnteredQty = isVerifiedOnThisJobSheet
        ? Number(tool.quantity ?? equipmentQty)
        : equipmentQty;

      const currentQty = tool.currentQty !== undefined && tool.currentQty !== null
        ? Number(tool.currentQty)
        : (isVerifiedOnThisJobSheet && tool.quantity !== undefined && tool.quantity !== null
          ? Number(tool.quantity)
          : equipmentQty);

      const verifiedAt = isVerifiedOnThisJobSheet ? (tool.verifiedAt || vt.verifiedAt || null) : null;
      const remarks = tool.remarks ?? vt.remarks ?? null;

      return {
        ...vt,
        ...tool,
        id: tool.id || vt.id,
        vehicleToolId: tool.vehicleToolId || vt.id || undefined,
        vehicleTool: tool.vehicleTool || (Object.keys(vt).length > 0 ? vt : undefined),
        itemId: tool.itemId || tool.item?.id || vt.itemId || vt.item?.id,
        itemGroupId: tool.itemGroupId || tool.itemGroup?.id || vt.itemGroupId || vt.itemGroup?.id,
        itemSubGroupId: tool.itemSubGroupId || tool.itemSubGroup?.id || vt.itemSubGroupId || vt.itemSubGroup?.id,
        serialNo: tool.serialNo ?? vt.serialNo ?? null,
        item: {
          ...(vt.item || {}),
          ...(tool.item || {}),
          nameCode: tool.item?.nameCode || vt.item?.nameCode,
          itemName: tool.item?.itemName || vt.item?.itemName || tool.item?.nameCode || vt.item?.nameCode,
          itemCode: tool.item?.itemCode || vt.item?.itemCode,
          partModel: tool.item?.partModel ?? vt.item?.partModel ?? null,
          uom: tool.item?.uom || vt.item?.uom || tool.uom || vt.uom
        },
        itemGroup: {
          ...(vt.itemGroup || {}),
          ...(tool.itemGroup || {}),
          nameCode: tool.itemGroup?.nameCode || vt.itemGroup?.nameCode,
          itemGroupName: tool.itemGroup?.itemGroupName || vt.itemGroup?.itemGroupName || tool.itemGroup?.nameCode || vt.itemGroup?.nameCode
        },
        itemSubGroup: {
          ...(vt.itemSubGroup || {}),
          ...(tool.itemSubGroup || {}),
          nameCode: tool.itemSubGroup?.nameCode || vt.itemSubGroup?.nameCode,
          itemSubGroupName: tool.itemSubGroup?.itemSubGroupName || vt.itemSubGroup?.itemSubGroupName || tool.itemSubGroup?.nameCode || vt.itemSubGroup?.nameCode
        },
        verificationHistories: histories,
        issueQty: equipmentQty,
        quantity: userEnteredQty,
        qty: equipmentQty,
        currentQty,
        selectedSerialNos: Array.isArray(tool.selectedSerialNos) ? tool.selectedSerialNos : undefined,
        uom: tool.uom || vt.uom || tool.item?.uom || vt.item?.uom || '',
        isVerified,
        verificationStatus,
        verifiedAt,
        materialRequest: tool.materialRequest || vt.materialRequest || null,
        issuedDate: tool.issuedDate || vt.issuedDate || null,
        status: tool.status || verificationStatus || vt.status || 'Active',
        remarks,
        createdBy: tool.createdBy || vt.createdBy || null
      };
    });
  }

  // ── Step 1 event handlers ─────────────────────────────────────────────────

  /**
   * Resets all downstream data that depends on the vehicle (Step 2–5 content).
   * Called either silently (Scenario 1: unsaved) or after user confirmation (Scenario 2: saved).
   */
  private resetDownstreamData(): void {
    this.driverComplaints.clear();
    this.preventiveMaintenances.clear();
    this.materials.clear();
    this.ormList = [];
    this.toolsList = [];
    this.toolVerificationHistories = [];
    this.toolsLoaded = false;
    this.store.pmScheduleLoaded = false;
    this.store.ormLoadedFromDetail = false;
    this.lastJobSheetNoFetched = false;
    this.store.vehicleInfo = null;
    this.store.driverInfo = null;
    this.store.tripSheetNumber = '';
    this.store.tripSheetStatus = '';
    this.store.lastKm = 0;
    this.jobSheetForm.patchValue({
      basic_info: {
        driverId: null, driverCode: null, driverName: null,
        licenseNumber: null, licenseValidTill: null,
        tripSheetNumber: null, tripSheetStatus: null,
        lastJobSheetNo: null, kmReading: null, addKmRun: null,
        totalTyres: null, modelName: null
      }
    }, { emitEvent: false });
    this.cdr.markForCheck();
  }

  onLocationChange(event: any): void {
    const locId = event?.value;
    const selectedLocOpt = this.locationOptions.find(o => o.value === locId);
    this.store.locationName = selectedLocOpt?.label || '';
    this.storeOptions = [];
    this.jobSheetForm.get('basic_info.storeId')?.setValue(null);
    this.materials.clear();
  }

  onLocationFilter(e: any): void {
    const query = e.filter !== undefined ? e.filter : e.query;
    this.facade.searchLocations(query).subscribe({
      next: (res) => {
        this.locationOptions = res;
        const currentLocId = this.jobSheetForm.get('basic_info.locationId')?.value;
        if (currentLocId) {
          const currentLocIdStr = typeof currentLocId === 'object' ? currentLocId.value : currentLocId;
          const exists = this.locationOptions.some(opt => opt.value === currentLocIdStr);
          if (!exists) {
            const initialVal = this.store.initialValue();
            const matchedLoc = initialVal?.location;
            const label = matchedLoc?.nameCode || matchedLoc?.name || initialVal?.locationName || 'Selected Location';
            this.locationOptions = [{ label, value: currentLocIdStr }, ...this.locationOptions];
          }
        }
        this.cdr.markForCheck();
      }
    });
  }

  onVehicleFilter(e: any): void {
    const query = e.filter !== undefined ? e.filter : e.query;
    this.facade.searchVehicles(query).subscribe({
      next: (res) => {
        this.vehicleOptions = res;
        const currentVehicleId = this.jobSheetForm.get('basic_info.vehicleId')?.value;
        if (currentVehicleId) {
          const currentVehicleIdStr = typeof currentVehicleId === 'object' ? currentVehicleId.value : currentVehicleId;
          const exists = this.vehicleOptions.some(opt => opt.value === currentVehicleIdStr);
          if (!exists && this.selectedVehicleOption) {
            this.vehicleOptions = [this.selectedVehicleOption, ...this.vehicleOptions];
          }
        }
        this.cdr.markForCheck();
      }
    });
  }

  onVehicleSelect(event: any, isProgrammatic = false): void {
    let optionObj = event;
    if (event && event.value !== undefined && typeof event.value === 'object') {
      optionObj = event.value;
    }

    const val = optionObj && typeof optionObj === 'object' ? optionObj.value : event?.value || event;
    if (!val) {
      const prevVehicleId = this._prevVehicleId || this.selectedVehicleOption?.value || this.selectedVehicleOption?.id;
      const prevVehicleOption = this.selectedVehicleOption;
      const hasPreviousVehicle = Boolean(
        prevVehicleId ||
        this.store.vehicleNumber ||
        prevVehicleOption ||
        this.store.jobSheetId()
      );

      if (!isProgrammatic && !this._suppressFieldChangeConfirm && hasPreviousVehicle) {
        this.confirmationService.confirm({
          key: 'jobSheetFieldChangeConfirm',
          header: this.t('dialogs.confirmFieldChange', 'Confirm Change'),
          message: this.t(
            'dialogs.vehicleChangeWarning',
            'Changing the Vehicle will reset: Driver Details, KM Reading, Trip Sheet, Driver Complaints, Work List, Mechanics, and ORM data. This cannot be undone. Continue?'
          ),
          icon: 'pi pi-exclamation-triangle',
          acceptLabel: this.t('buttons.yes', 'Yes, Continue'),
          rejectLabel: this.t('buttons.cancel', 'Cancel'),
          acceptButtonStyleClass: 'p-button-danger',
          accept: () => {
            this._clearVehicleData(isProgrammatic);
          },
          reject: () => {
            this.jobSheetForm.get('basic_info.vehicleId')?.setValue(prevVehicleId ?? null, { emitEvent: false });
            this.selectedVehicleOption = prevVehicleOption ? { ...prevVehicleOption } : null;
            this.cdr.markForCheck();
          }
        });
        return;
      }

      this._clearVehicleData(isProgrammatic);
      return;
    }

    if (optionObj && typeof optionObj === 'object') {
      const exists = this.vehicleOptions.some(o => o.value === optionObj.value);
      if (!exists) {
        this.vehicleOptions = [optionObj, ...this.vehicleOptions];
      }
    }

    const sheet = typeof val === 'string'
      ? this.vehicleOptions.find(opt => opt.value === val)
      : val;

    if (!sheet) return;

    const newVehicleId = sheet.value || sheet.id || sheet.vehicle?.id || sheet.vehicleId || val;
    const newVehicleNumber = sheet.vehicle?.vehicleNumber || sheet.vehicleNumber || sheet.label || '';

    const prevVehicleId = this._prevVehicleId || this.selectedVehicleOption?.value || this.selectedVehicleOption?.id;
    const prevVehicleNumber = this.store.vehicleNumber || this.selectedVehicleOption?.vehicle?.vehicleNumber || this.selectedVehicleOption?.label || '';
    const prevVehicleOption = this.selectedVehicleOption;

    if (!isProgrammatic && (
      (this.store.vehicleNumber && this.store.vehicleNumber === newVehicleNumber && this.store.vehicleInfo) ||
      (this._prevVehicleId && this._prevVehicleId === newVehicleId && this.store.vehicleInfo)
    )) {
      return; // Prevent duplicate API calls if the same vehicle is selected again
    }

    // ── Check if this is a change from an existing vehicle ──
    const hasPreviousVehicle = Boolean(
      prevVehicleId ||
      prevVehicleNumber ||
      prevVehicleOption ||
      this.store.jobSheetId()
    );

    const isVehicleChanged = hasPreviousVehicle && (
      (newVehicleId && prevVehicleId && newVehicleId !== prevVehicleId) ||
      (newVehicleNumber && prevVehicleNumber && newVehicleNumber !== prevVehicleNumber) ||
      (this.store.jobSheetId() && (!prevVehicleId || newVehicleId !== prevVehicleId)) ||
      (!prevVehicleId && Boolean(prevVehicleNumber))
    );

    if (!isProgrammatic && !this._suppressFieldChangeConfirm && isVehicleChanged) {
      this.confirmationService.confirm({
        key: 'jobSheetFieldChangeConfirm',
        header: this.t('dialogs.confirmFieldChange', 'Confirm Change'),
        message: this.t(
          'dialogs.vehicleChangeWarning',
          'Changing the Vehicle will reset: Driver Details, KM Reading, Trip Sheet, Driver Complaints, Work List, Mechanics, and ORM data. This cannot be undone. Continue?'
        ),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.t('buttons.yes', 'Yes, Continue'),
        rejectLabel: this.t('buttons.cancel', 'Cancel'),
        acceptButtonStyleClass: 'p-button-danger',
        accept: () => {
          this._applyVehicleSelect(sheet, event, isProgrammatic);
        },
        reject: () => {
          // Revert vehicle dropdown form control and visual selection
          this.jobSheetForm.get('basic_info.vehicleId')
            ?.setValue(prevVehicleId ?? null, { emitEvent: false });
          this.selectedVehicleOption = prevVehicleOption ? { ...prevVehicleOption } : null;
          this.cdr.markForCheck();
        }
      });
      return;
    }

    this._applyVehicleSelect(sheet, event, isProgrammatic);
  }

  private _clearVehicleData(isProgrammatic: boolean): void {
    this._prevVehicleId = null;
    this.selectedVehicleOption = null;
    this.store.vehicleNumber = '';
    this.store.vehicleInfo = null;
    this.store.driverInfo = null;
    this.store.tripSheetNumber = '';
    this.store.tripSheetStatus = '';
    this.store.lastKm = 0;
    this.store.vehicleTypeName = '';
    this.store.modelId = null;
    this.store.pmScheduleLoaded = false;
    this.store.updateCurrentKmValidators();
    this.jobSheetForm.patchValue({
      basic_info: { driverId: null, driverCode: null, driverName: null, licenseNumber: null }
    }, { emitEvent: false });
    if (!isProgrammatic) {
      this.resetDownstreamData();
    }
    this.cdr.markForCheck();
  }

  /** Internal: performs the actual vehicle select logic after any required confirmation. */
  private _applyVehicleSelect(sheet: any, _event: any, isProgrammatic: boolean): void {
    const vehicleId = sheet.value || sheet.id || sheet.vehicle?.id || sheet.vehicleId;
    this._prevVehicleId = vehicleId;
    this.selectedVehicleOption = sheet;
    this.store.vehicleNumber = sheet.vehicle?.vehicleNumber || sheet.vehicleNumber || '';
    this.store.vehicleInfoFetched = false; // reset so fetch fires once for the new vehicle
    this.store.vehicleTypeName = sheet.vehicle?.vehicleType?.vehicleType || sheet.vehicleType?.vehicleType || sheet.vehicleType || '';
    this.store.modelId = sheet.vehicle?.modelId || sheet.vehicle?.model?.id || sheet.modelId || null;

    if (!isProgrammatic) {
      this.resetDownstreamData();
    }

    if (isProgrammatic) {
      const vehicle = sheet.vehicle || {};
      this.store.vehicleInfo = {
        totalTyres: vehicle.totalTyres ?? vehicle.noOfTyres ?? vehicle.numberOfTyres ?? null,
        model: vehicle.model?.modelName || vehicle.modelNumber || (typeof vehicle.model === 'string' ? vehicle.model : '') || vehicle.vehicleModel || '',
        registrationDate: vehicle.registrationDate || null,
        initialKm: (vehicle.initialKm !== undefined && vehicle.initialKm !== null) ? Number(vehicle.initialKm) : (vehicle.initialKilometer ?? null),
        purchaseDate: vehicle.purchaseDate || null
      };


      const driver = sheet.driver || {};
      this.store.driverInfo = {
        driverCode: driver.nameCode || driver.driverCode || driver.code || driver.employeeCode || '',
        driverName: driver.name || driver.driverName || driver.employeeName || driver.nameCode || '',
        licenseNumber: driver.licenseNumber || driver.licenceNumber || '',
        licenseValidTill: driver.licenseValidTill || driver.licenceValidTill || ''
      };

      if (!this.store.lastKm) {
        this.store.lastKm = sheet.lastKm ?? sheet.currentKm ?? this.store.vehicleInfo?.initialKm ?? 0;
      }
      this.store.updateCurrentKmValidators();
      const vehicleId = vehicle.id || sheet.vehicleId || sheet.id || sheet.value;
      this.fetchLastKmFromPreviousClosedJobSheet(vehicleId, 0, true);
      this.cdr.markForCheck();
    } else {
      this.facade.getLastTripSheetForVehicle(this.store.vehicleNumber).subscribe({
        next: (tripSheet) => {
          if (tripSheet) {
            const vehicle = sheet.vehicle || sheet || {};
            this.store.vehicleInfo = {
              totalTyres: vehicle.totalTyres ?? vehicle.noOfTyres ?? vehicle.numberOfTyres ?? null,
              model: vehicle.model?.modelName || vehicle.modelNumber || (typeof vehicle.model === 'string' ? vehicle.model : '') || vehicle.vehicleModel || '',
              registrationDate: vehicle.registrationDate || null,
              initialKm: (vehicle.initialKm !== undefined && vehicle.initialKm !== null) ? Number(vehicle.initialKm) : (vehicle.initialKilometer ?? null),
              purchaseDate: vehicle.purchaseDate || null
            };


            const driver = tripSheet.driver || {};
            this.store.driverInfo = {
              driverCode: driver.nameCode || driver.driverCode || driver.code || driver.employeeCode || '',
              driverName: driver.name || driver.driverName || driver.employeeName || driver.nameCode || '',
              licenseNumber: driver.licenseNumber || driver.licenceNumber || '',
              licenseValidTill: driver.licenseValidTill || driver.licenceValidTill || ''
            };

            this.store.tripSheetNumber = tripSheet.tripSheetNumber || '';
            this.store.tripSheetStatus = tripSheet.status?.codeValue || '';

            const vehicleId = vehicle.id || sheet.vehicle?.id || sheet.vehicleId || sheet.id || sheet.value;
            this.fetchLastKmFromPreviousClosedJobSheet(vehicleId, 0);

            this.jobSheetForm.patchValue({
              basic_info: {
                driverId: driver.id ?? null,
                driverCode: this.store.driverInfo.driverCode,
                driverName: this.store.driverInfo.driverName,
                licenseNumber: this.store.driverInfo.licenseNumber,
                licenseValidTill: this.store.driverInfo.licenseValidTill || null,
                totalTyres: this.store.vehicleInfo?.totalTyres ?? null,
                modelName: this.store.vehicleInfo?.model || null,
                tripSheetNumber: this.store.tripSheetNumber,
                tripSheetStatus: this.store.tripSheetStatus
              }
            }, { emitEvent: false });
          } else {
            const vehicle = sheet.vehicle || sheet || {};
            this.store.vehicleInfo = {
              totalTyres: vehicle.totalTyres ?? vehicle.noOfTyres ?? vehicle.numberOfTyres ?? null,
              model: vehicle.model?.modelName || vehicle.modelNumber || (typeof vehicle.model === 'string' ? vehicle.model : '') || vehicle.vehicleModel || '',
              registrationDate: vehicle.registrationDate || null,
              initialKm: (vehicle.initialKm !== undefined && vehicle.initialKm !== null) ? Number(vehicle.initialKm) : (vehicle.initialKilometer ?? null),
              purchaseDate: vehicle.purchaseDate || null
            };


            this.store.driverInfo = {
              driverCode: '',
              driverName: '',
              licenseNumber: '',
              licenseValidTill: ''
            };

            this.store.tripSheetNumber = '';
            this.store.tripSheetStatus = '';

            const vehicleId = vehicle.id || sheet.vehicleId || sheet.id || sheet.value;
            this.fetchLastKmFromPreviousClosedJobSheet(vehicleId, 0);

            this.jobSheetForm.patchValue({
              basic_info: {
                driverId: null,
                driverCode: null,
                driverName: null,
                licenseNumber: null,
                licenseValidTill: null,
                totalTyres: this.store.vehicleInfo?.totalTyres ?? null,
                modelName: this.store.vehicleInfo?.model || null,
                tripSheetNumber: null,
                tripSheetStatus: null
              }
            }, { emitEvent: false });
          }
          this.fetchVehicleDailyKilometer();
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Error fetching last trip sheet:', err);
          const vehicle = sheet.vehicle || sheet || {};
          this.store.vehicleInfo = {
            totalTyres: vehicle.totalTyres ?? vehicle.noOfTyres ?? vehicle.numberOfTyres ?? null,
            model: vehicle.model?.modelName || vehicle.modelNumber || (typeof vehicle.model === 'string' ? vehicle.model : '') || vehicle.vehicleModel || '',
            registrationDate: vehicle.registrationDate || null,
            initialKm: (vehicle.initialKm !== undefined && vehicle.initialKm !== null) ? Number(vehicle.initialKm) : (vehicle.initialKilometer ?? null),
            purchaseDate: vehicle.purchaseDate || null
          };


          this.store.driverInfo = {
            driverCode: '',
            driverName: '',
            licenseNumber: '',
            licenseValidTill: ''
          };

          this.store.tripSheetNumber = '';
          this.store.tripSheetStatus = '';

          const vehicleId = vehicle.id || sheet.vehicleId || sheet.id || sheet.value;
          this.fetchLastKmFromPreviousClosedJobSheet(vehicleId, 0);

          this.jobSheetForm.patchValue({
            basic_info: {
              driverId: null,
              driverCode: null,
              driverName: null,
              licenseNumber: null,
              licenseValidTill: null,
              totalTyres: this.store.vehicleInfo?.totalTyres ?? null,
              modelName: this.store.vehicleInfo?.model || null,
              tripSheetNumber: null,
              tripSheetStatus: null
            }
          }, { emitEvent: false });
          this.fetchVehicleDailyKilometer();
          this.cdr.markForCheck();
        }
      });
    }
  }

  onWorkshopFilter(e: any): void {
    const query = e.filter !== undefined ? e.filter : e.query;
    this.facade.getWorkWorkShop(query).subscribe({
      next: (options) => {
        this.workshopOptions = options;
        const currentVal = this.jobSheetForm.get('basic_info.workshopVendorId')?.value;
        if (currentVal) {
          const exists = this.workshopOptions.some(opt => opt.value === currentVal);
          if (!exists) {
            const matchedOpt = this.store.initialValue()?.workshopVendor || this.store.initialValue()?.workshop;
            this.workshopOptions = [
              { label: matchedOpt?.nameCode || matchedOpt?.vendorName || 'Selected Workshop', value: currentVal },
              ...this.workshopOptions
            ];
          }
        }
        this.cdr.markForCheck();
      }
    });
  }

  formatDateForDailyKilometer(dateInput: any): string | null {
    if (!dateInput) return null;
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) {
      const str = String(dateInput);
      return str.includes(' ') ? str.split(' ')[0] : str.split('T')[0];
    }
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  fetchVehicleDailyKilometer(): void {
    const vehicleInDate = this.jobSheetForm.get('basic_info.vehicleInDate')?.value;
    if (vehicleInDate) {
      this.fetchVehicleDailyKilometerWithDate(vehicleInDate);
    }
  }


  fetchVehicleDailyKilometerWithDate(dateVal?: Date | string | null): void {
    if (this.isReadOnly) return;
    const vehicleNumber = this.store.vehicleNumber;
    if (!vehicleNumber || !dateVal) return;

    let formattedDate: string | null = null;
    if (dateVal) {
      formattedDate = this.formatDateForDailyKilometer(dateVal);
    }

    this.facade.getVehicleDailyKilometer(vehicleNumber, formattedDate).subscribe({
      next: (res) => {
        const list = res?.data?.data || [];
        if (list.length > 0) {
          const cbKilometer = list[0].cbKilometer;
          if (cbKilometer !== undefined && cbKilometer !== null) {
            this.jobSheetForm.get('basic_info.kmReading')?.setValue(cbKilometer);
          } else {
            this.jobSheetForm.get('basic_info.kmReading')?.setValue(null);
          }
        } else {
          this.jobSheetForm.get('basic_info.kmReading')?.setValue(null);
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error fetching vehicle daily kilometer:', err);
        this.jobSheetForm.get('basic_info.kmReading')?.setValue(null);
        this.cdr.markForCheck();
      }
    });
  }

  onVehicleInDateSelect(date: Date): void {
    // Always snapshot the CURRENT (old) vehicleInDate before applying the new one
    this._prevVehicleInDate = this.jobSheetForm.get('basic_info.vehicleInDate')?.value ?? null;

    // ── Scenario 2: saved job sheet → show confirmation before applying ──
    if (this.store.jobSheetId() && !this._suppressFieldChangeConfirm) {
      const prevDate = this._prevVehicleInDate;

      this.confirmationService.confirm({
        key: 'jobSheetFieldChangeConfirm',
        header: this.t('dialogs.confirmFieldChange', 'Confirm Change'),
        message: this.t(
          'dialogs.vehicleInDateChangeWarning',
          'Changing the Vehicle-In Date will recalculate Preventive Maintenance due statuses (date-based overdue). Continue?'
        ),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.t('buttons.yes', 'Yes, Continue'),
        rejectLabel: this.t('buttons.cancel', 'Cancel'),
        acceptButtonStyleClass: 'p-button-warning',
        accept: () => {
          this._applyVehicleInDateChange(date);
        },
        reject: () => {
          // Revert to previous date
          const ctrl = this.jobSheetForm.get('basic_info.vehicleInDate');
          ctrl?.setValue(prevDate ?? null, { emitEvent: false });
          this.cdr.markForCheck();
        }
      });
      return;
    }

    // ── Scenario 1: unsaved job sheet — apply silently ──
    this._applyVehicleInDateChange(date);
  }

  /** Internal: applies vehicleInDate change after any required confirmation */
  private _applyVehicleInDateChange(date: Date): void {
    this.store.minExpectedCompletionDate = date;
    const expectedCtrl = this.jobSheetForm.get('basic_info.expectedCompletionDate');
    if (expectedCtrl && expectedCtrl.value && new Date(expectedCtrl.value) < date) {
      expectedCtrl.setValue(null);
    }
    this.cdr.markForCheck();
    this.fetchVehicleDailyKilometerWithDate(date);
    // Recalculate PM due statuses when date changes
    this.recalculateAllPmDueStatuses();
  }

  onStoreFilter(e: any): void {
    const query = e.filter !== undefined ? e.filter : e.query;
    const locationId = this.jobSheetForm.get('basic_info.locationId')?.value;
    if (locationId) this.loadStores(locationId, query);
  }

  onStoreChange(_event: any): void {
    this.materials.clear();
    this.cdr.markForCheck();
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private fetchLastKmFromPreviousClosedJobSheet(vehicleId: string, fallbackKm: number = 0, isProgrammatic: boolean = false): void {
    if (this.isReadOnly) return;
    if (isProgrammatic && this.lastJobSheetNoFetched) {
      return;
    }
    if (isProgrammatic && this.isEditMode) {
      return;
    }
    this.lastJobSheetNoFetched = true;
    if (!vehicleId) {
      this.store.lastKm = this.store.vehicleInfo?.initialKm ?? 0;
      this.store.prevJobSheetCompletionDate = null;
      this.store.updateCurrentKmValidators();
      this.cdr.markForCheck();
      return;
    }

    this.facade.getPreviousClosedJobSheet(vehicleId).subscribe({
      next: (data) => {
        if (data && data.length > 0) {
          const prevJobSheet = data[0];
          if ((!this.isEditMode && !this.viewOnly) || !isProgrammatic || !this.store.lastKm) {
            this.store.lastKm = prevJobSheet.kmReading ?? this.store.vehicleInfo?.initialKm ?? 0;
          }
          this.store.prevJobSheetCompletionDate = prevJobSheet.currentDate || prevJobSheet.actualCompletionDate || null;
          const lastJobSheetNoVal = prevJobSheet.jobSheet?.jobSheetNumber || null;
          this.jobSheetForm.patchValue({
            basic_info: {
              lastJobSheetNo: lastJobSheetNoVal
            }
          });
        } else {
          if ((!this.isEditMode && !this.viewOnly) || !isProgrammatic || !this.store.lastKm) {
            this.store.lastKm = this.store.vehicleInfo?.initialKm ?? 0;
          }
          this.store.prevJobSheetCompletionDate = null;
          this.jobSheetForm.patchValue({
            basic_info: {
              lastJobSheetNo: null
            }
          });
        }
        this.store.updateCurrentKmValidators();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error fetching previous closed job sheet:', err);
        if (!this.isEditMode && !this.viewOnly || !this.store.lastKm) {
          this.store.lastKm = this.store.vehicleInfo?.initialKm ?? 0;
        }
        this.store.prevJobSheetCompletionDate = null;
        this.jobSheetForm.patchValue({
          basic_info: {
            lastJobSheetNo: null
          }
        });
        this.store.updateCurrentKmValidators();
        this.cdr.markForCheck();
      }
    });
  }

  private patchJobSheetForm(detail: any): void {
    if (!detail) return;

    // Suppress all field-change confirmation dialogs while we programmatically
    // pre-fill the form from the API response. Clear the flag after the
    // debounce period (400 ms) + a safety margin so no spurious popups appear.
    this._suppressFieldChangeConfirm = true;
    setTimeout(() => { this._suppressFieldChangeConfirm = false; }, 600);

    detail.vehicle = detail.vehicle || {};
    detail.driver = detail.driver || {};

    if (detail.totalTyres) detail.vehicle.totalTyres = detail.vehicle.totalTyres ?? detail.totalTyres;
    if (detail.modelName) detail.vehicle.model = detail.vehicle.model || { modelName: detail.modelName };
    if (detail.vehicleNumber) detail.vehicle.vehicleNumber = detail.vehicle.vehicleNumber ?? detail.vehicleNumber;
    if (detail.licenseNumber) detail.driver.licenseNumber = detail.driver.licenseNumber ?? detail.licenseNumber;
    if (detail.licenseValidTill) detail.driver.licenseValidTill = detail.driver.licenseValidTill ?? detail.licenseValidTill;
    if (detail.driverName) detail.driver.name = detail.driver.name ?? detail.driverName;
    if (detail.driverCode) detail.driver.driverCode = detail.driver.driverCode ?? detail.driverCode;
    if (detail.driverCode || detail.driverName) detail.driver.nameCode = detail.driver.nameCode ?? (detail.driverCode || detail.driverName);

    const resolvedLocationId = detail.locationId && typeof detail.locationId === 'object' ? (detail.locationId.id || detail.locationId.value) : detail.locationId;

    // Populate selected option data for lazy dropdowns
    if (detail.location) {
      this.selectedLocationOption = {
        label: detail.location.nameCode || detail.location.name || detail.locationName || 'Selected Location',
        value: resolvedLocationId,
        companyId: detail.location.companyId || detail.companyId || null
      };
    } else if (detail.locationName) {
      this.selectedLocationOption = {
        label: detail.locationName,
        value: resolvedLocationId,
        companyId: detail.companyId || null
      };
    } else if (resolvedLocationId) {
      this.selectedLocationOption = {
        label: 'Selected Location',
        value: resolvedLocationId,
        companyId: detail.companyId || null
      };
    }
    if (this.selectedLocationOption) {
      this.selectedLocationCompanyId = this.selectedLocationOption.companyId;
      this.locationOptions = [this.selectedLocationOption];
    }

    if (detail.type) {
      this.selectedTypeOption = {
        label: detail?.type?.codeValue || 'Selected Type',
        value: detail.typeId
      };
      
      this.jobSheetTypeOptions = [this.selectedTypeOption];
    } else if (detail.typeId) {
      this.selectedTypeOption = {
        label: detail?.type?.codeValue || 'Selected Type',
        value: detail.typeId
      };
      
      this.jobSheetTypeOptions = [this.selectedTypeOption];
    }

    if (detail.vehicleId) {
      this._prevVehicleId = detail.vehicleId;
      const vehicle = detail.vehicle || {};
      this.selectedVehicleOption = {
        label: vehicle.vehicleNumber || detail.vehicleNumber || 'Selected Vehicle',
        value: detail.vehicleId,
        vehicle: vehicle,
        driver: detail.driver
      };
      this.vehicleOptions = [this.selectedVehicleOption];
    }

    if (detail.supervisor) {
      this.selectedSupervisorOption = {
        label: detail.supervisor.name || detail.supervisorName || detail.supervisor.nameCode || 'Selected Supervisor',
        value: detail.supervisorId,
        name: detail.supervisor.name || detail.supervisorName || detail.supervisor.nameCode || ''
      };
      this.supervisorOptions = [this.selectedSupervisorOption];
    } else if (detail.supervisorName) {
      this.selectedSupervisorOption = {
        label: detail.supervisorName,
        value: detail.supervisorId,
        name: detail.supervisorName
      };
      this.supervisorOptions = [this.selectedSupervisorOption];
    } else if (detail.supervisorId) {
      this.selectedSupervisorOption = {
        label: 'Selected Supervisor',
        value: detail.supervisorId,
        name: ''
      };
      this.supervisorOptions = [this.selectedSupervisorOption];
    }

    if (detail.tyreSupervisor) {
      this.selectedTyreSupervisorOption = {
        label: detail.tyreSupervisor.name || detail.tyreSupervisor.nameCode || 'Selected Tyre Supervisor',
        value: detail.tyreSupervisorId
      };
      this.tyreSupervisorOptions = [this.selectedTyreSupervisorOption];
    }

    if (detail.workshopVendor || detail.workshop) {
      const ws = detail.workshopVendor || detail.workshop;
      this.selectedWorkshopOption = {
        label: ws.nameCode || ws.vendorName || 'Selected Workshop',
        value: detail.workshopVendorId
      };
      this.workshopOptions = [this.selectedWorkshopOption];
    } else if (detail.workshopVendorId) {
      this.selectedWorkshopOption = {
        label: 'Selected Workshop',
        value: detail.workshopVendorId
      };
      this.workshopOptions = [this.selectedWorkshopOption];
    }

    const detailMaterialsVal = detail.materialRequirements || detail.materials;
    const resolvedStoreIdVal1 = detail.storeId || (detailMaterialsVal && Array.isArray(detailMaterialsVal) && detailMaterialsVal.length > 0 ? (detailMaterialsVal[0]?.storeId || detailMaterialsVal[0]?.store?.id || null) : null);
    if (resolvedStoreIdVal1) {
      const materialsList = detailMaterialsVal || [];
      const firstMatStore = (materialsList && materialsList.length > 0) ? (materialsList[0]?.store || null) : null;
      const initialStore = detail.store || firstMatStore || null;
      this.selectedStoreOption = {
        label: initialStore?.storeName || 'Selected Store',
        value: resolvedStoreIdVal1
      };
      this.storeOptions = [this.selectedStoreOption];
    }

    if (this.isReadOnly) {
      if (detail.driverComplaints && Array.isArray(detail.driverComplaints)) {
        const uniqueWorkGroups = new Map<string, string>();
        detail.driverComplaints.forEach((c: any) => {
          if (c.workGroupId) {
            const name = c.workGroup?.itemWorkSubGroup?.codeValue || c.workGroup?.description || c.workGroupName || 'Selected Group';
            uniqueWorkGroups.set(String(c.workGroupId), name);
          }
        });
        this.workGroupOptions = Array.from(uniqueWorkGroups.entries()).map(([value, label]) => ({ label, value }));
      }
    }

    this.jobSheetForm.patchValue({
      basic_info: {
        locationId: detail.locationId && typeof detail.locationId === 'object' ? (detail.locationId.id || detail.locationId.value) : detail.locationId,
        jobSheetNumber: detail.jobSheetNumber,
        typeId: detail.typeId,
        vehicleId: detail.vehicleId,
        workshopType: detail.workshopType,
        workshopVendorId: detail.workshopVendorId,
        vehicleInDate: detail.vehicleInDate ? new Date(detail.vehicleInDate) : null,
        kmReading: Number(detail.kmReading || 0) - Number(detail.addKmRun || 0),
        addKmRun: detail.addKmRun,
        expectedCompletionDate: detail.expectedCompletionDate ? new Date(detail.expectedCompletionDate) : null,
        supervisorId: detail.supervisorId,
        tyreSupervisorId: detail.tyreSupervisorId,
        driverId: detail.driverId,
        remarks: detail.remarks,
        tripSheetNumber: detail.tripSheetNumber || null,
        tripSheetStatus: detail.tripSheetStatus || null,
        lastJobSheetNo: detail.lastJobSheetNo || null
      }
    });

    if (detail.driverComplaints && Array.isArray(detail.driverComplaints)) {
      this.driverComplaints.clear();
      detail.driverComplaints.forEach((c: any) => this.addComplaint(c));
    }

    if (detail.vehicleId) {
      this._prevVehicleId = detail.vehicleId;
      const vehicle = detail.vehicle || {};
      const driver = detail.driver || {};
      this.store.vehicleInfo = {
        totalTyres: vehicle.totalTyres ?? vehicle.noOfTyres ?? vehicle.numberOfTyres ?? detail.totalTyres ?? null,
        model: vehicle.model?.modelName || vehicle.modelNumber || (typeof vehicle.model === 'string' ? vehicle.model : '') || vehicle.vehicleModel || detail.modelName || detail.vehicleModel || '',
        registrationDate: vehicle.registrationDate || null,
        initialKm: (vehicle.initialKm !== undefined && vehicle.initialKm !== null) ? Number(vehicle.initialKm) : (vehicle.initialKilometer ?? null),
        purchaseDate: vehicle.purchaseDate || null
      };
      this.store.vehicleNumber = vehicle.vehicleNumber || detail.vehicleNumber || '';
      this.store.vehicleInfoFetched = false; // reset so step4 fetches initialKm/purchaseDate once
      this.store.vehicleTypeName = vehicle.vehicleType?.vehicleType || detail.vehicleType?.vehicleType || '';
      this.store.modelId = vehicle.modelId || vehicle.model?.id || detail.modelId || null;
      this.store.driverInfo = {
        driverCode: driver.nameCode || driver.driverCode || driver.code || detail.driverCode || '',
        driverName: driver.name || driver.driverName || driver.employeeName || driver.nameCode || detail.driverName || '',
        licenseNumber: driver.licenseNumber || driver.licenceNumber || detail.licenseNumber || '',
        licenseValidTill: driver.licenseValidTill || driver.licenceValidTill || detail.licenseValidTill || ''
      };
      this.store.tripSheetNumber = detail.tripSheetNumber || '';
      this.store.tripSheetStatus = detail.tripSheetStatus || '';
      this.store.lastKm = detail.prevKmReading ?? detail.lastKm ?? this.store.vehicleInfo?.initialKm ?? 0;
      this.store.updateCurrentKmValidators();
      this.jobSheetForm.patchValue({
        basic_info: {
          driverId: driver.id ?? detail.driverId ?? null,
          driverCode: this.store.driverInfo.driverCode,
          driverName: this.store.driverInfo.driverName,
          licenseNumber: this.store.driverInfo.licenseNumber,
          licenseValidTill: this.store.driverInfo.licenseValidTill || null,
          totalTyres: this.store.vehicleInfo?.totalTyres ?? null,
          modelName: this.store.vehicleInfo?.model || null,
          tripSheetNumber: detail.tripSheetNumber || null,
          tripSheetStatus: detail.tripSheetStatus || null
        }
      }, { emitEvent: false });

      const exists = this.vehicleOptions.some(opt => opt.value === detail.vehicleId);
      if (!exists && !this.isReadOnly) {
        const opt: VehicleDropdowType = {
          label: vehicle.vehicleNumber || detail.vehicleNumber || 'Selected Vehicle',
          value: detail.vehicleId,
          vehicle: vehicle,
          driver: driver
        };
        this.vehicleOptions = [opt, ...this.vehicleOptions];
        this.selectedVehicleOption = opt;
      }

      const matchedSheet = this.vehicleOptions.find(opt => opt.value === detail.vehicleId);
      if (matchedSheet) {
        this.onVehicleSelect({ value: matchedSheet }, true);
      }
    }

    if (detail.preventiveMaintenances && Array.isArray(detail.preventiveMaintenances) && detail.preventiveMaintenances.length > 0) {
      this.preventiveMaintenances.clear();
      detail.preventiveMaintenances.forEach((pm: any) => this.addPmItem(pm));
      this.store.pmScheduleLoaded = true;
    } else {
      this.preventiveMaintenances.clear();
      this.store.pmScheduleLoaded = false;
    }

    this.cdr.markForCheck();
    this.checkMissingSkillGroups();

    // Store load is now handled by app-lazy-dropdown automatically based on locationId
    const detailMaterialsSrc = detail.materialRequirements || detail.materials;
    const resolvedStoreIdVal = detail.storeId || (detailMaterialsSrc && Array.isArray(detailMaterialsSrc) && detailMaterialsSrc.length > 0 ? (detailMaterialsSrc[0]?.storeId || detailMaterialsSrc[0]?.store?.id || null) : null);
    if (resolvedStoreIdVal) {
      this.jobSheetForm.get('basic_info.storeId')?.setValue(resolvedStoreIdVal);
    }
    if (detailMaterialsSrc && Array.isArray(detailMaterialsSrc) && detailMaterialsSrc.length > 0) {
      this.materials.clear();
      detailMaterialsSrc.forEach((mat: any) => this.addMaterialItem(mat));
    } else {
      this.materials.clear();
    }

    const ormSource = detail.ormHistory || detail.ormDetails;
    if (ormSource && Array.isArray(ormSource)) {
      this.ormList = this.normalizeOrmList(ormSource);
      this.store.ormLoadedFromDetail = true;
    } else {
      this.store.ormLoadedFromDetail = !!this.isEditMode;
    }

    if (detail.toolVerificationHistories && Array.isArray(detail.toolVerificationHistories)) {
      this.toolVerificationHistories = detail.toolVerificationHistories;
    }

    const toolsSource = detail.tools;
    if (toolsSource && Array.isArray(toolsSource) && toolsSource.length > 0) {
      this.toolsList = this.normalizeToolsList(toolsSource, this.toolVerificationHistories);
      this.toolsLoaded = true;
    }

    this.store.locationName = detail.locationName || '';
    if (detail.vehicleInDate) {
      this.store.minExpectedCompletionDate = new Date(detail.vehicleInDate);
    }

    const filteredAttachments = (detail.attachments || []).filter(
      (file: any) => file.documentType !== 'DriverComplaint' && file.documentType !== 'Preventive'
    );
    this.existingFiles = filteredAttachments;
    this.jobSheetForm.patchValue({
      step_document: {
        attachments: filteredAttachments
      }
    }, { emitEvent: false });

    if (this.isReadOnly) {
      this.jobSheetForm.disable();
    }

    // ── Step 1 lock: compute from raw detail data (mechanics assigned OR material issued) ──
    const rawMaterials: any[] = detail.materialRequirements || detail.materials || [];
    const hasIssuedMaterial = rawMaterials.some(
      (m: any) => Number(m.issuedQty ?? 0) > 0
    );
    this.isStep1Locked = hasIssuedMaterial;

    // Disable the basic_info FormGroup at the reactive-form level when step 1 is
    // locked. This ensures the disabled state persists across *ngIf destroy/recreate
    // cycles (the FormGroup itself is never destroyed). All save paths use
    // getRawValue() so disabled controls are still included in submission payloads.
    if (this.isStep1Locked && !this.isReadOnly) {
      this.jobSheetForm.get('basic_info')?.disable({ emitEvent: false });
    }

    this.cdr.markForCheck();
  }

  private getStatusString(source: any): string {
    if (!source) return '';
    const statusObj = source.status;
    let str = '';
    if (typeof statusObj === 'string') str = statusObj;
    else if (statusObj?.codeValue) str = statusObj.codeValue;
    else if (statusObj?.nameCode) str = statusObj.nameCode;
    else if (statusObj?.name) str = statusObj.name;
    else if (source.statusName) str = source.statusName;
    else if (source.approvalStatus) str = source.approvalStatus;
    return str.toString().trim();
  }

  private readonly SESSION_KEY = 'job_sheet_form_session';

  private isEditableJobSheetStatus(_statusStr: string): boolean {
    return true;
  }

  private saveSessionData(data: Partial<{
    jobSheetId: string | null;
    initialValue: any;
    returnUrl: string;
    viewOnly: boolean;
    isEditMode: boolean;
    currentStep: number;
  }>): void {
    try {
      const existing = this.getSessionData() || {
        jobSheetId: this.store.jobSheetId(),
        initialValue: this.store.initialValue() || {},
        returnUrl: this.returnUrl || '/fleet-maintenance/job-sheet',
        viewOnly: this.viewOnly,
        isEditMode: this.store.isEditMode(),
        currentStep: this.store.currentStep()
      };
      const merged = {
        ...existing,
        ...data,
        initialValue: data.initialValue !== undefined ? data.initialValue : existing.initialValue
      };
      sessionStorage.setItem(this.SESSION_KEY, JSON.stringify(merged));
    } catch (e) {
      console.error('Failed to save job sheet session data', e);
    }
  }

  private getSessionData(): {
    jobSheetId: string | null;
    initialValue: any;
    returnUrl: string;
    viewOnly: boolean;
    isEditMode: boolean;
    currentStep: number;
  } | null {
    try {
      const raw = sessionStorage.getItem(this.SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('Failed to parse job sheet session data', e);
      return null;
    }
  }

  private clearSessionData(): void {
    try {
      sessionStorage.removeItem(this.SESSION_KEY);
    } catch (e) {
      console.error('Failed to clear job sheet session data', e);
    }
  }

  private resolveNavigationState(): void {
    if (this.jobSheetId) {
      this.store.isReadOnly.set(this.viewOnly);
      this.loadDetail(this.jobSheetId);
      this.saveSessionData({
        jobSheetId: this.jobSheetId,
        viewOnly: this.viewOnly,
        returnUrl: this.returnUrl,
        isEditMode: true
      });
      return;
    }

    const routeId = this.route.snapshot.paramMap.get('id');
    const queryId = this.route.snapshot.queryParams['id'];
    const historyInfo = (window?.history?.state?.info) || (window?.history?.state);
    const navInfo = this.navInfo || (historyInfo?.initialValue ? historyInfo : null);

    if (navInfo && (navInfo.initialValue || navInfo.id)) {
      const initialVal = navInfo.initialValue || navInfo;
      this.store.initialValue.set(initialVal || {});
      this.returnUrl = navInfo.returnUrl || this.route.snapshot.queryParams['returnUrl'] || '/fleet-maintenance/job-sheet';
      const initialStatusStr = this.getStatusString(initialVal);
      const isEditableInitial = this.isEditableJobSheetStatus(initialStatusStr);
      this.viewOnly = !!navInfo.viewOnly || !isEditableInitial;
      this.store.isReadOnly.set(this.viewOnly);

      const hasInitialData = initialVal && Object.keys(initialVal).length > 0;
      const id = initialVal?.id || routeId || queryId;
      const isEditMode = !!(hasInitialData && id);
      this.store.isEditMode.set(isEditMode);

      if (id) {
        this.saveSessionData({
          jobSheetId: id,
          initialValue: initialVal,
          returnUrl: this.returnUrl,
          viewOnly: this.viewOnly,
          isEditMode: true,
          currentStep: 1
        });
        this.loadDetail(id);
      } else if (hasInitialData) {
        this.saveSessionData({
          jobSheetId: null,
          initialValue: initialVal,
          returnUrl: this.returnUrl,
          viewOnly: this.viewOnly,
          isEditMode: true,
          currentStep: 1
        });
        this.patchJobSheetForm(initialVal);
      } else {
        this.clearSessionData();
      }
    } else {
      // ── Handle Browser Reload / Direct Navigation with Session Persistence ──
      const sessionData = this.getSessionData();
      const id = routeId || queryId || sessionData?.jobSheetId || sessionData?.initialValue?.id;

      if (sessionData && (sessionData.jobSheetId || sessionData.initialValue?.id || sessionData.isEditMode)) {
        this.returnUrl = sessionData.returnUrl || this.route.snapshot.queryParams['returnUrl'] || '/fleet-maintenance/job-sheet';
        this.viewOnly = sessionData.viewOnly ?? (this.route.snapshot.queryParams['viewOnly'] === 'true');
        this.store.isReadOnly.set(this.viewOnly);
        this.store.isEditMode.set(sessionData.isEditMode ?? true);
        this.store.initialValue.set(sessionData.initialValue || {});

        if (sessionData.currentStep && sessionData.currentStep >= 1 && sessionData.currentStep <= this.totalSteps) {
          this.store.currentStep.set(sessionData.currentStep);
        }

        if (id) {
          this.loadDetail(id);
        } else if (sessionData.initialValue && Object.keys(sessionData.initialValue).length > 0) {
          this.patchJobSheetForm(sessionData.initialValue);
        }
      } else {
        this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/fleet-maintenance/job-sheet';
        const urlSegments = this.router.url.split('/');
        const queryMode = this.route.snapshot.queryParams['mode'];
        this.viewOnly = urlSegments.includes('view') || queryMode === 'view' || this.route.snapshot.queryParams['viewOnly'] === 'true';
        this.store.isReadOnly.set(this.viewOnly);

        if (id) {
          this.loadDetail(id);
        }
      }
    }
  }

  loadDetail(id: string): void {
    this.store.jobSheetId.set(id);
    this.facade.getJobSheetDetail(id).subscribe({
      next: (detail) => {
        if (detail?.toolVerificationHistories && Array.isArray(detail.toolVerificationHistories)) {
          this.toolVerificationHistories = detail.toolVerificationHistories;
        }
        const normalizedDetail = { ...detail };
        if (normalizedDetail.ormHistory && !normalizedDetail.ormDetails) {
          normalizedDetail.ormDetails = normalizedDetail.ormHistory;
        }
        const statusStr = this.getStatusString(normalizedDetail);
        const isEditable = this.isEditableJobSheetStatus(statusStr);
        if (!isEditable) {
          this.viewOnly = true;
          this.store.setReadOnly(true);
        } else {
          this.store.setReadOnly(this.viewOnly);
        }
        const mergedInitial = { ...this.store.initialValue(), ...normalizedDetail };
        this.store.initialValue.set(mergedInitial);
        this.store.isEditMode.set(true);
        this.saveSessionData({
          jobSheetId: id,
          initialValue: mergedInitial,
          returnUrl: this.returnUrl,
          viewOnly: this.viewOnly,
          isEditMode: true
        });
        this.patchJobSheetForm(this.store.initialValue());
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.failedToLoadDetails', 'Failed to load details'));
      }
    });
  }

  loadMaterialIssueDetailsIfNeeded(): void {
    if (this.materialIssueDetailsLoaded) return;
    const id = this.store.jobSheetId();
    if (!id) return;
    this.materialIssueDetailsLoaded = true;
    this.loadMaterialIssueDetails(id);
  }

  loadMaterialIssueDetails(jobSheetId: string): void {
    const payload = {
      page: 1,
      limit: 100,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        issueLotDetails: {
          select: {
            issuedQty: true, returnedQty: true, rate: true, amount: true, lotNo: true, lotId: true
          }
        },
        lineNo: true, id: true, returnedBy: true, totalAmount: true,
        issuedQty: true, balanceQty: true, issueQty: true, toBeReturnedQty: true,
        consumedQty: true, approvedQty: true, requiredQty: true, returnedQty: true,
        isReturned: true,
        jobSheet: { select: { jobSheetNumber: true, locationId: true } },
        item: { select: { itemCode: true, itemName: true, id: true } },
        store: { select: { id: true, storeName: true } },
        itemSubGroup: { select: { id: true } }
      },
      filters: { jobSheetId }
    };

    this.materialAgainstJobsheetService.getMaterialAgainstJobsheetList(payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || [];
        const detailsMap = new Map<string, any>();
        data.forEach((item: any) => {
          if (item?.item?.id) {
            detailsMap.set(item.item.id, item);
          }
          if (item?.id) {
            detailsMap.set(item.id, item); // Fallback mapping by ID
          }
        });
        this.store.materialIssueDetails = detailsMap;
        this.mapIssueDetailsToFormControls();
        this.cdr.markForCheck();
      }
    });
  }

  mapIssueDetailsToFormControls(): void {
    if (!this.materials || this.materials.length === 0) return;
    this.materials.controls.forEach((ctrl) => {
      const id = ctrl.get('id')?.value;
      const itemId = ctrl.get('itemCode')?.value;
      const issueData = this.store.materialIssueDetails.get(itemId) || this.store.materialIssueDetails.get(id);
      if (issueData) {
        ctrl.patchValue({
          issuedQty: issueData.issuedQty ?? ctrl.get('issuedQty')?.value,
          consumedQty: issueData.consumedQty ?? ctrl.get('consumedQty')?.value,
          pendingQty: issueData.balanceQty ?? ctrl.get('pendingQty')?.value,
          returnedQty: issueData.returnedQty ?? ctrl.get('returnedQty')?.value,
          toBeReturnedQty: issueData.toBeReturnedQty ?? ctrl.get('toBeReturnedQty')?.value
        }, { emitEvent: false });
      }
    });
  }

  reloadSupervisors(branchId?: string | null): void {
    this.facade.getSupervisors(branchId || undefined).subscribe({
      next: (options) => {
        this.supervisorOptions = options;
        this.cdr.markForCheck();
      }
    });
    this.facade.getTyreSupervisors(branchId || undefined).subscribe({
      next: (options) => {
        this.tyreSupervisorOptions = options;
        this.cdr.markForCheck();
      }
    });
  }

  loadLookups(): void {
    const selectedBranchId = localStorage.getItem('selectBranchId');
    if (selectedBranchId && !this.jobSheetForm.get('basic_info.locationId')?.value) {
      this.jobSheetForm.patchValue({ basic_info: { locationId: selectedBranchId } });

      // First, try loading from local locations (stored in loginInfo) for instant display
      const localLocs = this.facade.loadLocalLocations();
      const localOpt = localLocs.find(o => o.value === selectedBranchId);
      if (localOpt) {
        this.selectedLocationOption = localOpt;
        this.selectedLocationCompanyId = localOpt.companyId || null;
        this.locationOptions = [localOpt];
        this.store.locationName = localOpt.label || '';
        this.cdr.markForCheck();
      }

      // Query the API specifically for this branch ID to ensure we have it correctly
      this.facade.searchLocations(undefined, selectedBranchId).subscribe(locs => {
        const preselectedOpt = locs.find(o => o.value === selectedBranchId);
        if (preselectedOpt) {
          this.selectedLocationOption = preselectedOpt;
          this.selectedLocationCompanyId = preselectedOpt.companyId || null;
          this.locationOptions = [preselectedOpt];
          this.store.locationName = preselectedOpt.label || '';
          this.cdr.markForCheck();
        }
      });
    }

    // Load material item groups once for both Step 4 inline dialog and Step 6.
    // this.loadMaterialItemGroupsIfNeeded(); // Now handled by app-lazy-dropdown
  }

  /** Lazily fetches material item groups. Idempotent — skips if already loaded. */
  loadMaterialItemGroupsIfNeeded(): void {
    if (this.materialItemGroupOptions.length > 0) return;
    this.facade.getItemGroups().subscribe({
      next: (res) => {
        const arr = res?.data?.data || [];
        this.materialItemGroupOptions = arr.map((ig: any) => ({
          label: ig.nameCode || ig.itemGroupName || 'Unknown Group',
          value: ig.id
        }));
        this.cdr.markForCheck();
      }
    });
  }



  onLocationSelect(option: any): void {
    this.selectedLocationOption = option;
    this.selectedLocationCompanyId = option?.companyId || null;

    if (option) {
      const exists = this.locationOptions.some(o => o.value === option.value);
      if (!exists) {
        this.locationOptions = [option, ...this.locationOptions];
      }
    }

    this.store.locationName = option?.label || '';
    this.selectedStoreOption = null;
    this.jobSheetForm.get('basic_info.storeId')?.setValue(null);
    this.materials.clear();
    this.cdr.markForCheck();
  }

  onJobSheetTypeSelect(option: any): void {
    this.selectedTypeOption = option;
    
    if (option) {
      const exists = this.jobSheetTypeOptions.some(o => o.value === option.value);
      if (!exists) {
        this.jobSheetTypeOptions = [option, ...this.jobSheetTypeOptions];
      }
    }
    this.cdr.markForCheck();
  }

  onWorkshopSelect(option: any): void {
    this.selectedWorkshopOption = option;
    if (option) {
      const exists = this.workshopOptions.some(o => o.value === option.value);
      if (!exists) {
        this.workshopOptions = [option, ...this.workshopOptions];
      }
    }
    this.cdr.markForCheck();
  }

  onStoreSelect(option: any): void {
    this.selectedStoreOption = option;
    if (option) {
      const exists = this.storeOptions.some(o => o.value === option.value);
      if (!exists) {
        this.storeOptions = [option, ...this.storeOptions];
      }
    }
    this.materials.clear();
    this.cdr.markForCheck();
  }

  onSupervisorSelect(option: any): void {
    this.selectedSupervisorOption = option;
    if (option) {
      const exists = this.supervisorOptions.some(o => o.value === option.value);
      if (!exists) {
        this.supervisorOptions = [option, ...this.supervisorOptions];
      }
    }
    this.cdr.markForCheck();
  }

  onTyreSupervisorSelect(option: any): void {
    this.selectedTyreSupervisorOption = option;
    if (option) {
      const exists = this.tyreSupervisorOptions.some(o => o.value === option.value);
      if (!exists) {
        this.tyreSupervisorOptions = [option, ...this.tyreSupervisorOptions];
      }
    }
    this.cdr.markForCheck();
  }

  setupConditionalValidation(): void {
    this.jobSheetForm.get('basic_info.workshopType')?.valueChanges.subscribe((val) => {
      const workshopIdCtrl = this.jobSheetForm.get('basic_info.workshopVendorId');
      if (val === 'OUTSIDE') {
        workshopIdCtrl?.setValidators([Validators.required]);
      } else {
        workshopIdCtrl?.clearValidators();
        workshopIdCtrl?.setValue(null);
      }
      workshopIdCtrl?.updateValueAndValidity();
      this.cdr.markForCheck();
    });

    const kmReadingCtrl = this.jobSheetForm.get('basic_info.kmReading');
    const addKmRunCtrl = this.jobSheetForm.get('basic_info.addKmRun');
    if (kmReadingCtrl && addKmRunCtrl) {
      let _prevKmReadingValue: any = kmReadingCtrl.value;
      kmReadingCtrl.valueChanges
        .pipe(debounceTime(400))
        .subscribe((newVal) => {
          // Reset PM list when kmReading actually changes so the work-list tab refetches
          if (newVal !== _prevKmReadingValue && _prevKmReadingValue !== null && !this._suppressFieldChangeConfirm) {
            this.preventiveMaintenances.clear();
            this.store.pmScheduleLoaded = false;
            this.cdr.markForCheck();
          }
          _prevKmReadingValue = newVal;
          this.recalculateAllPmDueStatuses();
        });

      addKmRunCtrl.valueChanges
        .pipe(debounceTime(400))
        .subscribe(() => {
          this.recalculateAllPmDueStatuses();
        });
    }
  }

  addComplaint(complaint?: any): void {
    if (this.isReadOnly && !complaint) return;

    let parsedDate = new Date();
    if (complaint?.complaintDate) {
      const dateStr = typeof complaint.complaintDate === 'string'
        ? complaint.complaintDate.replace(' ', 'T')
        : complaint.complaintDate;
      parsedDate = new Date(dateStr);
    }

    const workGroupId = complaint?.workGroupId || null;
    const workGroupName = complaint?.workGroupName || complaint?.workGroup?.itemWorkSubGroup?.codeValue || complaint?.workGroup?.description || '';
    const workItemId = complaint?.workItemId || complaint?.workItem?.id || null;
    const workItemName = complaint?.workItemName || complaint?.workItem?.nameCode || complaint?.workItem?.itemName || '';

    const moveToWorkList = complaint?.moveToWorkList ?? false;
    let uniqueId = complaint?.uniqueId || null;
    if (complaint?.attachments && Array.isArray(complaint.attachments) && complaint.attachments.length > 0) {
      const attachment = complaint.attachments[0];
      if (!uniqueId) {
        uniqueId = attachment.uniqueId || null;
      }
    }
    if (!uniqueId) {
      uniqueId = complaint?.id || ('complaint_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 9));
    }

    const group = this.fb.group({
      id: [complaint?.id || null],
      lineNo: [complaint?.lineNo || (this.driverComplaints.length + 1)],
      complaintDate: [parsedDate, Validators.required],
      workGroupId: [workGroupId, moveToWorkList ? Validators.required : null],
      workGroupName: [workGroupName],
      workItemId: [workItemId, moveToWorkList ? Validators.required : null],
      workItemIds: [workItemId ? [workItemId] : [], moveToWorkList ? Validators.required : null],
      workItemName: [workItemName],
      moveToWorkList: [moveToWorkList],
      complaint: [complaint?.complaint || '', Validators.required],
      actionRemarks: [complaint?.actionRemarks || ''],
      uniqueId: [uniqueId],
      audioUrl: [complaint?.audioUrl || null],
      audioBlob: [null],
      documentUrl: [complaint?.documentUrl || null],
      documentBlob: [null],
      documentFileName: [complaint?.documentFileName || null],
      audioUniqueId: [complaint?.audioUniqueId || null],
      documentUniqueId: [complaint?.documentUniqueId || null]
    });

    if (complaint?.attachments && Array.isArray(complaint.attachments) && complaint.attachments.length > 0) {
      const attachment = complaint.attachments[0];
      const url = attachment.signedUrl || attachment.attachmentUrl;
      if (url) {
        // If it's an audio file, assign to audioUrl
        if (url.includes('.webm') || attachment.documentName?.includes('audio')) {
          if (!complaint?.audioUrl) group.get('audioUrl')?.setValue(url);
        } else {
          // Otherwise, assign to documentUrl
          if (!complaint?.documentUrl) {
            group.get('documentUrl')?.setValue(url);
            group.get('documentFileName')?.setValue(attachment.documentName || attachment.documentTitle || 'Document');
          }
        }
      }
    }

    this.driverComplaints.push(group);
    this.cdr.markForCheck();
  }

  onRemoveComplaint(index: number): void {
    if (this.isReadOnly) return;

    const complaintCtrl = this.driverComplaints.at(index);
    const workItemId = complaintCtrl.get('workItemId')?.value;
    const uniqueId = complaintCtrl.get('uniqueId')?.value;
    const complaintId = complaintCtrl.get('id')?.value;
    this.driverComplaints.removeAt(index, { emitEvent: false });

    // Also remove corresponding PM item if it was moved to worklist
    for (let i = this.preventiveMaintenances.length - 1; i >= 0; i--) {
      const pmCtrl = this.preventiveMaintenances.at(i);
      const isComplaintItem = pmCtrl.get('isDriverComplaint')?.value === true ||
        pmCtrl.get('remarks')?.value === 'From Driver Complaint';
      if (isComplaintItem) {
        if ((uniqueId && pmCtrl.get('uniqueId')?.value === uniqueId) ||
            (complaintId && pmCtrl.get('complaintId')?.value === complaintId) ||
            (workItemId && String(pmCtrl.get('workItemId')?.value) === String(workItemId))) {
          this.preventiveMaintenances.removeAt(i, { emitEvent: false });
        }
      }
    }

    const updateLineNos = () => {
      this.driverComplaints.controls.forEach((ctrl, idx) => {
        ctrl.get('lineNo')?.setValue(idx + 1, { emitEvent: false });
      });
    };
    updateLineNos();

    const onSuccess = () => {
      this.driverComplaints.updateValueAndValidity();
      this.cdr.markForCheck();
    };

    const revertChanges = () => {
      this.driverComplaints.insert(index, complaintCtrl, { emitEvent: false });
      updateLineNos();
    };

    onSuccess();
  }

  loadStores(locationId: any, search: string = ''): void {
    const locId = locationId && typeof locationId === 'object' ? (locationId.id || locationId.value) : locationId;
    if (!locId) return;
    this.facade.getStores(locId, search).subscribe({
      next: (res) => {
        const arr = res?.data?.data || [];
        this.storeOptions = arr.map((s: any) => ({ label: s.storeName, value: s.id }));
        const currentStoreId = this.jobSheetForm.get('basic_info.storeId')?.value;
        if (currentStoreId) {
          const exists = this.storeOptions.some(o => o.value === currentStoreId);
          if (!exists) {
            const materialsList = this.store.initialValue()?.materialRequirements || this.store.initialValue()?.materials || [];
            const firstMatStore = (materialsList && materialsList.length > 0) ? (materialsList[0]?.store || null) : null;
            const initialStore = this.store.initialValue()?.store || firstMatStore || null;
            this.storeOptions = [
              { label: initialStore?.storeName || 'Selected Store', value: currentStoreId },
              ...this.storeOptions
            ];
          }
        }
        this.cdr.markForCheck();
      }
    });
  }

  loadPmScheduleIfNeeded(forceRepopulate = false): void {
    const rawVehicleId = this.jobSheetForm.get('basic_info.vehicleId')?.value;
    const vehicleId = rawVehicleId && typeof rawVehicleId === 'object' ? rawVehicleId.value : rawVehicleId;

    if (!vehicleId) return;

    // Guard: if already loaded and not forcing a resync, skip
    if (this.store.pmScheduleLoaded) return;

    const rawVehicleInDate = this.jobSheetForm.get('basic_info.vehicleInDate')?.value;
    const currentKm = this.store.currentKm;

    // Format vehicleInDate as YYYY-MM-DD for the API
    let currentDateStr = '';
    if (rawVehicleInDate) {
      const d = new Date(rawVehicleInDate);
      if (!Number.isNaN(d.getTime())) {
        currentDateStr = d.toISOString().split('T')[0]; // 'YYYY-MM-DD'
      }
    }
    if (!currentDateStr) {
      currentDateStr = new Date().toISOString().split('T')[0];
    }

    this.pmLoading = true;
    this.cdr.markForCheck();

    this.facade.getPreventiveWorkItems(vehicleId, currentKm, currentDateStr).subscribe({
      next: (items: any[]) => {
        this.store.pmScheduleLoaded = true;
        this.pmLoading = false;

        const hasPmItems = this.preventiveMaintenances.controls.some(
          ctrl => ctrl.get('isPreventive')?.value === true
        );

        // If PM items already exist (loaded from saved job sheet) and we are not forcing resync, skip
        if (hasPmItems && !forceRepopulate) {
          this.preventiveMaintenances.updateValueAndValidity();
          this.cdr.markForCheck();
          return;
        }

        if (!this.isReadOnly) {
          const apiWorkItemIds = new Set(
            (items || []).map((apiItem: any) => apiItem.workItemId || apiItem.workItem?.id).filter(Boolean)
          );

          // If a driver complaint row was previously added for a work item that is returned by preventive API,
          // remove the driver complaint row so the preventive item can be added cleanly.
          for (let i = this.preventiveMaintenances.length - 1; i >= 0; i--) {
            const ctrl = this.preventiveMaintenances.at(i);
            const isComplaintItem = ctrl.get('remarks')?.value === 'From Driver Complaint';
            const workItemId = ctrl.get('workItemId')?.value;
            if (isComplaintItem && workItemId && apiWorkItemIds.has(workItemId)) {
              this.preventiveMaintenances.removeAt(i);
            }
          }

          const existingManualWorkItemIds = new Set(
            this.preventiveMaintenances.controls
              .filter(c => !c.get('isPreventive')?.value && c.get('remarks')?.value !== 'From Driver Complaint')
              .map(c => c.get('workItemId')?.value)
              .filter(Boolean)
          );

          (items || []).forEach((apiItem: any) => {
            // Root-level IDs (API returns these flat on each item)
            const workItemId: string | null = apiItem.workItemId || apiItem.workItem?.id || null;
            const workGroupId: string | null = apiItem.workGroupId || apiItem.workGroup?.id || null;
            // workGroup.description is the display name in this API response
            const workGroupName: string = apiItem.workGroup?.description || '';
            const workItemName: string = apiItem.workItem?.nameCode || apiItem.workItem?.itemName || '';

            // Skip if already in list as a manual row with same workItemId
            if (workItemId && existingManualWorkItemIds.has(workItemId)) return;

            // Skip if already in the preventive list (avoid duplicates on resync of saved data)
            const alreadyInPm = this.preventiveMaintenances.controls.some(
              c => c.get('workItemId')?.value === workItemId && c.get('isPreventive')?.value === true
            );
            if (alreadyInPm) return;

            this.addPmItem({
              selected: apiItem.selected ?? false,
              additional: apiItem.additional ?? false,
              isPreventive: true,
              isRemoved: false,
              scheduleDetailId: apiItem.scheduleDetailId || null,
              workGroupId,
              workItemId,
              remarks: '',
              reason: null,
              workGroupName,
              workItemName,
              // Pre-calculated by the backend — pass through exactly as-is (0 is valid)
              lastJobKmRun: (apiItem.lastJobKmRun !== undefined && apiItem.lastJobKmRun !== null) ? apiItem.lastJobKmRun : null,
              lastJobDate: apiItem.lastJobDate || null,
              lastJobSheetNumber: apiItem.previousJobSheet?.jobSheetNumber || null,
              dueKm: (apiItem.dueKm !== undefined && apiItem.dueKm !== null) ? apiItem.dueKm : null,
              dueDate: apiItem.dueDate || null,
              overdueKm: (apiItem.overdueKm !== undefined && apiItem.overdueKm !== null) ? apiItem.overdueKm : null,
              overdueDays: (apiItem.overdueDays !== undefined && apiItem.overdueDays !== null) ? apiItem.overdueDays : null,
              everyRunKm: (apiItem.everyRunKm !== undefined && apiItem.everyRunKm !== null) ? apiItem.everyRunKm : null,
              periodDays: (apiItem.periodDays !== undefined && apiItem.periodDays !== null) ? apiItem.periodDays : null,
              mandatory: apiItem.mandatory ?? false,
              workStatus: apiItem.workStatus || '',
              source: apiItem.source || 'Schedule'
            });
          });
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.store.pmScheduleLoaded = true;
        this.pmLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  /**
   * Called when the user clicks "Resync Preventive" in step 4.
   * Only removes items that came from the preventive schedule (isPreventive === true).
   * Manually added items (additional === true) and driver complaint items are preserved.
   */
  onRefetchPreventive(): void {
    // Only remove items sourced from the preventive schedule — keep manual & complaint rows
    for (let i = this.preventiveMaintenances.length - 1; i >= 0; i--) {
      const ctrl = this.preventiveMaintenances.at(i);
      if (ctrl.get('isPreventive')?.value === true) {
        this.preventiveMaintenances.removeAt(i);
      }
    }

    // Reset the loaded flag so loadPmScheduleIfNeeded runs a fresh fetch
    this.store.pmScheduleLoaded = false;
    this.store.preventiveScheduleDetails = [];

    this.loadPmScheduleIfNeeded(true);
    this.cdr.markForCheck();
  }

  // ── Step save helpers ─────────────────────────────────────────────────────

  private saveStep1(onSuccess: (newId?: string) => void, extraPayload?: any): void {
    if (this.isReadOnly) { onSuccess(); return; }

    const supervisorId = this.jobSheetForm.get('basic_info.supervisorId')?.value;
    const selectedSupervisor = this.supervisorOptions.find(o => o.value === supervisorId);
    const supervisorName = selectedSupervisor?.name || selectedSupervisor?.label || '';

    let payload = this.facade.getStep1Payload(
      this.jobSheetForm.getRawValue(), this.store.initialValue(),
      this.store.locationName, this.locationOptions, this.jobSheetTypeOptions,
      this.store.vehicleNumber, this.kmRun, this.store.lastKm, supervisorName
    );
    if (!payload) return;

    if (payload.licenseValidTill) {
      payload.licenseValidTill = formatToISODate(payload.licenseValidTill) || payload.licenseValidTill;
    }

    if (extraPayload) {
      payload = { ...payload, ...extraPayload };
    }

    if (this.isEditMode && this.store.jobSheetId()) {
      const updatePayload = buildUpdatePayload(this.store.initialValue(), payload);
      const changedFields = { ...updatePayload.changedFields, ...(extraPayload || {}) };
      if (!updatePayload.hasChanges && !extraPayload) { onSuccess(this.store.jobSheetId()!); return; }
      this.facade.updateJobSheet(this.store.jobSheetId()!, changedFields).subscribe({
        next: () => {
          this.store.initialValue.set({ ...this.store.initialValue(), ...updatePayload.changedFields });
          onSuccess(this.store.jobSheetId()!);
        },
        error: (err) => {
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'));
        }
      });
    } else {
      this.facade.addJobSheet(payload).subscribe({
        next: (res) => {
          const createdData = res?.data?.jobSheet || res?.data || {};
          const createdId = createdData.id || res?.id || this.store.jobSheetId();
          this.store.jobSheetId.set(createdId);
          this.store.isEditMode.set(true);
          const updatedInitial = { ...this.store.initialValue(), ...payload, ...createdData };
          this.store.initialValue.set(updatedInitial);
          this.saveSessionData({
            jobSheetId: createdId,
            initialValue: updatedInitial,
            returnUrl: this.returnUrl,
            viewOnly: this.viewOnly,
            isEditMode: true,
            currentStep: this.store.currentStep()
          });
          if (createdData.jobSheetNumber) {
            this.jobSheetForm.patchValue({ basic_info: { jobSheetNumber: createdData.jobSheetNumber } }, { emitEvent: false });
          }
          // this.utilityService.showSuccess(this.t('successMessages.jobSheetCreated', 'Job Sheet created successfully'));
          onSuccess(createdId);
        },
        error: (err) => {
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToCreateJobSheet', 'Failed to create Job Sheet'));
        }
      });
    }
  }

  private saveStep2(onSuccess: (res?: any) => void, extraPayload?: any, onError?: () => void): void {
    if (this.isReadOnly || !this.store.jobSheetId()) { onSuccess(); return; }

    // First, process any audioBlobs in the form controls to gather new files
    const complaintsFormArray = this.jobSheetForm.get('step_complaints.driverComplaints') as FormArray;
    const newFiles: { uniqueId: string, blob: Blob, fileName: string }[] = [];

    complaintsFormArray.controls.forEach(ctrl => {
      const audioBlob = ctrl.get('audioBlob')?.value;
      const documentBlob = ctrl.get('documentBlob')?.value;
      const documentFileName = ctrl.get('documentFileName')?.value || 'document.pdf';

      let uniqueId = ctrl.get('uniqueId')?.value;
      if (!uniqueId && (audioBlob || documentBlob)) {
        uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        ctrl.get('uniqueId')?.setValue(uniqueId, { emitEvent: false });
      }

      let audioUniqueId = ctrl.get('audioUniqueId')?.value;
      let documentUniqueId = ctrl.get('documentUniqueId')?.value;

      if (audioBlob && !audioUniqueId) {
        audioUniqueId = `${uniqueId}_audio`;
        ctrl.get('audioUniqueId')?.setValue(audioUniqueId, { emitEvent: false });
      }
      if (documentBlob && !documentUniqueId) {
        documentUniqueId = `${uniqueId}_doc`;
        ctrl.get('documentUniqueId')?.setValue(documentUniqueId, { emitEvent: false });
      }

      if (audioBlob && audioUniqueId) {
        newFiles.push({ uniqueId: audioUniqueId, blob: audioBlob, fileName: `${audioUniqueId}_complaint_audio.webm` });
      }
      if (documentBlob && documentUniqueId) {
        newFiles.push({ uniqueId: documentUniqueId, blob: documentBlob, fileName: `${documentUniqueId}_${documentFileName}` });
      }
    });

    const payload = this.facade.getStep2Payload(this.jobSheetForm.getRawValue(), this.store.initialValue());
    if (!payload) return;
    const updatePayload = buildUpdatePayload(this.store.initialValue(), payload);

    if (!updatePayload.hasChanges && newFiles.length === 0 && !extraPayload) {
      onSuccess();
      return;
    }

    let finalPayload: any = { ...updatePayload.changedFields, ...(extraPayload || {}) };
    if (newFiles.length > 0 && !finalPayload.driverComplaints && payload.driverComplaints) {
      finalPayload.driverComplaints = payload.driverComplaints;
    }

    if (newFiles.length > 0) {
      const formData = new FormData();
      formData.append('data', JSON.stringify(finalPayload));

      newFiles.forEach(item => {
        const fileObj = item.blob instanceof File
          ? item.blob
          : new File([item.blob], item.fileName, { type: item.blob.type || 'audio/webm' });
        const meta = {
          uniqueId: item.uniqueId,
          documentType: 'DriverComplaint',
          documentNumber: this.store.jobSheetId()
        };
        formData.append('files', fileObj, item.fileName);
        formData.append('filesMeta', JSON.stringify(meta));
      });
      finalPayload = formData;
    }

    this.facade.updateJobSheet(this.store.jobSheetId()!, finalPayload).subscribe({
      next: () => {
        // We do not overwrite initialValue's audioBlob so that it gets refetched, or we can just update other fields
        this.store.initialValue.set({ ...this.store.initialValue(), ...updatePayload.changedFields });

        // Reset audioBlobs and documentBlobs in form controls so they are not uploaded again
        complaintsFormArray.controls.forEach(ctrl => {
          if (ctrl.get('audioBlob')?.value) {
            ctrl.get('audioBlob')?.setValue(null, { emitEvent: false });
          }
          if (ctrl.get('documentBlob')?.value) {
            ctrl.get('documentBlob')?.setValue(null, { emitEvent: false });
          }
        });

        onSuccess();
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'));
        if (onError) onError();
      }
    });
  }

  private saveStepOrm(onSuccess: () => void, extraPayload?: any): void {
    if (this.isReadOnly || !this.store.jobSheetId()) { onSuccess(); return; }
    const mappedOrms = this.getMappedOrms();
    const payload = { ...this.store.initialValue(), ormDetails: mappedOrms };
    const updatePayload = buildUpdatePayload(this.store.initialValue(), payload);
    if (!updatePayload.hasChanges && !extraPayload) { onSuccess(); return; }
    const finalPayload = { ...updatePayload.changedFields, ...(extraPayload || {}) };
    this.facade.updateJobSheet(this.store.jobSheetId()!, finalPayload).subscribe({
      next: () => { this.ormList = mappedOrms; this.store.initialValue.set({ ...this.store.initialValue(), ormDetails: mappedOrms }); onSuccess(); },
      error: (err) => { this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet')); }
    });
  }

  private saveStep3(onSuccess: (res?: any) => void, extraPayload?: any, onError?: () => void): void {
    if (this.isReadOnly || !this.store.jobSheetId()) { onSuccess(); return; }

    // Process audioBlobs from preventive form controls and ensure uniqueId exists
    const newFiles: { uniqueId: string, blob: Blob }[] = [];
    this.preventiveMaintenances.controls.forEach(ctrl => {
      const blob = ctrl.get('audioBlob')?.value;
      if (blob) {
        let uniqueId = ctrl.get('uniqueId')?.value;
        if (!uniqueId) {
          uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
          ctrl.get('uniqueId')?.setValue(uniqueId, { emitEvent: false });
        }
        newFiles.push({ uniqueId, blob });
      }
    });

    const pmPayload = this.facade.getStep3Payload(this.jobSheetForm.getRawValue(), this.store.initialValue());
    if (!pmPayload) return;

    const initialPm = this.store.initialValue()?.preventiveMaintenances || [];
    const currentPm = pmPayload.preventiveMaintenances || [];

    const initialPmBuild = initialPm.map((item: any) => ({
      id: item.id || null,
      workItemId: item.workItemId || null,
      workGroupId: item.workGroupId || null,
      additional: item.additional ?? false,
      isRemoved: item.isRemoved ?? false,
      reason: item.reason || null,
      remarks: item.remarks || '',
      uniqueId: item.uniqueId || null,
      mechanics: (item.mechanics || []).map((mat: any) => ({
        id: mat.id || null,
        mechanicId: mat.mechanicId || null,
        workSubGroupId: mat.workSubGroupId || null,
        workItemId: mat.workItemId || null
      })).sort((a: any, b: any) => String(a.mechanicId).localeCompare(String(b.mechanicId)))
    }));

    const currentPmBuild = currentPm.map((item: any) => ({
      id: item.id || null,
      workItemId: item.workItemId || null,
      workGroupId: item.workGroupId || null,
      additional: item.additional ?? false,
      isRemoved: item.isRemoved ?? false,
      reason: item.reason || null,
      remarks: item.remarks || '',
      uniqueId: item.uniqueId || null,
      mechanics: (item.mechanics || []).map((mat: any) => ({
        id: mat.id || null,
        mechanicId: mat.mechanicId || null,
        workSubGroupId: mat.workSubGroupId || null,
        workItemId: mat.workItemId || null
      })).sort((a: any, b: any) => String(a.mechanicId).localeCompare(String(b.mechanicId)))
    }));

    const updatePayload = buildUpdatePayload(
      { preventiveMaintenances: initialPmBuild },
      { preventiveMaintenances: currentPmBuild },
      {
        ignoredKeys: [
          'lastJobDate', 'dueDate', 'fromDate', 'toDate',
          'lastJobKmRun', 'dueKm', 'overdueKm', 'overdueDays', 'selected'
        ]
      }
    );

    if (!updatePayload.hasChanges && newFiles.length === 0 && !extraPayload) { onSuccess(); return; }

    let finalPayload: any = {
      preventiveMaintenances: currentPm,
      ...(extraPayload || {})
    };

    if (newFiles.length > 0) {
      const formData = new FormData();
      formData.append('data', JSON.stringify(finalPayload));

      newFiles.forEach(item => {
        const fileObj = item.blob instanceof File
          ? item.blob
          : new File([item.blob], `${item.uniqueId}_preventive_audio.webm`, { type: item.blob.type || 'audio/webm' });
        const meta = {
          uniqueId: item.uniqueId,
          documentType: 'Preventive',
          documentNumber: this.store.jobSheetId()
        };
        formData.append('files', fileObj, `${item.uniqueId}_preventive_audio.webm`);
        formData.append('filesMeta', JSON.stringify(meta));
      });
      finalPayload = formData;
    }

    this.facade.updateJobSheet(this.store.jobSheetId()!, finalPayload).subscribe({
      next: (res: any) => {
        this.store.initialValue.set({
          ...this.store.initialValue(),
          preventiveMaintenances: currentPm
        });

        // Reset audioBlobs so they are not uploaded again
        this.preventiveMaintenances.controls.forEach(ctrl => {
          if (ctrl.get('audioBlob')?.value) {
            ctrl.get('audioBlob')?.setValue(null, { emitEvent: false });
          }
        });

        if (onSuccess) onSuccess(res);
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'));
        if (onError) onError();
      }
    });
  }



  private saveStepMaterial(onSuccess: () => void, extraPayload?: any): void {
    if (this.isReadOnly || !this.store.jobSheetId()) { onSuccess(); return; }
    const payload = this.facade.getStepMaterialPayload(this.jobSheetForm.getRawValue(), this.store.initialValue());
    if (!payload) return;

    const initialPaylaodBuild = this.store.initialValue().materialRequirements?.map((material: any) => {
      const matchingCurrent = payload.materialRequirements?.find((m: any) =>
        (m.id && m.id === material.id) ||
        (!m.id && !material.id && m.itemId === material.itemId && m.workItemId === material.workItemId)
      );

      return {
        "id": material.id,
        "storeId": matchingCurrent ? matchingCurrent.storeId : (material.storeId || this.store.initialValue().storeId || null),
        "lineNo": material.lineNo,
        "workItemId": material.workItemId || null,
        "itemGroupId": material.itemGroupId,
        "itemSubGroupId": material.itemSubGroupId,
        "itemId": material.itemId,
        "stockStatusId": material.stockStatusId || material.stock_status || null,
        "inventoryStatusId": material.inventoryStatusId || material.inventory_status || null,
        "requiredQty": material.requiredQty,
        "remarks": material.remarks || '',
        "make": material.make || '',
        "model": material.model || '',
        "uom": matchingCurrent ? (matchingCurrent.uom || matchingCurrent.uomName || '') : (material.uom || material.uomName || ''),
        "availableQty": matchingCurrent ? matchingCurrent.availableQty : material.availableQty,
        "issuedQty": matchingCurrent ? matchingCurrent.issuedQty : material.issuedQty,
        "pendingQty": matchingCurrent ? matchingCurrent.pendingQty : material.pendingQty,
        "approvedQty": matchingCurrent ? matchingCurrent.approvedQty : material.approvedQty,
        "consumedQty": matchingCurrent ? matchingCurrent.consumedQty : material.consumedQty,
        "approxTotalAmount": matchingCurrent ? matchingCurrent.approxTotalAmount : (material.approxTotalAmount || (material.singleValue && material.requiredQty ? (material.singleValue * material.requiredQty) : 0)),
      };
    });
    const updatePayload = buildUpdatePayload({ materialRequirements: initialPaylaodBuild }, { materialRequirements: payload.materialRequirements });
    if (!updatePayload.hasChanges && !extraPayload) { onSuccess(); return; }
    const finalPayload = { ...updatePayload.changedFields, ...(extraPayload || {}) };
    this.facade.updateJobSheet(this.store.jobSheetId()!, finalPayload).subscribe({
      next: () => { this.store.initialValue.set({ ...this.store.initialValue(), ...updatePayload.changedFields }); onSuccess(); },
      error: (err) => { this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet')); }
    });
  }

  private saveStepDocument(onSuccess: () => void, extraPayload?: any): void {
    if (this.isReadOnly || !this.store.jobSheetId()) {
      if (extraPayload && this.store.jobSheetId()) {
        this.facade.updateJobSheet(this.store.jobSheetId()!, extraPayload).subscribe({
          next: () => onSuccess(),
          error: (err) => this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'))
        });
        return;
      }
      onSuccess();
      return;
    }

    const documentGroup = this.jobSheetForm.get('step_document');
    const attachments = documentGroup?.get('attachments')?.value || [];
    const newFiles = attachments.filter((f: any) => f && f.originalFile instanceof File);

    if (newFiles.length === 0) {
      if (extraPayload && this.store.jobSheetId()) {
        this.facade.updateJobSheet(this.store.jobSheetId()!, extraPayload).subscribe({
          next: () => onSuccess(),
          error: (err) => this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'))
        });
        return;
      }
      onSuccess();
      return;
    }

    const formData = new FormData();
    formData.append('data', JSON.stringify(extraPayload || {}));
    newFiles.forEach((item: any) => {
      const uniqueId = item.id;
      const meta = { ...item, uniqueId };
      const fileName = item.originalFile instanceof File ? item.originalFile.name : 'unnamed_blob';
      formData.append('files', item.originalFile, `${uniqueId}_${fileName}`);
      formData.append('filesMeta', JSON.stringify(meta));
    });

    this.facade.updateJobSheet(this.store.jobSheetId()!, formData as any).subscribe({
      next: () => onSuccess(),
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'));
      }
    });
  }

  getToolsPayload(): JobSheetToolPayload[] {
    if (this.toolsList && this.toolsList.length > 0) {
      return this.facade.getStepToolsPayload(this.toolsList).tools;
    }
    const initialTools = this.store.initialValue()?.tools;
    if (initialTools && Array.isArray(initialTools) && initialTools.length > 0) {
      return this.facade.getStepToolsPayload(initialTools).tools;
    }
    return [];
  }

  private saveStepTools(onSuccess: () => void, extraPayload?: any): void {
    if (this.isReadOnly || !this.store.jobSheetId()) {
      onSuccess();
      return;
    }
    const finalPayload = { ...(extraPayload || {}) };
    delete finalPayload.tools;
    if (Object.keys(finalPayload).length === 0) {
      onSuccess();
      return;
    }
    this.facade.updateJobSheet(this.store.jobSheetId()!, finalPayload).subscribe({
      next: () => {
        onSuccess();
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'));
      }
    });
  }

  private saveCurrentStep(onSuccess: () => void, extraPayload?: any): void {
    const step = this.store.currentStep();
    if (step === 1) this.saveStep1((_newId) => onSuccess(), extraPayload);
    else if (step === 2) this.saveStep2(onSuccess, extraPayload);
    else if (step === 3) this.saveStepOrm(onSuccess, extraPayload);
    else if (step === 4) this.saveStep3(onSuccess, extraPayload);
    else if (step === 5) this.saveStepMaterial(onSuccess, extraPayload);
    else if (step === 6) this.saveStepTools(onSuccess, extraPayload);
    else if (step === 7) this.saveStepDocument(onSuccess, extraPayload);
    else if (this.store.jobSheetId()) {
      const rawVal = this.jobSheetForm.getRawValue();
      const initVal = this.store.initialValue();
      const supervisorId = this.jobSheetForm.get('basic_info.supervisorId')?.value;
      const selectedSupervisor = this.supervisorOptions.find(o => o.value === supervisorId);
      const supervisorName = selectedSupervisor?.name || selectedSupervisor?.label || '';

      const complaintsFormArray = this.jobSheetForm.get('step_complaints.driverComplaints') as FormArray;
      const newFiles: { uniqueId: string, blob: Blob, fileName: string, docType: string }[] = [];

      complaintsFormArray?.controls.forEach(ctrl => {
        const audioBlob = ctrl.get('audioBlob')?.value;
        const documentBlob = ctrl.get('documentBlob')?.value;
        const documentFileName = ctrl.get('documentFileName')?.value || 'document.pdf';
        let uniqueId = ctrl.get('uniqueId')?.value;
        if (!uniqueId && (audioBlob || documentBlob)) {
          uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
          ctrl.get('uniqueId')?.setValue(uniqueId, { emitEvent: false });
        }
        let audioUniqueId = ctrl.get('audioUniqueId')?.value;
        let documentUniqueId = ctrl.get('documentUniqueId')?.value;
        if (audioBlob && !audioUniqueId) {
          audioUniqueId = `${uniqueId}_audio`;
          ctrl.get('audioUniqueId')?.setValue(audioUniqueId, { emitEvent: false });
        }
        if (documentBlob && !documentUniqueId) {
          documentUniqueId = `${uniqueId}_doc`;
          ctrl.get('documentUniqueId')?.setValue(documentUniqueId, { emitEvent: false });
        }
        if (audioBlob && audioUniqueId) {
          newFiles.push({ uniqueId: audioUniqueId, blob: audioBlob, fileName: `${audioUniqueId}_complaint_audio.webm`, docType: 'DriverComplaint' });
        }
        if (documentBlob && documentUniqueId) {
          newFiles.push({ uniqueId: documentUniqueId, blob: documentBlob, fileName: `${documentUniqueId}_${documentFileName}`, docType: 'DriverComplaint' });
        }
      });

      this.preventiveMaintenances?.controls.forEach(ctrl => {
        const blob = ctrl.get('audioBlob')?.value;
        if (blob) {
          let uniqueId = ctrl.get('uniqueId')?.value;
          if (!uniqueId) {
            uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            ctrl.get('uniqueId')?.setValue(uniqueId, { emitEvent: false });
          }
          newFiles.push({ uniqueId, blob, fileName: `${uniqueId}_preventive_audio.webm`, docType: 'Preventive' });
        }
      });

      const documentGroup = this.jobSheetForm.get('step_document');
      const attachments = documentGroup?.get('attachments')?.value || [];
      const newDocFiles = attachments.filter((f: any) => f && f.originalFile instanceof File);
      newDocFiles.forEach((item: any) => {
        const uniqueId = item.id;
        const fileName = item.originalFile instanceof File ? item.originalFile.name : 'unnamed_blob';
        newFiles.push({
          uniqueId,
          blob: item.originalFile,
          fileName: `${uniqueId}_${fileName}`,
          docType: item.documentType || 'JobSheetAttachment'
        });
      });

      const step1P = this.facade.getStep1Payload(rawVal, initVal, this.store.locationName, this.locationOptions, this.jobSheetTypeOptions, this.store.vehicleNumber, this.kmRun, this.store.lastKm, supervisorName) || {};
      const step2P = this.facade.getStep2Payload(rawVal, initVal) || {};
      const step3P = this.facade.getStep3Payload(rawVal, initVal) || {};
      const stepMatP = this.facade.getStepMaterialPayload(rawVal, initVal) || {};

      const fullMergedPayload = {
        ...initVal,
        ...step1P,
        ...step2P,
        ...step3P,
        ...stepMatP,
        ...(extraPayload || {})
      };

      const updatePayload = buildUpdatePayload(initVal, fullMergedPayload, {
        ignoredKeys: [
          'lastJobDate', 'dueDate', 'fromDate', 'toDate',
          'lastJobKmRun', 'dueKm', 'overdueKm', 'overdueDays', 'selected', 'tools'
        ]
      });
      let finalFields: any = { ...updatePayload.changedFields, ...(extraPayload || {}) };
      delete finalFields.tools;

      if (newFiles.length > 0) {
        if (!finalFields.preventiveMaintenances && step3P.preventiveMaintenances) {
          finalFields.preventiveMaintenances = step3P.preventiveMaintenances;
        }
        if (!finalFields.driverComplaints && step2P.driverComplaints) {
          finalFields.driverComplaints = step2P.driverComplaints;
        }
        const formData = new FormData();
        formData.append('data', JSON.stringify(finalFields));
        newFiles.forEach(item => {
          const fileObj = item.blob instanceof File
            ? item.blob
            : new File([item.blob], item.fileName, { type: item.blob.type || 'application/octet-stream' });
          const meta = {
            uniqueId: item.uniqueId,
            documentType: item.docType,
            documentNumber: this.store.jobSheetId()
          };
          formData.append('files', fileObj, item.fileName);
          formData.append('filesMeta', JSON.stringify(meta));
        });
        finalFields = formData;
      }

      this.facade.updateJobSheet(this.store.jobSheetId()!, finalFields).subscribe({
        next: () => {
          this.store.initialValue.set({ ...initVal, ...updatePayload.changedFields });
          complaintsFormArray?.controls.forEach(ctrl => {
            if (ctrl.get('audioBlob')?.value) ctrl.get('audioBlob')?.setValue(null, { emitEvent: false });
            if (ctrl.get('documentBlob')?.value) ctrl.get('documentBlob')?.setValue(null, { emitEvent: false });
          });
          this.preventiveMaintenances?.controls.forEach(ctrl => {
            if (ctrl.get('audioBlob')?.value) ctrl.get('audioBlob')?.setValue(null, { emitEvent: false });
          });
          onSuccess();
        },
        error: (err) => this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateJobSheet', 'Failed to update Job Sheet'))
      });
    } else {
      onSuccess();
    }
  }

  // ── Navigation ────────────────────────────────────────────────────────────

  nextStep(): void {
    const step = this.store.currentStep();
    if (step === 1) {
      if (!this.store.validateStep1()) return;
      this.saveStep1(() => {
        this.store.currentStep.set(step + 1);
        this.loadWorkGroupsIfNeeded();
        this.scrollToTop();
        this.cdr.markForCheck();
      });
    } else if (step === 2) {
      if (!this.store.validateStep2()) return;
      this.saveStep2(() => {
        this.store.currentStep.set(step + 1);
        this.loadOrmsIfNeeded(false);
        this.scrollToTop();
        this.cdr.markForCheck();
      });
    } else if (step === 3) {
      this.saveStepOrm(() => {
        this.store.currentStep.set(step + 1);
        this.loadPmScheduleIfNeeded();
        this.recalculateAllPmDueStatuses();
        this.scrollToTop();
        this.cdr.markForCheck();
      });
    } else if (step === 4) {
      if (!this.store.validateStep3()) return;
      this.saveStep3(() => { this.store.currentStep.set(step + 1); this.scrollToTop(); this.cdr.markForCheck(); });
    } else if (step === 5) {
      if (!this.store.validateStepMaterial()) return;
      this.saveStepMaterial(() => {
        this.store.currentStep.set(step + 1);
        this.loadToolsIfNeeded();
        this.scrollToTop();
        this.cdr.markForCheck();
      });
    } else if (step === 6) {
      this.saveStepTools(() => {
        this.store.currentStep.set(step + 1);
        this.scrollToTop();
        this.cdr.markForCheck();
      });
    } else if (step === 7) {
      if (!this.store.isFormValidUpToCurrentStep()) return;
      this.saveStepDocument(() => { this.store.currentStep.set(step + 1); this.scrollToTop(); this.cdr.markForCheck(); });
    } else {
      if (step < this.totalSteps) { this.store.currentStep.set(step + 1); this.scrollToTop(); this.cdr.markForCheck(); }
    }
  }

  previousStep(): void {
    if (this.store.currentStep() > 1) {
      this.store.currentStep.update(s => s - 1);
      const newStep = this.store.currentStep();
      if (newStep === 2) this.loadWorkGroupsIfNeeded();
      if (newStep === 3) this.loadOrmsIfNeeded(false);
      if (newStep === 4) {
        this.loadPmScheduleIfNeeded();
        this.recalculateAllPmDueStatuses();
      }
      this.scrollToTop();
    }
  }

  onStepChange(event: StepChangeEvent): void {
    this.goToStep(event.to, event.proceed);
  }

  goToStep(step: number, proceed?: (ok: boolean) => void): void {
    const done = (ok: boolean) => {
      if (ok) this.navigateToStep(step);
      proceed?.(ok);
    };

    const current = this.store.currentStep();
    if (step === current) { proceed?.(false); return; }

    if (current === 1 && step > 1) {
      if (!this.store.validateStep1()) { proceed?.(false); return; }
      this.saveStep1(() => done(true));
    } else if (current === 2 && step > 2) {
      if (!this.store.validateStep2()) { proceed?.(false); return; }
      this.saveStep2(() => done(true));
    } else if (current === 3 && step > 3) {
      this.saveStepOrm(() => done(true));
    } else if (current === 4 && step > 4) {
      if (!this.store.validateStep3()) { proceed?.(false); return; }
      this.saveStep3(() => done(true));
    } else if (current === 5 && step > 5) {
      if (!this.store.validateStepMaterial()) { proceed?.(false); return; }
      this.saveStepMaterial(() => done(true));
    } else if (current === 6 && step > 6) {
      this.saveStepTools(() => done(true));
    } else if (current === 7 && step > 7) {
      if (!this.store.isFormValidUpToCurrentStep()) { proceed?.(false); return; }
      this.saveStepDocument(() => done(true));
    } else {
      done(true);
    }
  }

  private navigateToStep(step: number): void {
    if (step >= 1 && step <= this.totalSteps) {
      this.store.currentStep.set(step);
      this.saveSessionData({ currentStep: step });
      if (step === 3) this.loadOrmsIfNeeded(false);
      if (step === 4 || step === 9) {
        this.loadPmScheduleIfNeeded();
      }
      this.scrollToTop();
      this.cdr.markForCheck();
    }
  }

  onSubmit(isSubmit = false): void {
    const step = this.store.currentStep();
    if (isSubmit) {
      if (!this.store.isFormValidUpToCurrentStep()) {
        if (!this.store.validateStep1()) { this.navigateToStep(1); return; }
        if (!this.store.validateStep2()) { this.navigateToStep(2); return; }
        if (!this.store.validateStep3()) { this.navigateToStep(4); return; }
        if (!this.store.validateStepMaterial()) { this.navigateToStep(5); return; }
        return;
      }
    } else {
      if (step === 1 && !this.store.validateStep1()) return;
      if (step === 2 && !this.store.validateStep2()) return;
      if (step === 4 && !this.store.validateStep3()) return;
      if (step === 5 && !this.store.validateStepMaterial()) return;
      if (step === 7 && !this.store.isFormValidUpToCurrentStep()) return;
    }

    const nav = () => {
      this.clearSessionData();
      this.router.navigate([this.returnUrl?.split('?')?.[0]]);
    };

    const extraPayload = isSubmit ? { submit: true } : undefined;
    const showMessageAndNav = () => {
      if (isSubmit) {
        this.utilityService.showSuccess(this.t('info.jobSheetSubmitted', 'Job Sheet submitted successfully'));
      }
      nav();
    };

    this.saveCurrentStep(showMessageAndNav, extraPayload);
  }

  onCancel(): void {
    this.clearSessionData();
    if (this.cancelClicked.observed) {
      this.cancelClicked.emit();
    } else {
      this.router.navigate([this.returnUrl?.split('?')?.[0]]);
    }
  }

  private scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
