import { Injectable, signal } from '@angular/core';
import {
  FormBuilder, FormGroup, FormArray, Validators
} from '@angular/forms';
import { inject } from '@angular/core';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';

/**
 * JobSheetFormStore
 *
 * A single, component-scoped (provided at JobSheetFormComponent level) class
 * that owns:
 *  - The root FormGroup and all FormArray accessors
 *  - Sub-forms (pmForm, mechanicForm, materialForm)
 *  - Cross-step shared state (as Angular signals where reactive, plain props elsewhere)
 *  - Step validation logic (validateStep)
 *
 * It does NOT call the facade, router, or utility service for API logic.
 * The parent JobSheetFormComponent injects this store and delegates all
 * API, routing, and toast concerns.
 */
@Injectable()
export class JobSheetFormStore {
  private fb = inject(FormBuilder);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  private t = this.translationService.translate.bind(this.translationService);

  // ── Root form ────────────────────────────────────────────────────────────
  jobSheetForm!: FormGroup;

  // Sub-forms (owned here so step components can bind to them)
  pmForm!: FormGroup;
  mechanicForm!: FormGroup;
  materialForm!: FormGroup;

  // ── Wizard signals ────────────────────────────────────────────────────────
  currentStep = signal<number>(1);
  totalSteps = 9;

  isReadOnly = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  jobSheetId = signal<string | null>(null);
  initialValue = signal<any>({});
  materialIssueDetails = new Map<string, any>();

  // ── Cross-step shared state (plain props; set by parent) ─────────────────
  lastKm = 0;
  vehicleNumber = '';
  vehicleTypeName = '';
  modelId: string | null = null;
  vehicleInfo: any = null;
  vehicleInfoFetched = false;
  driverInfo: any = null;
  tripSheetNumber = '';
  tripSheetStatus = '';
  locationName = '';
  minExpectedCompletionDate: Date | null = null;
  prevJobSheetCompletionDate: string | null = null;
  pmScheduleLoaded = false;
  ormLoadedFromDetail = false;
  previousWorkMap = new Map<string, any>();
  preventiveScheduleDetails: any[] = [];

  get currentKm(): number {
    return Number(this.jobSheetForm?.get('basic_info.kmReading')?.value || 0) +
      Number(this.jobSheetForm?.get('basic_info.addKmRun')?.value || 0);
  }

  get kmRun(): number {
    return Math.max(0, this.currentKm - this.lastKm);
  }

  findScheduleDetail(workItemId: string): any | null {
    for (const schedule of this.preventiveScheduleDetails) {
      const details = schedule.details || [];
      for (const d of details) {
        const id = d.workItemId || d.workItem?.id;
        if (id === workItemId) {
          return d;
        }
      }
    }
    return null;
  }

  calculateDueStatus(
    workItemId: string,
    everyRunKm: number | null,
    periodDays: number | null
  ) {
    let lastJobKmRun: number | null = null;
    let lastJobDate: string | null = null;

    if (workItemId && this.previousWorkMap && this.previousWorkMap.has(workItemId)) {
      const lastWork = this.previousWorkMap.get(workItemId);
      lastJobKmRun = lastWork.kmReading ?? null;
      lastJobDate = lastWork.currentDate || lastWork.createdAt || null;
    }

    const fallbackKm = (lastJobKmRun !== null && lastJobKmRun !== undefined)
      ? Number(lastJobKmRun)
      : (this.vehicleInfo?.initialKm ?? 0);

    const fallbackDate = lastJobDate
      || this.vehicleInfo?.registrationDate
      || null;

    const res = this.calculateDueStatusWithValues({
      lastJobKmRun: fallbackKm,
      lastJobDate: fallbackDate,
      everyRunKm: everyRunKm ?? 0,
      periodDays: periodDays ?? 0,
      currentKm: this.currentKm
    });
    console.log("hello world")
    // console.log("days : ", res)

    const overdueKmVal = res.overDueKm !== undefined ? res.overDueKm : null;
    const overdueDaysVal = res.overDueDays !== undefined ? res.overDueDays : null;
    const isDue = (overdueKmVal && overdueKmVal > 0) || (overdueDaysVal && overdueDaysVal > 0);

    return {
      lastJobKmRun,
      lastJobDate,
      dueKm: fallbackKm && everyRunKm ? (fallbackKm + everyRunKm) : null,
      dueDate: res.dueDate || null,
      overdueKm: overdueKmVal,
      overdueDays: overdueDaysVal,
      isDue
    };
  }

  calculateDueStatusWithValues({
    lastJobKmRun,
    lastJobDate,
    everyRunKm,
    periodDays,
    currentKm,
    vehicleInDate
  }: {
    lastJobKmRun: number | null;
    lastJobDate: string | null;
    periodDays: number | null;
    everyRunKm: number | null;
    currentKm?: number | null;
    vehicleInDate?: string | Date | null;
  }) {
    // KM Based
    console.log("due km ", {
      currentKm,
      lastJobKmRun,
      everyRunKm,
      periodDays,
      lastJobDate,
    })
    if (!Number.isNaN(Number(everyRunKm)) && Number(everyRunKm) > 0) {
      const overDueKm =
        (Number(currentKm) - Number(lastJobKmRun)) - Number(everyRunKm);
      return {
        overDueKm: Math.max(overDueKm, 0)
      };
    }

    console.log("jobDate ", lastJobDate)
    // Date Based
    if (!lastJobDate || Number.isNaN(Number(periodDays)) || Number(periodDays) <= 0) {
      return {
        overDueDays: 0
      };
    }
    const dueDate = new Date(lastJobDate);
    dueDate.setDate(dueDate.getDate() + Number(periodDays));

    const rawVehicleInDate = vehicleInDate ?? this.jobSheetForm?.get('basic_info.vehicleInDate')?.value;
    const vehicleInDateObj = rawVehicleInDate ? new Date(rawVehicleInDate) : null;
    const today = (vehicleInDateObj && !Number.isNaN(vehicleInDateObj.getTime())) ? vehicleInDateObj : new Date();
    const overDueDays = Math.floor(
      (today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    return {
      dueDate: dueDate.toISOString(),
      overDueDays: Math.max(overDueDays, 0)
    };
  }

  // ── Initialization ────────────────────────────────────────────────────────

  initForm(): void {
    this.initPmForm();
    this.initMechanicForm();
    this.initMaterialForm();
    this.jobSheetForm = this.fb.group({
      basic_info: this.fb.group({
        locationId: [null, Validators.required],
        jobSheetNumber: [{ value: '', disabled: false }],
        typeId: [null, Validators.required],
        vehicleId: [null, Validators.required],
        workshopType: [null, Validators.required],
        workshopVendorId: [null],
        vehicleInDate: [null, Validators.required],
        kmReading: [null, [Validators.required, Validators.min(0)]],
        addKmRun: [null, [Validators.min(0)]],
        expectedCompletionDate: [null, Validators.required],
        supervisorId: [null, Validators.required],
        tyreSupervisorId: [null],
        driverId: [null],
        driverCode: [null],
        driverName: [null],
        licenseNumber: [null],
        licenseValidTill: [null],
        totalTyres: [null],
        modelName: [null],
        tripSheetNumber: [null],
        tripSheetStatus: [null],
        lastJobSheetNo: [null],
        storeId: [null, Validators.required],
        remarks: [null],
      }),
      step_complaints: this.fb.group({
        driverComplaints: this.fb.array([])
      }),
      step_preventive: this.fb.group({
        preventiveMaintenances: this.fb.array([])
      }),
      step_material: this.fb.group({
        materials: this.fb.array([])
      }),
      step_document: this.fb.group({
        attachments: [[]]
      })
    });
  }

  initPmForm(): void {
    this.pmForm = this.fb.group({
      workGroupId: [null, Validators.required],
      workItemId: [null, Validators.required],
      remarks: [''],
      uniqueId: [null],
      audioUrl: [null],
      audioBlob: [null]
    });
  }

  initMechanicForm(): void {
    this.mechanicForm = this.fb.group({
      workSubGroupId: [null, Validators.required],
      mechanicId: [null, Validators.required]
    });
  }

  initMaterialForm(): void {
    this.materialForm = this.fb.group({
      workItemId: [null],
      itemGroupId: [null, Validators.required],
      itemGroupName: [''],
      itemSubGroupId: [{ value: null, disabled: true }, Validators.required],
      itemSubGroupName: [''],
      itemCode: [{ value: null, disabled: true }, Validators.required],
      itemName: [''],
      stockStatusId: [null],
      stockStatusName: ['Available (AVL)'],
      inventoryStatusId: [null, Validators.required],
      inventoryStatusName: [''],
      make: [{ value: '', disabled: true }],
      model: [{ value: '', disabled: true }],
      availableQty: [{ value: null, disabled: true }],
      totalValue: [{ value: 0, disabled: true }],
      singleValue: [{ value: 0, disabled: true }],
      approxTotalAmount: [{ value: 0, disabled: true }],
      requiredQty: [null, [Validators.required, Validators.min(1)]],
      approvedQty: [{ value: null, disabled: true }],
      issuedQty: [{ value: null, disabled: true }],
      consumedQty: [{ value: null, disabled: true }],
      pendingQty: [{ value: null, disabled: true }],
      returnedQty: [{ value: null, disabled: true }],
      toBeReturnedQty: [{ value: null, disabled: true }],
      uom: [''],
      uomId: [null],
      uomName: [{ value: '', disabled: true }],
      remarks: [''],
      approvalStatus: ['DRAFT']
    });
  }

  // ── FormArray Accessors ──────────────────────────────────────────────────

  get driverComplaints(): FormArray {
    return this.jobSheetForm.get('step_complaints.driverComplaints') as FormArray;
  }

  get preventiveMaintenances(): FormArray {
    return this.jobSheetForm.get('step_preventive.preventiveMaintenances') as FormArray;
  }

  get materials(): FormArray {
    return this.jobSheetForm.get('step_material.materials') as FormArray;
  }

  /**
   * Returns the FormGroup/FormArray for a given step index.
   * Primarily used for targeted validation calls.
   */
  getStep(stepIndex: number) {
    switch (stepIndex) {
      case 1: return this.jobSheetForm.get('basic_info');
      case 2: return this.jobSheetForm.get('step_complaints');
      case 4: return this.jobSheetForm.get('step_preventive');
      case 5: return this.jobSheetForm.get('step_material');
      case 7: return this.jobSheetForm.get('step_document');
      default: return null;
    }
  }

  // ── Step Validators ──────────────────────────────────────────────────────

  /**
   * Validates the given step. Shows a warning toast on failure.
   * Returns true if valid, false otherwise.
   */
  validateStep(stepIndex: number): boolean {
    switch (stepIndex) {
      case 1: return this.validateStep1();
      case 2: return this.validateStep2();
      case 4: return this.validateStep3();
      case 5: return this.validateStepMaterial();
      default: return true;
    }
  }

  validateStep1(): boolean {
    const step1Controls = [
      'basic_info.locationId',
      'basic_info.typeId',
      'basic_info.vehicleId',
      'basic_info.workshopType',
      'basic_info.workshopVendorId',
      'basic_info.vehicleInDate',
      'basic_info.kmReading',
      'basic_info.addKmRun',
      'basic_info.expectedCompletionDate',
      'basic_info.supervisorId',
      'basic_info.tyreSupervisorId',
      'basic_info.storeId'
    ];
    let isValid = true;
    step1Controls.forEach(ctrlName => {
      const ctrl = this.jobSheetForm.get(ctrlName);
      if (ctrl && ctrl.enabled && ctrl.invalid) {
        ctrl.markAsTouched();
        isValid = false;
      }
    });
    if (!isValid) {
      const fieldLabels: Record<string, string> = {
        locationId: 'Location',
        typeId: 'Type',
        vehicleId: 'Vehicle',
        workshopType: 'Workshop Type',
        workshopVendorId: 'Workshop Vendor',
        vehicleInDate: 'Vehicle In Date',
        kmReading: 'KM Reading',
        addKmRun: 'Add KM Run',
        expectedCompletionDate: 'Expected Completion Date',
        supervisorId: 'Supervisor',
        tyreSupervisorId: 'Tyre Supervisor',
        storeId: 'Store'
      };

      const invalidControls: string[] = [];
      step1Controls.forEach(ctrlName => {
        const ctrl = this.jobSheetForm.get(ctrlName);
        if (ctrl && ctrl.enabled && ctrl.invalid) {
          const shortName = ctrlName.replace('basic_info.', '');
          const label = fieldLabels[shortName] || shortName;
          invalidControls.push(this.t(`label.${shortName}`, label));
        }
      });

      const message = `${this.t('errorMessages.invalidFields', 'The following fields are invalid')}: ${invalidControls.join(', ')}`;
      this.utilityService.showWarn(message);
    }
    return isValid;
  }

  validateStep2(): boolean {
    const complaintsGroup = this.jobSheetForm.get('step_complaints');
    if (complaintsGroup && complaintsGroup.invalid) {
      complaintsGroup.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.pleaseFillRequiredFields', 'Please fill all required fields correctly.'));
      return false;
    }
    return true;
  }

  validateStep3(): boolean {
    const pmArray = this.preventiveMaintenances;
    if (pmArray.length === 0) return true;

    // const hasSelected = pmArray.controls.some(ctrl => ctrl.get('selected')?.value === true);
    // if (!hasSelected) {
    //   this.utilityService.showWarn(this.t('errorMessages.pmNoneSelected', 'Please select at least one preventive maintenance item to proceed.'));
    //   return false;
    // }
    if (pmArray.invalid) {
      pmArray.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.pleaseFillRequiredFields', 'Please fill all required fields correctly.'));
      return false;
    }
    return true;
  }

  validateStepMaterial(): boolean {
    const materialGroup = this.jobSheetForm.get('step_material');
    if (materialGroup && materialGroup.invalid) {
      materialGroup.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.pleaseFillRequiredFields', 'Please fill all required fields correctly.'));
      return false;
    }
    return true;
  }

  isFormValidUpToCurrentStep(): boolean {
    if (!this.jobSheetForm) return false;
    const step = this.currentStep();

    if (step >= 1) {
      const basicInfo = this.jobSheetForm.get('basic_info');
      if (basicInfo && basicInfo.invalid) {
        console.warn('isFormValidUpToCurrentStep: step 1 (basic_info) is invalid. Invalid controls:',
          Object.keys((basicInfo as FormGroup).controls).filter(key => (basicInfo as FormGroup).controls[key].invalid)
        );
        return false;
      }
    }
    if (step >= 2) {
      const stepComplaints = this.jobSheetForm.get('step_complaints');
      if (stepComplaints && stepComplaints.invalid) {
        console.warn('isFormValidUpToCurrentStep: step 2 (step_complaints) is invalid.');
        return false;
      }
    }
    if (step >= 4) {
      const pmArray = this.preventiveMaintenances;
      if (pmArray && pmArray.invalid) {
        console.warn('isFormValidUpToCurrentStep: step 4 (step_preventive) is invalid.');
        return false;
      }
    }
    if (step >= 5) {
      const materialGroup = this.jobSheetForm.get('step_material');
      if (materialGroup && materialGroup.invalid) {
        console.warn('isFormValidUpToCurrentStep: step 5 (step_material) is invalid.');
        return false;
      }
    }
    if (step >= 7) {
      const documentGroup = this.jobSheetForm.get('step_document');
      if (documentGroup && documentGroup.invalid) {
        console.warn('isFormValidUpToCurrentStep: step 7 (step_document) is invalid.');
        return false;
      }
    }
    return true;
  }

  // ── Form enable/disable ──────────────────────────────────────────────────

  setReadOnly(readOnly: boolean): void {
    this.isReadOnly.set(readOnly);
    if (!this.jobSheetForm) return;
    if (readOnly) {
      this.jobSheetForm.disable();
    } else {
      this.jobSheetForm.enable();
    }
  }

  // ── Km validators ────────────────────────────────────────────────────────

  updateCurrentKmValidators(): void {
    const currentKmCtrl = this.jobSheetForm.get('basic_info.kmReading');
    if (currentKmCtrl) {
      currentKmCtrl.setValidators([Validators.required, Validators.min(this.lastKm)]);
      currentKmCtrl.updateValueAndValidity();
    }
  }

  // ── Convenience selected PM getter ───────────────────────────────────────

  get selectedPreventiveMaintenances(): any[] {
    return (this.preventiveMaintenances?.controls || [])
      .map(ctrl => ctrl.value)
      .filter(val => !val.isRemoved);
  }

  // ── Sync Driver Complaints to Preventive Maintenance Work List ────────────
  syncDriverComplaintsToWorkList(
    workGroupOptions: { label: string; value: any }[] = [],
    workItemOptions: { label: string; value: any }[] = []
  ): { duplicateItems: { workItemName: string; workGroupName: string; coveredBy: 'preventive' | 'workList' }[] } {
    const alreadyCoveredItems: { workItemName: string; workGroupName: string; coveredBy: 'preventive' | 'workList' }[] = [];
    if (!this.driverComplaints || !this.preventiveMaintenances) {
      return { duplicateItems: alreadyCoveredItems };
    }

    // 1. Ensure workItemId is populated from workItemIds if missing on complaint controls
    this.driverComplaints.controls.forEach(ctrl => {
      const wiId = ctrl.get('workItemId')?.value;
      const wiIds = ctrl.get('workItemIds')?.value;
      if (!wiId && Array.isArray(wiIds) && wiIds.length > 0 && wiIds[0]) {
        ctrl.get('workItemId')?.setValue(wiIds[0], { emitEvent: false });
      }
    });

    // Get active complaint controls that have moveToWorkList === true & workItemId
    const activeComplaints = this.driverComplaints.controls.filter(
      ctrl => ctrl.get('moveToWorkList')?.value === true && !!ctrl.get('workItemId')?.value
    );
    const activeComplaintWorkItemIds = new Set(
      activeComplaints.map(ctrl => String((ctrl as FormGroup).get('workItemId')?.value))
    );

    // 2. Remove items from preventiveMaintenances that came from driver complaints but:
    //    a) are no longer marked moveToWorkList === true in driverComplaints, OR
    //    b) already exist as an active preventive schedule item (preventive schedule takes precedence)
    for (let i = this.preventiveMaintenances.length - 1; i >= 0; i--) {
      const pmCtrl = this.preventiveMaintenances.at(i) as FormGroup;
      const isComplaintItem = pmCtrl.get('isDriverComplaint')?.value === true ||
        pmCtrl.get('remarks')?.value === 'From Driver Complaint';
      const workItemId = pmCtrl.get('workItemId')?.value;
      if (isComplaintItem) {
        const hasPreventive = this.preventiveMaintenances.controls.some(
          c => !(c as FormGroup).get('isRemoved')?.value && (c as FormGroup).get('isPreventive')?.value === true && String((c as FormGroup).get('workItemId')?.value) === String(workItemId)
        );
        if (!activeComplaintWorkItemIds.has(String(workItemId)) || hasPreventive) {
          this.preventiveMaintenances.removeAt(i, { emitEvent: false });
        }
      }
    }

    // 3. Process active complaints with moveToWorkList === true
    activeComplaints.forEach(ctrl => {
      const complaintGroup = ctrl as FormGroup;
      const workItemId = complaintGroup.get('workItemId')?.value;
      if (!workItemId) return;

      // Check if this work item exists as an active preventive schedule item
      const preventiveItem = this.preventiveMaintenances.controls.find(
        pmCtrl => !(pmCtrl as FormGroup).get('isRemoved')?.value && (pmCtrl as FormGroup).get('isPreventive')?.value === true && String((pmCtrl as FormGroup).get('workItemId')?.value) === String(workItemId)
      );

      if (preventiveItem) {
        const workGroupName = (preventiveItem as FormGroup).get('workGroupName')?.value || complaintGroup.get('workGroupName')?.value || '';
        const workItemName = (preventiveItem as FormGroup).get('workItemName')?.value || complaintGroup.get('workItemName')?.value || workItemId;
        const alreadyAdded = alreadyCoveredItems.some(item => item.workItemName === workItemName);
        if (!alreadyAdded) {
          alreadyCoveredItems.push({ workItemName, workGroupName, coveredBy: 'preventive' });
        }
      } else {
        // Ensure complaint control has a stable uniqueId
        let complaintUniqueId = complaintGroup.get('uniqueId')?.value;
        if (!complaintUniqueId) {
          complaintUniqueId = complaintGroup.get('id')?.value || ('complaint_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 9));
          if (!complaintGroup.contains('uniqueId')) {
            complaintGroup.addControl('uniqueId', this.fb.control(complaintUniqueId));
          } else {
            complaintGroup.get('uniqueId')?.setValue(complaintUniqueId, { emitEvent: false });
          }
        }

        // Check if already in preventiveMaintenances
        const existingPmCtrl = this.preventiveMaintenances.controls.find(
          pmCtrl => !(pmCtrl as FormGroup).get('isRemoved')?.value && String((pmCtrl as FormGroup).get('workItemId')?.value) === String(workItemId)
        );

        if (!existingPmCtrl) {
          const workGroupId = complaintGroup.get('workGroupId')?.value;
          const workGroupOpt = workGroupOptions.find(o => o.value === workGroupId);
          const workItemOpt = workItemOptions.find(o => o.value === workItemId);
          const sched = this.findScheduleDetail(workItemId);

          const pmGroup = this.fb.group({
            id: [null as string | null],
            lineNo: [this.preventiveMaintenances.length + 1],
            selected: [false],
            additional: [true],
            isPreventive: [false],
            isRemoved: [false],
            isDriverComplaint: [true],
            complaintId: [complaintGroup.get('id')?.value || null],
            scheduleDetailId: [sched?.id || null],
            workGroupId: [workGroupId, Validators.required],
            workItemId: [workItemId, Validators.required],
            lastJobDate: [null as string | null],
            lastJobKmRun: [null as number | null],
            lastJobSheetNumber: [null as string | null],
            dueKm: [null as number | null],
            dueDate: [null as string | null],
            overdueKm: [null as number | null],
            overdueDays: [null as number | null],
            remarks: ['From Driver Complaint'],
            reason: [null as string | null],
            workGroupName: [complaintGroup.get('workGroupName')?.value || workGroupOpt?.label || ''],
            workItemName: [complaintGroup.get('workItemName')?.value || workItemOpt?.label || ''],
            everyRunKm: [sched?.everyRunKm || null],
            periodDays: [sched?.periodDays || null],
            mandatory: [sched?.mandatory || false],
            uniqueId: [complaintUniqueId],
            audioUrl: [complaintGroup.get('audioUrl')?.value || null],
            audioBlob: [complaintGroup.get('audioBlob')?.value || null],
            mechanics: new FormArray<any>([])
          });

          this.preventiveMaintenances.push(pmGroup);
        } else {
          // If already in PMs, ensure isDriverComplaint is true and complaintId is linked
          const existingPmGroup = existingPmCtrl as FormGroup;
          if (existingPmGroup.get('isDriverComplaint')?.value !== true) {
            if (!existingPmGroup.contains('isDriverComplaint')) {
              existingPmGroup.addControl('isDriverComplaint', this.fb.control(true));
            } else {
              existingPmGroup.get('isDriverComplaint')?.setValue(true, { emitEvent: false });
            }
          }
          if (complaintGroup.get('id')?.value && !existingPmGroup.get('complaintId')?.value) {
            if (!existingPmGroup.contains('complaintId')) {
              existingPmGroup.addControl('complaintId', this.fb.control(complaintGroup.get('id')?.value));
            } else {
              existingPmGroup.get('complaintId')?.setValue(complaintGroup.get('id')?.value, { emitEvent: false });
            }
          }
          if (complaintUniqueId && !existingPmGroup.get('uniqueId')?.value) {
            existingPmGroup.get('uniqueId')?.setValue(complaintUniqueId, { emitEvent: false });
          }
        }
      }
    });

    // 4. Update line numbers of all active items
    let activeLineNo = 1;
    this.preventiveMaintenances.controls.forEach(ctrl => {
      if (!ctrl.get('isRemoved')?.value) {
        ctrl.get('lineNo')?.setValue(activeLineNo++, { emitEvent: false });
      }
    });
    this.preventiveMaintenances.updateValueAndValidity();

    return { duplicateItems: alreadyCoveredItems };
  }
}
