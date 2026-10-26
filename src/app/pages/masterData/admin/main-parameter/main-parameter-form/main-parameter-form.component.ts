import { Component, OnInit, OnDestroy, ViewEncapsulation, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { RadioButtonModule } from 'primeng/radiobutton';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import {
  QUICK_CODE_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  STATE_ENDPOINTS,
  SERVICE_ENDPOINTS,
  SUB_SERVICE_ENDPOINTS
} from '@/apiEndPoint';
import { MainParameterService } from '../services/main-parameter.service';
import { MainParameterPayload } from '../models/main-parameter.model';

@Component({
  selector: 'app-main-parameter-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    InputNumberModule,
    ButtonModule,
    RadioButtonModule,
    CheckboxModule,
    DatePickerModule,
    TooltipModule,
    ConfirmDialogModule,
    LazyDropdownComponent
  ],
  providers: [ConfirmationService],
  templateUrl: './main-parameter-form.component.html',
  styleUrl: './main-parameter-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class MainParameterFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly mainParameterService = inject(MainParameterService);
  private readonly utilityService = inject(UtilityService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly navigationInfo: any;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo = nav?.extras?.info;
  }

  form!: FormGroup;
  isAddMode = true;
  viewOnly = false;
  recordId: string | null = null;
  moduleName = '';
  componentName = '';
  returnUrl = '/masterData/admin/main-parameter';
  isPopulating = false;
  isSaving = false;
  isDeleting = false;
  isExiting = false;

  // Endpoint constants for lookups
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
  readonly serviceEndpoint = SERVICE_ENDPOINTS.GET_ALL;
  readonly subServiceEndpoint = SUB_SERVICE_ENDPOINTS.GET_ALL;

  // Base payload filters for Quick Code fields
  readonly mainParameterPayload = {
    filters: { codeType: 'MainParameter' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly parameterTypePayload = {
    filters: { codeType: 'ParameterType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly domainPayload = {
    filters: { codeType: 'DomainType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly apiSourcePayload = {
    filters: { codeType: 'APISource' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly responseTypePayload = {
    filters: { codeType: 'ResponseType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly servicePayload = {
    include: { serviceName: true },
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  get subServicePayload(): any {
    const serviceId = this.form?.get('serviceId')?.value;
    return {
      filters: serviceId ? { serviceMasterId: serviceId } : {},
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  serviceResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    return Array.isArray(list)
      ? list.map((item: any) => ({
          ...item,
          displayName: item.serviceName?.codeValue || item.serviceName?.nameCode || item.nameCode || ''
        }))
      : [];
  };

  readonly sourcePayload = {
    filters: { codeType: 'Source' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly overallGroupingValuePayload = {
    filters: { codeType: 'GroupType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly specialCommodityValuePayload = {
    filters: { codeType: 'SpecialCommoditymark' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly productCategoryPayload = {
    filters: { codeType: 'Product Category' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly countryPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  get statePayload(): any {
    const countryId = this.form?.get('country')?.value;
    return {
      filters: countryId ? { countryId } : {},
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  // Option data for lazy dropdowns during edit/view
  selectedMainParameterData: any = null;
  selectedParameterTypeData: any = null;
  selectedDomainData: any = null;
  selectedCountryData: any = null;
  selectedStateData: any = null;
  selectedApiSourceData: any = null;
  selectedResponseTypeData: any = null;
  newResponseOptionControl = new FormControl('');
  selectedServiceData: any = null;
  selectedSubServiceData: any = null;
  selectedSourceData: any = null;
  selectedOverallGroupingData: any = null;
  selectedSpecialCommodityData: any = null;
  selectedProductCategoryData: any = null;

  private initialLoadedData: any = null;

  get canDelete(): boolean {
    return false;
  }

  ngOnInit(): void {
    this.initForm();
    this.resolveNavigationState();
  }

  private initForm(): void {
    this.form = this.fb.group({
      parameterCode: [{ value: null, disabled: true }],
      mainParameterId: [null, Validators.required],
      subParameter: ['', Validators.required],
      weightage: [null, [Validators.min(0), Validators.max(100)]],
      parameterTypeId: [null, Validators.required],
      parameterAssessment: [''],
      lastDateAmendment: [null],
      hintForParameter: [''],
      domainId: [null],
      country: [null],
      state: [null],
      mandatory: [true, Validators.required],
      apiSourceId: [null],
      apiUrl: [''],
      responseTypeId: [null],
      responseOptions: [[]],
      serviceId: [null],
      subServiceId: [null],
      auditTaskApplicable: [false, Validators.required],
      dataAnalysisApplicable: [false, Validators.required],
      complianceAmendments: [false, Validators.required],
      sourceId: [null],
      overallGroupingValueId: [null],
      transport: [true, Validators.required],
      warehouse: [true, Validators.required],
      accessDataFromApi: [false, Validators.required],
      questions: [''],
      standardMandatory: [false, Validators.required],
      specialCommodityValueId: [null],
      productCategoryId: [null],
      isActive: [false]
    });
  }

  extractNavigationState(): void {
    this.resolveNavigationState();
  }

  private resolveNavigationState(): void {
    const queryParams = this.route.snapshot.queryParams;
    const targetId = queryParams['id'];
    const initialValue = this.navigationInfo?.initialValue;

    if (this.navigationInfo?.returnUrl) {
      this.returnUrl = this.navigationInfo.returnUrl;
    }

    this.moduleName = queryParams['moduleName'] || '';
    this.componentName = queryParams['componentName'] || '';

    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    const canWrite = permissions.includes('write') || permissions.includes('create') || permissions.includes('update');
    this.viewOnly = Boolean(this.navigationInfo?.viewOnly || queryParams['viewOnly'] === 'true') || !canWrite;

    if (targetId) {
      this.recordId = targetId;
      this.isAddMode = false;
      if (initialValue?.id) {
        this.populateForm(initialValue);
      }
      this.loadDetail(targetId);
    } else {
      this.isAddMode = true;
      this.recordId = null;
    }

    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
      this.newResponseOptionControl.disable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  private loadDetail(id: string): void {
    this.mainParameterService
      .getMainParameterDetail(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const detail = res?.data?.data || res?.data;
          if (detail) {
            this.populateForm(detail);
          }
        }
      });
  }

  private populateForm(data: any): void {
    if (!data) return;
    this.initialLoadedData = { ...data };
    this.isPopulating = true;

    try {
      this.selectedMainParameterData = data.mainParameter;
      this.selectedParameterTypeData = data.parameterType;
      this.selectedDomainData = data.domain;
      this.selectedCountryData = data.country;
      this.selectedStateData = data.state;
      this.selectedApiSourceData = data.apiSource;
      this.selectedResponseTypeData = data.responseType;
      this.selectedServiceData = data.service;
      this.selectedSubServiceData = data.subService;
      this.selectedSourceData = data.source;
      this.selectedOverallGroupingData = data.overallGroupingValue;
      this.selectedSpecialCommodityData = data.specialCommodityValue;
      this.selectedProductCategoryData = data.productCategory;

      const countryId = data.country?.id ?? data.country;
      const stateId = data.state?.id ?? data.state;

      this.form.patchValue(
        {
          parameterCode: data.parameterCode,
          mainParameterId: data.mainParameterId,
          subParameter: data.subParameter,
          weightage: data.weightage,
          parameterTypeId: data.parameterTypeId,
          parameterAssessment: data.parameterAssessment,
          lastDateAmendment: data.lastDateAmendment ? new Date(data.lastDateAmendment) : null,
          hintForParameter: data.hintForParameter,
          domainId: data.domainId,
          country: countryId,
          state: stateId,
          mandatory: Boolean(data.mandatory),
          apiSourceId: data.apiSourceId,
          apiUrl: data.apiUrl,
          responseTypeId: data.responseTypeId,
          responseOptions: data.responseOptions || [],
          serviceId: data.serviceId,
          subServiceId: data.subServiceId,
          auditTaskApplicable: Boolean(data.auditTaskApplicable),
          dataAnalysisApplicable: Boolean(data.dataAnalysisApplicable),
          complianceAmendments: Boolean(data.complianceAmendments),
          sourceId: data.sourceId,
          overallGroupingValueId: data.overallGroupingValueId,
          transport: Boolean(data.transport),
          warehouse: Boolean(data.warehouse),
          accessDataFromApi: Boolean(data.accessDataFromApi),
          questions: data.questions,
          standardMandatory: Boolean(data.standardMandatory),
          specialCommodityValueId: data.specialCommodityValueId,
          productCategoryId: data.productCategoryId,
          isActive: Boolean(data.isActive)
        },
        { emitEvent: false }
      );

      if (this.viewOnly) {
        this.form.disable({ emitEvent: false });
        this.newResponseOptionControl.disable({ emitEvent: false });
      }
    } finally {
      this.isPopulating = false;
    }

    this.cdr.markForCheck();
  }

  private buildPayload(): MainParameterPayload {
    const raw = this.form.getRawValue();

    const payload: MainParameterPayload = {
      mainParameterId: raw.mainParameterId,
      subParameter: raw.subParameter ? raw.subParameter.trim() : '',
      weightage: raw.weightage != null ? raw.weightage : undefined,
      parameterTypeId: raw.parameterTypeId,
      parameterAssessment: raw.parameterAssessment ? raw.parameterAssessment.trim() : '',
      lastDateAmendment: raw.lastDateAmendment ? new Date(raw.lastDateAmendment).toISOString() : '',
      hintForParameter: raw.hintForParameter ? raw.hintForParameter.trim() : '',
      domainId: raw.domainId,
      country: raw.country,
      state: raw.state,
      mandatory: Boolean(raw.mandatory),
      apiSourceId: raw.apiSourceId,
      apiUrl: raw.apiUrl ? raw.apiUrl.trim() : '',
      responseTypeId: raw.responseTypeId,
      responseOptions: this.isDescriptiveResponseType ? [] : (raw.responseOptions || []),
      serviceId: raw.serviceId,
      subServiceId: raw.subServiceId,
      auditTaskApplicable: Boolean(raw.auditTaskApplicable),
      dataAnalysisApplicable: Boolean(raw.dataAnalysisApplicable),
      complianceAmendments: Boolean(raw.complianceAmendments),
      sourceId: raw.sourceId,
      overallGroupingValueId: raw.overallGroupingValueId,
      transport: Boolean(raw.transport),
      warehouse: Boolean(raw.warehouse),
      accessDataFromApi: Boolean(raw.accessDataFromApi),
      questions: raw.questions ? raw.questions.trim() : '',
      standardMandatory: Boolean(raw.standardMandatory),
      specialCommodityValueId: raw.specialCommodityValueId,
      productCategoryId: raw.productCategoryId,
      ...(this.isAddMode ? {} : { isActive: Boolean(raw.isActive) })
    };

    return payload;
  }

  save(exitAfterSave: boolean = false): void {
    if (this.viewOnly || this.isSaving) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.fillRequiredFields', 'Please fill all required fields.')
      );
      return;
    }

    const payload = this.buildPayload();
    this.isSaving = true;
    this.isExiting = exitAfterSave;

    const request$ = this.isAddMode
      ? this.mainParameterService.createMainParameter(payload)
      : this.mainParameterService.updateMainParameter(this.recordId!, payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isSaving = false;
        this.isExiting = false;
        const msgKey = this.isAddMode ? 'dialogs.mainParameterSaved' : 'dialogs.mainParameterUpdated';
        this.utilityService.showSuccess(this.t(msgKey));

        if (exitAfterSave) {
          this.onCancel();
          return;
        }

        if (this.isAddMode && res?.data?.id) {
          this.recordId = res.data.id;
          this.isAddMode = false;
          this.loadDetail(res.data.id);
        } else {
          this.form.markAsPristine();
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isSaving = false;
        this.isExiting = false;
        this.cdr.markForCheck();
      }
    });
  }

  get responseOptionsList(): string[] {
    return this.getResponseOptionsArray();
  }

  getResponseOptionsArray(): string[] {
    const val = this.form.get('responseOptions')?.value;
    return Array.isArray(val) ? [...val] : [];
  }

  private syncResponseOptionsToForm(options: string[]): void {
    this.form.get('responseOptions')?.setValue(options);
    this.form.get('responseOptions')?.markAsDirty();
    this.cdr.markForCheck();
  }

  addResponseOption(): void {
    if (this.viewOnly) return;
    const val = (this.newResponseOptionControl.value || '').trim();
    if (!val) return;
    const current = this.getResponseOptionsArray();
    if (current.includes(val)) {
      this.utilityService.showWarn(
        this.t('errorMessages.optionAlreadyExists', 'This option already exists.')
      );
      return;
    }
    current.push(val);
    this.syncResponseOptionsToForm(current);
    this.newResponseOptionControl.setValue('');
  }

  removeResponseOption(index: number): void {
    if (this.viewOnly) return;
    const current = this.getResponseOptionsArray();
    if (index >= 0 && index < current.length) {
      current.splice(index, 1);
      this.syncResponseOptionsToForm(current);
    }
  }

  get isDescriptiveResponseType(): boolean {
    if (!this.selectedResponseTypeData) return false;
    const label =
      typeof this.selectedResponseTypeData === 'object'
        ? this.selectedResponseTypeData.codeValue ||
          this.selectedResponseTypeData.codeDescription ||
          this.selectedResponseTypeData.name ||
          this.selectedResponseTypeData.label ||
          ''
        : String(this.selectedResponseTypeData);
    return String(label).trim().toLowerCase() === 'descriptive';
  }

  get showResponseOptions(): boolean {
    const val = this.form?.get('responseTypeId')?.value;
    const hasResponseType = Array.isArray(val) ? val.length > 0 : !!val;
    return hasResponseType && !this.isDescriptiveResponseType;
  }

  onResponseTypeValueChange(val: any): void {
    if (!val) {
      this.selectedResponseTypeData = null;
      this.syncResponseOptionsToForm([]);
      this.newResponseOptionControl.reset();
      this.cdr.markForCheck();
    }
  }

  onResponseTypeSelect(item: any): void {
    this.selectedResponseTypeData = item || null;
    if (this.isDescriptiveResponseType) {
      this.syncResponseOptionsToForm([]);
      this.newResponseOptionControl.reset();
    }
    this.cdr.markForCheck();
  }

  onServiceValueChange(serviceId: any): void {
    this.form.get('serviceId')?.setValue(serviceId);
    this.form.get('serviceId')?.markAsTouched();
    if (this.isPopulating) return;
    this.form.patchValue({ subServiceId: null });
    this.selectedSubServiceData = null;
  }

  onServiceSelect(option: any): void {
    this.selectedServiceData = option;
    if (this.isPopulating) return;
    this.form.patchValue({ subServiceId: null });
    this.selectedSubServiceData = null;
  }

  onSubServiceSelect(option: any): void {
    this.selectedSubServiceData = option;
  }

  onCountryValueChange(countryId: any): void {
    this.form.get('country')?.setValue(countryId);
    this.form.get('country')?.markAsTouched();
    if (this.isPopulating) return;
    this.form.patchValue({ state: null });
    this.selectedStateData = null;
  }

  onCountrySelect(item: any): void {
    this.selectedCountryData = item;
    if (this.isPopulating) return;
    this.form.patchValue({ state: null });
    this.selectedStateData = null;
  }

  onStateSelect(item: any): void {
    this.selectedStateData = item;
  }

  onReset(): void {
    if (this.viewOnly) return;

    if (!this.isAddMode && this.initialLoadedData) {
      this.populateForm(this.initialLoadedData);
      this.utilityService.showInfo(this.t('info.formReset', 'Form reset to loaded data.'));
      return;
    }

    if (!this.isAddMode && this.recordId) {
      this.loadDetail(this.recordId);
      this.utilityService.showInfo(this.t('info.formReset', 'Form reset to loaded data.'));
      return;
    }

    this.form.reset({
      responseTypeId: null,
      responseOptions: [],
      mandatory: true,
      auditTaskApplicable: false,
      dataAnalysisApplicable: false,
      complianceAmendments: false,
      transport: true,
      warehouse: true,
      accessDataFromApi: false,
      standardMandatory: false,
      isActive: false
    });
    this.selectedMainParameterData = null;
    this.selectedParameterTypeData = null;
    this.selectedDomainData = null;
    this.selectedCountryData = null;
    this.selectedStateData = null;
    this.selectedApiSourceData = null;
    this.selectedResponseTypeData = null;
    this.newResponseOptionControl.setValue('');
    this.selectedServiceData = null;
    this.selectedSubServiceData = null;
    this.selectedSourceData = null;
    this.selectedOverallGroupingData = null;
    this.selectedSpecialCommodityData = null;
    this.selectedProductCategoryData = null;
    this.utilityService.showInfo(this.t('info.formCleared', 'Form cleared.'));
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
