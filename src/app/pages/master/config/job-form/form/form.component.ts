import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule, FormBuilder, Validators, ReactiveFormsModule, FormGroup, FormArray, FormControl } from '@angular/forms';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { Router } from '@angular/router';
import { CheckboxModule } from 'primeng/checkbox';
import { TabViewModule } from 'primeng/tabview';
import { ConfigService } from '../../config.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-form',
  standalone: true,
  imports: [CommonModule, DialogModule, DropdownModule, ButtonModule, InputTextModule, FormsModule, ReactiveFormsModule, CheckboxModule, TabViewModule, LazyDropdownComponent],
  templateUrl: './form.component.html',
  styleUrl: './form.component.scss'
})
export class FormComponent implements OnInit {
  jobForm!: FormGroup;
  private fb = inject(FormBuilder);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  constructor() {
    this.jobForm = this.fb.group({
      jobLocation: [null],
      jobNameId: [null, Validators.required],
      jobType: [null, Validators.required],
      purposeId: [null],
      descriptions: [''],
      sequence: [1],
      timeDuration: [0],
      mandatory: [true],
      resources: [false],
      equipments: [false],
      materials: [false],
      instructions: [false],
      jobEquipment: this.fb.array([]),
      jobResources: this.fb.array([]),
      materialIssues: this.fb.array([]),
      jobInstruction: this.fb.array([])
    });
    // Set conditional validator for jobLocation
    this.jobForm.get('jobType')?.valueChanges.subscribe((jobType) => {
      const jobLocationControl = this.jobForm.get('jobLocation');
      if (jobType === 'NON_TRANSPORT') {
        jobLocationControl?.setValidators([Validators.required]);
      } else {
        jobLocationControl?.clearValidators();
      }
      jobLocationControl?.updateValueAndValidity();
    });
  }

  viewOnly = false;
  viewMode: 'list' | 'tabs' = 'tabs'; // Toggle between list and tabs view

  get resourceTypeOptions() {
    return [
      { label: this.t('label.base', 'BASE'), value: 'BASE' },
      { label: this.t('label.incremental', 'INCREMENTAL'), value: 'INCREMENTAL' }
    ];
  }

  get jobTypeOptions() {
    return [
      { label: this.t('label.transport', 'TRANSPORT'), value: 'TRANSPORT' },
      { label: this.t('label.nonTransport', 'NON_TRANSPORT'), value: 'NON_TRANSPORT' }
    ];
  }

  get jobLocationOptions() {
    return [
      { label: this.t('label.branch', 'Branch'), value: 'Branch' },
      { label: this.t('label.delivery', 'Delivery'), value: 'Delivery' },
      { label: this.t('label.hub', 'Hub'), value: 'Hub' },
      { label: this.t('label.pickup', 'Pickup'), value: 'Pickup' }
    ];
  }

  get submitButtonLabel(): string {
    return this.addEditType === 'Update' ? this.t('buttons.update', 'Update') : this.t('buttons.save', 'Save');
  }

  get submitAndExitButtonLabel(): string {
    return this.addEditType === 'Update' ? this.t('buttons.updateAndExit', 'Update & Exit') : this.t('buttons.saveAndExit', 'Save & Exit');
  }

  // Per-row selectedOptionData for lazy dropdowns (index-aligned with FormArray).
  // Typed with `| undefined` so array index access includes undefined, allowing safe `?.` in templates.
  resourceRowOptions: Array<{ role?: any; uom?: any } | undefined> = [];
  equipmentRowOptions: Array<{ equipment?: any; location?: any } | undefined> = [];
  materialRowOptions: Array<{ buildingConfig?: any; article?: any; item?: any } | undefined> = [];
  instructionRowOptions: Array<{ instruction?: any } | undefined> = [];

  // UOM response transform: API returns [{options: ['kg','g',...]}], flatten for lazy dropdown
  readonly uomResponseTransform = (res: any): any[] =>
    (res?.data?.data || []).flatMap((item: any) =>
      (item.options || []).map((option: string) => ({ label: option, value: option }))
    );

  // Static payloads for tab row lazy dropdowns
  readonly lazyPayloads = {
    role: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
    uom: {
      filters: { type: { codeValue: 'Weight' } },
      select: { id: true, typeId: true, description: true, type: { select: { codeType: true, id: true } }, options: true },
      sortBy: 'options', sortOrder: 'asc'
    },
    equipment: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true }, filters: { itemType: { codeValue: 'Equipment' } } },
    location: { limit: 25, page: 1, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeType: true, codeValue: true }, filters: { codeType: 'EquipmentUseLocation' } },
    buildingConfig: { limit: 25, page: 1, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeType: true, codeValue: true }, filters: { codeType: 'Building Configuration' } },
    article: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
    instruction: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, name: true, nameCode: true, description: true } }
  } as const;

  // Item payload is dynamic (filtered by purpose), updated in onPurposeOptionSelect / onPurposeChange
  itemLazyPayload: any = { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, uom: true } };

  // Static payloads for root-level lazy dropdowns
  readonly quickCodeLazyPayload = {
    limit: 25, page: 1, sortBy: 'codeValue', sortOrder: 'asc',
    select: { id: true, codeType: true, codeValue: true },
    filters: { codeType: 'JobMaster' }
  };
  readonly purposeLazyPayload = {
    limit: 25, page: 1, sortBy: 'codeValue', sortOrder: 'asc',
    select: { id: true, codeType: true, codeValue: true },
    filters: { codeType: 'ItemPurpose' }
  };

  // selectedOptionData for root-level lazy dropdowns (edit/view prefill)
  jobNameSelectedOption: any = null;
  purposeSelectedOption: any = null;

  get jobEquipment(): FormArray {
    return this.jobForm.get('jobEquipment') as FormArray;
  }

  get jobResources(): FormArray {
    return this.jobForm.get('jobResources') as FormArray;
  }

  get materialIssues(): FormArray {
    return this.jobForm.get('materialIssues') as FormArray;
  }

  get jobInstruction(): FormArray {
    return this.jobForm.get('jobInstruction') as FormArray;
  }

  initialState: any;
  errorMessage: string = '';
  isMobile = false;
  jobId: string = '';
  addEditType: 'Save' | 'Update' = 'Save';
  processLevelOptions: any[] = [];
  selectedPurpose: any = null;
  materialField: { label: string, type: string, key: string } = { label: '', type: '', key: '' };

  private utilityService = inject(UtilityService);
  private router = inject(Router);
  private configService = inject(ConfigService);
  parameterKeyMap: any = {
    'Cleaning': 'buildingConfigurationId',
    'Packing': 'articleId'
  };

  parameterKeys: any = ['buildingConfigurationId', 'articleId'];

  // Toggle between list and tabs view
  toggleViewMode() {
    this.viewMode = this.viewMode === 'list' ? 'tabs' : 'list';
  }

  // Check if any detail section is enabled
  get hasDetailSections(): boolean {
    return this.jobForm.get('equipments')?.value === true ||
      this.jobForm.get('resources')?.value === true ||
      this.jobForm.get('materials')?.value === true ||
      this.jobForm.get('instructions')?.value === true;
  }

  toggleCheckbox(controlName: string): void {
    const control = this.jobForm.get(controlName);
    if (control) {
      control.setValue(!control.value);
    }
  }

  // ── Purpose ────────────────────────────────────────────────────────────────
  /** Called when user picks a purpose from the lazy dropdown. */
  onPurposeOptionSelect(option: any) {
    this.purposeSelectedOption = option;
    if (option) {
      this.selectedPurpose = { label: option.codeValue, value: option.id };
    } else {
      this.selectedPurpose = null;
    }
    this.refreshMaterialField();
    this.updateItemLazyPayload();
  }

  onPurposeChange(value?: any) {
    // Called by loadProcessLevelOptions callback after options load; selectedPurpose may already be
    // set from onPurposeOptionSelect (user interaction) or from ngOnInit prefill.
    if (!this.selectedPurpose && value) {
      if (this.purposeSelectedOption?.id === value) {
        this.selectedPurpose = { label: this.purposeSelectedOption.codeValue, value: this.purposeSelectedOption.id };
      }
    }
    this.refreshMaterialField();
    this.updateItemLazyPayload();
  }

  /** Resolves materialField from processLevelOptions based on selectedPurpose. */
  private refreshMaterialField() {
    this.materialField = { label: '', type: '', key: '' };
    const selectedPurposeLevel = this.processLevelOptions.find(
      (p: any) => p?.parameterName === this.selectedPurpose?.label
    );
    if (selectedPurposeLevel) {
      this.materialField = {
        label: selectedPurposeLevel.parameterValue,
        type: selectedPurposeLevel.parameterName,
        key: this.parameterKeyMap[selectedPurposeLevel.parameterName]
      };
    }
  }

  /** Updates itemLazyPayload based on the current selectedPurpose. */
  private updateItemLazyPayload() {
    if (this.selectedPurpose?.label) {
      this.itemLazyPayload = {
        limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc',
        select: { id: true, nameCode: true, uom: true },
        filters: { purpose: { codeValue: this.selectedPurpose.label } }
      };
    } else {
      this.itemLazyPayload = { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, uom: true } };
    }
  }

  // ── Instruction row ────────────────────────────────────────────────────────
  onInstructionSelect(option: any, index: number) {
    if (option) {
      const descriptionControl = (this.jobInstruction.at(index) as FormGroup).get('description') as FormControl;
      descriptionControl.setValue(option.description || '');
      this.instructionRowOptions[index] = { ...this.instructionRowOptions[index], instruction: option };
    }
  }

  // ── Item row ───────────────────────────────────────────────────────────────
  onItemSelect(option: any, index: number) {
    if (option) {
      const uomControl = (this.materialIssues.at(index) as FormGroup).get('uom') as FormControl;
      uomControl.setValue(option.uom || '');
      this.materialRowOptions[index] = { ...this.materialRowOptions[index], item: option };
    }
  }

  loadProcessLevelOptions(searchTerm: string = '') {
    const payload: any = {
      limit: 25,
      page: 1,
      sortBy: 'module.nameCode', sortOrder: 'asc',
      select: { id: true, parameterName: true, parameterValue: true, module: true, subModule: true },
      filters: { 'module.nameCode': 'Job Master', 'subModule.nameCode': 'Create JobMaster' }
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.configService.getProcessLevel(payload)
      .subscribe((response: any) => {
        this.processLevelOptions = response?.data?.data || [];
        this.onPurposeChange(this.jobForm.get('purposeId')?.value);
      }, (error: any) => {
        this.processLevelOptions = this.processLevelOptions || [];
      });
  }

  ngOnInit(): void {
    this.checkMobile();
    window.addEventListener('resize', this.checkMobile.bind(this));
    if (window.history.state && window.history.state.row) {
      this.addEditType = 'Update';
    } else {
      this.addEditType = 'Save';
    }
    this.loadProcessLevelOptions();
    const state = window.history.state;
    if (state && state.viewOnly) {
      this.viewOnly = true;
    }
    if (state && state.row) {
      this.initialState = JSON.parse(JSON.stringify(state.row));
      this.jobId = state.row.id || '';
      // Set selectedOptionData for root-level lazy dropdowns
      this.jobNameSelectedOption = state.row.jobNameId && state.row.jobName
        ? { id: state.row.jobNameId, codeValue: state.row.jobName?.codeValue ?? '' }
        : null;
      this.purposeSelectedOption = state.row.purposeId && state.row.purpose
        ? state.row.purpose
        : null;
      if (this.purposeSelectedOption) {
        this.selectedPurpose = { label: this.purposeSelectedOption.codeValue, value: this.purposeSelectedOption.id };
      }

      setTimeout(() => {
        this.jobForm.patchValue({
          jobNameId: state.row.jobNameId || null,
          purposeId: state.row.purposeId || null,
          descriptions: state.row.descriptions || '',
          timeDuration: state.row.timeDuration || 0,
          jobType: state.row.jobType || null,
          jobLocation: state.row.jobLocation || null,
          instructions: state.row.instructions || false,
          sequence: state.row.sequence || 1,
          mandatory: state.row.mandatory || false,
          resources: state.row.resources || false,
          equipments: state.row.equipments || false,
          materials: state.row.materials || false,
        });

        if (this.initialState.jobEquipment && Array.isArray(this.initialState.jobEquipment)) {
          this.initialState.jobEquipment.forEach((row: any) => {
            this.jobEquipment.push(this.fb.group({
              equipmentId: [row.equipmentId, Validators.required],
              locationId: [row.locationId || null, Validators.required],
              quantity: [row.quantity || 0, [Validators.required]],
              remark: [row.remark || '']
            }));
            this.equipmentRowOptions.push({
              equipment: row.equipmentId ? { nameCode: row.equipment?.nameCode ?? '', id: row.equipmentId } : null,
              location: row.locationId ? { codeValue: row.location?.codeValue ?? '', id: row.locationId } : null
            });
          });
        }

        if (this.initialState.jobResources && Array.isArray(this.initialState.jobResources)) {
          this.initialState.jobResources.forEach((row: any) => {
            this.jobResources.push(this.fb.group({
              resourceType: [row.resourceType, Validators.required],
              roleId: [row.roleId, Validators.required],
              baseUom: [row.baseUom, Validators.required],
              baseQty: [row.baseQty, [Validators.required]],
              qty: [row.qty, [Validators.required]],
              remark: [row.remark || '']
            }));
            this.resourceRowOptions.push({
              role: row.roleId ? { nameCode: row.role?.nameCode ?? '', id: row.roleId } : null,
              uom: row.baseUom ? { label: row.baseUom, value: row.baseUom } : null
            });
          });
        }

        if (this.initialState.materialIssues && Array.isArray(this.initialState.materialIssues)) {
          this.initialState.materialIssues.forEach((row: any) => {
            this.materialIssues.push(this.fb.group({
              itemId: [row.itemId, Validators.required],
              articleId: [row.articleId],
              buildingConfigurationId: [row.buildingConfigurationId],
              uom: [row.uom, Validators.required],
              quantity: [row.quantity, [Validators.required]],
            }));
            this.materialRowOptions.push({
              item: row.itemId ? { nameCode: row.item?.nameCode ?? '', id: row.itemId } : null,
              article: row.articleId ? { nameCode: row.article?.nameCode ?? '', id: row.articleId } : null,
              buildingConfig: row.buildingConfigurationId ? { codeValue: row.buildingConfiguration?.codeValue ?? '', id: row.buildingConfigurationId } : null
            });
          });
        }

        if (this.initialState.jobInstruction && Array.isArray(this.initialState.jobInstruction)) {
          this.initialState.jobInstruction.forEach((row: any) => {
            this.jobInstruction.push(this.fb.group({
              instructionId: [row.instructionId, Validators.required],
              description: [row.description, Validators.required]
            }));
            this.instructionRowOptions.push({
              instruction: row.instructionId ? { nameCode: row.instruction?.nameCode ?? '', id: row.instructionId } : null
            });
          });
        }

        if (this.viewOnly) {
          this.jobForm.disable({ emitEvent: false });
        }
      }, 0);
    }
  }

  resetForm() {
    if (this.initialState) {
      this.jobForm.patchValue({
        jobNameId: this.initialState.jobNameId || null,
        purposeId: this.initialState.purposeId || null,
        descriptions: this.initialState.descriptions || '',
        timeDuration: this.initialState.timeDuration || 0,
        jobType: this.initialState.jobType || null,
        jobLocation: this.initialState.jobLocation || null,
        instructions: this.initialState.instructions || false,
        sequence: this.initialState.sequence || 1,
        mandatory: this.initialState.mandatory || false,
        resources: this.initialState.resources || false,
        equipments: this.initialState.equipments || false,
        materials: this.initialState.materials || false,
      });
      // Restore root-level lazy dropdown selected options
      this.jobNameSelectedOption = this.initialState.jobNameId && this.initialState.jobName
        ? { id: this.initialState.jobNameId, codeValue: this.initialState.jobName?.codeValue ?? '' }
        : null;
      this.purposeSelectedOption = this.initialState.purpose ?? null;
      this.selectedPurpose = this.purposeSelectedOption
        ? { label: this.purposeSelectedOption.codeValue, value: this.purposeSelectedOption.id }
        : null;
      this.updateItemLazyPayload();
    }
  }

  checkMobile() {
    this.isMobile = window.innerWidth <= 965;
  }

  addEquipmentRow() {
    this.jobEquipment.push(
      this.fb.group({
        equipmentId: [null, Validators.required],
        locationId: [null, Validators.required],
        quantity: [0, [Validators.required]],
        remark: ['']
      })
    );
    this.equipmentRowOptions.push({ equipment: null, location: null });
  }

  removeEquipmentRow(index: number) {
    this.jobEquipment.removeAt(index);
    this.equipmentRowOptions.splice(index, 1);
  }


  addResourceRow() {
    this.jobResources.push(
      this.fb.group({
        resourceType: [null, Validators.required],
        roleId: [null, Validators.required],
        baseUom: [null, Validators.required],
        baseQty: [0, [Validators.required]],
        qty: [0, [Validators.required]],
        remark: ['']
      })
    );
    this.resourceRowOptions.push({ role: null, uom: null });
  }

  removeResourceRow(index: number) {
    this.jobResources.removeAt(index);
    this.resourceRowOptions.splice(index, 1);
  }

  isSubmitDisabled(): boolean {
    return this.jobForm.invalid;
  }

  addMaterialIssueRow() {
    this.materialIssues.push(
      this.fb.group({
        itemId: [null, Validators.required],
        articleId: [null],
        buildingConfigurationId: [null],
        uom: [null, Validators.required],
        quantity: [0, [Validators.required]],
      })
    );
    this.materialRowOptions.push({ item: null, article: null, buildingConfig: null });
  }

  removeMaterialIssueRow(index: number) {
    this.materialIssues.removeAt(index);
    this.materialRowOptions.splice(index, 1);
  }

  addInstructionRow() {
    this.jobInstruction.push(
      this.fb.group({
        instructionId: [null, Validators.required],
        description: ['', Validators.required]
      })
    );
    this.instructionRowOptions.push({ instruction: null });
  }

  removeInstructionRow(index: number) {
    this.jobInstruction.removeAt(index);
    this.instructionRowOptions.splice(index, 1);
  }


  saveJob(reload: boolean = false) {
    const jobNameId = this.jobForm.get('jobNameId')?.value;
    const purposeId = this.jobForm.get('purposeId')?.value;
    const descriptions = this.jobForm.get('descriptions')?.value;
    const timeDuration = this.jobForm.get('timeDuration')?.value;
    const instructions = this.jobForm.get('instructions')?.value;
    const sequence = this.jobForm.get('sequence')?.value;
    const mandatory = this.jobForm.get('mandatory')?.value;
    const jobType = this.jobForm.get('jobType')?.value;
    const jobLocation = this.jobForm.get('jobLocation')?.value;
    const resources = this.jobForm.get('resources')?.value;
    const equipments = this.jobForm.get('equipments')?.value;
    const materials = this.jobForm.get('materials')?.value;
    const jobEquipment = this.jobEquipment.value;
    const jobResources = this.jobResources.value;
    const materialIssues = this.materialIssues.value;
    const jobInstruction = this.jobInstruction.value;

    if (!jobNameId) {
      this.errorMessage = this.t('errorMessages.allFieldsRequired', 'All fields are required.');
      return;
    }
    materialIssues.forEach((material: any) => {
      Object.keys(material).forEach((key) => {
        if (this.parameterKeys.includes(key) && key !== this.materialField.key) {
          delete material[key];
        }
      });
    });
    const id = window?.history?.state?.row?.id;
    const payload = {
      jobNameId: jobNameId,
      purposeId: purposeId,
      descriptions: descriptions,
      timeDuration: timeDuration,
      jobType: jobType,
      jobLocation: jobLocation,
      instructions: instructions,
      sequence: sequence,
      mandatory: mandatory,
      resources: resources,
      equipments: equipments,
      materials: materials,
      jobEquipment: jobEquipment,
      jobResources: jobResources,
      materialIssues: materialIssues,
      jobInstruction: jobInstruction
    };
    if (id) {
      this.configService.updateJobMaster(id, payload).subscribe({
        next: (response: any) => {
          this.utilityService.showSuccess(response?.message || this.t('common.jobUpdated', 'Job updated successfully.'));
          if (!reload) {
            this.clearForm();
          } else {
            this.router.navigate(['/master/config/job-form']);
          }
        },
        error: (err) => {
          this.errorMessage = err?.error?.message || this.t('errorMessages.failedToUpdateJob', 'Failed to update job.');
        }
      });
    } else {
      this.configService.addJobMaster(payload).subscribe({
        next: (response: any) => {
          this.utilityService.showSuccess(response?.message || this.t('common.jobAdded', 'Job added successfully.'));
          if (!reload) {
            this.clearForm();
          } else {
            this.router.navigate(['/master/config/job-form']);
          }
        },
        error: (err) => {
          this.errorMessage = err?.error?.message || this.t('errorMessages.failedToAddJob', 'Failed to add job.');
        }
      });
    }

  }

  clearForm() {
    this.jobForm.reset({
      jobLocation: null,
      jobNameId: null,
      jobType: null,
      purposeId: null,
      descriptions: '',
      sequence: 1,
      timeDuration: 0,
      mandatory: true,
      resources: false,
      equipments: false,
      materials: false,
      instructions: false,
    });
    while (this.jobEquipment.length > 0) this.jobEquipment.removeAt(0);
    while (this.jobResources.length > 0) this.jobResources.removeAt(0);
    while (this.materialIssues.length > 0) this.materialIssues.removeAt(0);
    while (this.jobInstruction.length > 0) this.jobInstruction.removeAt(0);
    // Reset per-row options arrays and root-level selectedOptionData
    this.equipmentRowOptions = [];
    this.resourceRowOptions = [];
    this.materialRowOptions = [];
    this.instructionRowOptions = [];
    this.jobNameSelectedOption = null;
    this.purposeSelectedOption = null;
    this.selectedPurpose = null;
    this.itemLazyPayload = { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, uom: true } };
    this.addEditType = 'Save';
    this.jobId = '';
    this.initialState = null;
    this.errorMessage = '';
  }

  cancelEdit() {
    this.router.navigate(['/master/config/job-form']);
  }
}
