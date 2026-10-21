import { Component, OnInit, OnDestroy, ViewEncapsulation, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { RadioButtonModule } from 'primeng/radiobutton';
import { DatePickerModule } from 'primeng/datepicker';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { QUICK_CODE_ENDPOINTS, COUNTRY_ENDPOINTS, STATE_ENDPOINTS, SUB_SERVICE_ENDPOINTS } from '@/apiEndPoint';
import { MainParameterService } from '../services/main-parameter.service';
import { MainParameter, MainParameterPayload } from '../models/main-parameter.model';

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
    DatePickerModule,
    TooltipModule,
    ConfirmDialogModule,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent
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
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly navigationInfo: any;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo =
      nav?.extras?.info ||
      (nav?.extras?.state as any)?.info ||
      window.history.state?.info ||
      window.history.state ||
      {};
  }

  get isSuperAdmin(): boolean {
    if (this.commonFunctionService.isCurrentUserSuperAdmin()) {
      return true;
    }
    try {
      const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        return userData?.isSuperAdmin === true || Number(userData?.clientId) === 1000;
      }
    } catch {
      return false;
    }
    return false;
  }

  get canDelete(): boolean {
    if (this.isAddMode || !this.recordId) {
      return false;
    }
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    const perms = permissions.map(p => (p || '').trim().toLowerCase());
    return perms.includes('delete') || perms.includes('remove');
  }

  form!: FormGroup;
  isAddMode = true;
  viewOnly = false;
  recordId: string | null = null;
  moduleName = 'Admin';
  componentName = 'Main Parameter';
  returnUrl = '/masterData/admin/main-parameter';
  isPopulating = false;
  isSaving = false;
  isDeleting = false;
  isExiting = false;

  // Endpoint constants for lookups
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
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
    filters: { codeType: 'Service' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  subServicePayload: any = {};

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

  statePayload: any = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    filters: {}
  };

  // Pre-seed option data for lazy dropdowns during edit/view
  selectedMainParameterData: any = null;
  selectedParameterTypeData: any = null;
  selectedDomainData: any = null;
  selectedCountryData: any = null;
  selectedStateData: any = null;
  selectedApiSourceData: any = null;
  selectedResponseTypeData: any[] = [];
  selectedServiceData: any = null;
  selectedSubServiceData: any = null;
  selectedSourceData: any = null;
  selectedOverallGroupingData: any = null;
  selectedSpecialCommodityData: any = null;
  selectedProductCategoryData: any = null;

  ngOnInit(): void {
    this.initForm();
    this.resolveNavigationState();
  }

  private initForm(): void {
    this.form = this.fb.group({
      parameterCode: [{ value: null, disabled: true }],
      mainParameterId: [null, Validators.required],
      subParameter: [null, Validators.required],
      weightage: [null, [Validators.min(0), Validators.max(100)]],
      parameterTypeId: [null, Validators.required],
      parameterAssessment: [null],
      lastDateAmendment: [null],
      hintForParameter: [null],
      domainId: [null],
      country: [null],
      state: [null],
      mandatory: [null, Validators.required],
      apiSourceId: [null],
      apiUrl: [null],
      responseTypeId: [[]],
      serviceId: [null],
      subServiceId: [null],
      auditTaskApplicable: [null, Validators.required],
      dataAnalysisApplicable: [null, Validators.required],
      complianceAmendments: [null, Validators.required],
      sourceId: [null],
      overallGroupingValueId: [null],
      transport: [null, Validators.required],
      warehouse: [null, Validators.required],
      accessDataFromApi: [null, Validators.required],
      questions: [null],
      standardMandatory: [null, Validators.required],
      specialCommodityValueId: [null],
      productCategoryId: [null],
      isActive: [true]
    });

    this.form.get('serviceId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((serviceId: string | null) => {
        if (!this.isPopulating) {
          this.form.get('subServiceId')?.setValue(null, { emitEvent: false });
          this.selectedSubServiceData = null;
        }
        this.updateSubServicePayload(serviceId);
      });
  }

  private updateSubServicePayload(serviceId: string | null): void {
    this.subServicePayload = serviceId
      ? { filters: { serviceMasterId: serviceId }, sortBy: 'name', sortOrder: 'asc' }
      : {};
    this.cdr.markForCheck();
  }

  private resolveNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navInfo =
      this.navigationInfo ||
      nav?.extras?.info ||
      (nav?.extras?.state as any)?.info ||
      window.history.state?.info ||
      window.history.state ||
      {};

    this.returnUrl = navInfo?.returnUrl || '/masterData/admin/main-parameter';
    this.moduleName = navInfo?.moduleName || this.route.snapshot.queryParams['moduleName'] || sessionStorage.getItem('currentModule') || 'Admin';
    this.componentName = navInfo?.componentName || this.route.snapshot.queryParams['componentName'] || sessionStorage.getItem('currentComponent') || 'Main Parameter';

    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    const canWrite = permissions.includes('write') || permissions.includes('create') || permissions.includes('update');
    const isExplicitReadOnly = !!navInfo?.viewOnly || !!window.history.state?.viewOnly || this.route.snapshot.queryParams['viewOnly'] === 'true';
    this.viewOnly = isExplicitReadOnly || !canWrite;

    const initialValue: any = navInfo?.initialValue || navInfo?.row || {};
    const id = initialValue?.id || this.route.snapshot.queryParams['id'] || this.route.snapshot.params['id'];

    if (id) {
      this.recordId = id;
      this.isAddMode = false;
      if (initialValue && typeof initialValue === 'object' && Object.keys(initialValue).length > 1) {
        this.populateForm(initialValue);
      }
      this.loadDetail(id);
    } else {
      this.isAddMode = true;
      this.recordId = null;
    }

    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  private loadDetail(id: string): void {
    this.mainParameterService
      .getMainParameterDetail(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const detail = res?.data?.data || (res?.data?.id ? res.data : (res?.id ? res : res?.data));
          if (detail) {
            this.populateForm(detail);
          }
        },
        error: (err: any) => {
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.loadFailed', 'Failed to load details.')
          );
        }
      });
  }

  private getDropdownOption(id?: string, relation?: any, existing?: any): any {
    if (!id && !relation && !existing) return null;
    const optionId = id || relation?.id || existing?.id;
    let label = typeof relation === 'object' && relation !== null
      ? (relation.codeValue || relation.codeDescription || relation.name || relation.label)
      : (typeof relation === 'string' && relation.trim() ? relation.trim() : null);

    if (!label && existing && (existing.id === optionId || !optionId) && existing.codeValue) {
      label = existing.codeValue;
    }

    if (!optionId && !label) return null;
    return { id: optionId, codeValue: label || null };
  }

  private getSubServiceOption(id?: string, relation?: any, existing?: any): any {
    if (!id && !relation && !existing) return null;
    const optionId = id || relation?.id || existing?.id;
    let label = typeof relation === 'object' && relation !== null
      ? (relation.name || relation.codeValue || relation.codeDescription || relation.label)
      : (typeof relation === 'string' && relation.trim() ? relation.trim() : null);

    if (!label && existing && (existing.id === optionId || !optionId) && (existing.name || existing.codeValue)) {
      label = existing.name || existing.codeValue;
    }

    if (!optionId && !label) return null;
    return { id: optionId, name: label || null, codeValue: label || null };
  }

  private resolveMissingQuickCodeLabels(): void {
    const missing: { key: string; id: string }[] = [];
    const fields = [
      { key: 'selectedMainParameterData', data: this.selectedMainParameterData },
      { key: 'selectedParameterTypeData', data: this.selectedParameterTypeData },
      { key: 'selectedDomainData', data: this.selectedDomainData },
      { key: 'selectedApiSourceData', data: this.selectedApiSourceData },
      { key: 'selectedServiceData', data: this.selectedServiceData },
      { key: 'selectedSourceData', data: this.selectedSourceData },
      { key: 'selectedOverallGroupingData', data: this.selectedOverallGroupingData },
      { key: 'selectedSpecialCommodityData', data: this.selectedSpecialCommodityData },
      { key: 'selectedProductCategoryData', data: this.selectedProductCategoryData }
    ];

    for (const f of fields) {
      if (f.data?.id && !f.data?.codeValue) {
        missing.push({ key: f.key, id: f.data.id });
      }
    }

    if (missing.length === 0) return;

    const ids = Array.from(new Set(missing.map((m) => m.id)));
    this.mainParameterService
      .getQuickCodesByIds(ids)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const items: any[] = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          if (!items || items.length === 0) return;

          const idMap = new Map<string, string>();
          for (const item of items) {
            const lbl = item.codeValue || item.codeDescription || item.name || '';
            if (item.id && lbl) {
              idMap.set(item.id, lbl);
            }
          }

          for (const m of missing) {
            const resolvedLabel = idMap.get(m.id);
            if (resolvedLabel) {
              (this as any)[m.key] = { id: m.id, codeValue: resolvedLabel };
            }
          }

          this.cdr.markForCheck();
        }
      });
  }


  private getGeoOption(geo: any): any {
    if (!geo) return null;
    const name = typeof geo === 'object' ? (geo.name || geo.nameCode) : geo;
    return { name };
  }

  private parseBoolean(val: any): boolean | null {
    if (val === null || val === undefined) return null;
    if (typeof val === 'boolean') return val;
    if (val === 1 || val === '1' || val === 'true') return true;
    if (val === 0 || val === '0' || val === 'false') return false;
    return null;
  }

  private normalizeAccessDataFromApi(val: any): string | null {
    if (val === null || val === undefined) return null;
    const str = String(val).trim();
    if (str === '1' || str.toLowerCase() === 'yes') return '1';
    if (str === '0' || str.toLowerCase() === 'no') return '0';
    if (str.toLowerCase() === 'n/a' || str.toLowerCase() === 'na') return 'N/A';
    return str;
  }

  private normalizeStandardMandatory(val: any): string | null {
    if (val === null || val === undefined) return null;
    const str = String(val).trim();
    if (str === '0' || str.toLowerCase() === 'standard') return '0';
    if (str === '1' || str.toLowerCase() === 'mandatory') return '1';
    return str;
  }

  private populateForm(data: any): void {
    if (!data) return;
    this.isPopulating = true;

    const rawR = data._rawRelations || {};
    this.selectedMainParameterData = this.getDropdownOption(
      data.mainParameterId,
      data.mainParameter || rawR.mainParameter,
      this.selectedMainParameterData
    );
    this.selectedParameterTypeData = this.getDropdownOption(
      data.parameterTypeId,
      data.parameterType || rawR.parameterType,
      this.selectedParameterTypeData
    );
    this.selectedDomainData = this.getDropdownOption(
      data.domainId,
      data.domain || rawR.domain,
      this.selectedDomainData
    );
    this.selectedApiSourceData = this.getDropdownOption(
      data.apiSourceId,
      data.apiSource || rawR.apiSource,
      this.selectedApiSourceData
    );
    const responseTypeList = Array.isArray(data.responseType)
      ? data.responseType
      : data.responseType
        ? [data.responseType]
        : Array.isArray(rawR.responseType)
          ? rawR.responseType
          : rawR.responseType
            ? [rawR.responseType]
            : [];

    this.selectedResponseTypeData = responseTypeList.map((item: any) => ({
      id: typeof item === 'object' ? item.id : item,
      codeValue: typeof item === 'object' ? (item.codeValue || item.codeDescription || item.name || '') : ''
    }));

    const responseTypeIds = Array.isArray(data.responseTypeId)
      ? data.responseTypeId
      : this.selectedResponseTypeData.map((o: any) => o.id).filter(Boolean);

    this.selectedServiceData = this.getDropdownOption(
      data.serviceId,
      data.service || rawR.service,
      this.selectedServiceData
    );
    this.selectedSubServiceData = this.getSubServiceOption(
      data.subServiceId,
      data.subService || rawR.subService,
      this.selectedSubServiceData
    );
    this.selectedSourceData = this.getDropdownOption(
      data.sourceId,
      data.source || rawR.source,
      this.selectedSourceData
    );
    this.selectedOverallGroupingData = this.getDropdownOption(
      data.overallGroupingValueId,
      data.overallGroupingValue || rawR.overallGroupingValue,
      this.selectedOverallGroupingData
    );
    this.selectedSpecialCommodityData = this.getDropdownOption(
      data.specialCommodityValueId,
      data.specialCommodityValue || rawR.specialCommodityValue,
      this.selectedSpecialCommodityData
    );
    this.selectedProductCategoryData = this.getDropdownOption(
      data.productCategoryId,
      data.productCategory || rawR.productCategory,
      this.selectedProductCategoryData
    );

    this.selectedCountryData = this.getGeoOption(data.country);
    this.selectedStateData = this.getGeoOption(data.state);

    const currentServiceId = this.selectedServiceData?.id || data.serviceId;
    if (currentServiceId) {
      this.updateSubServicePayload(currentServiceId);
    }

    const lastAmendmentDate = data.lastDateAmendment ? new Date(data.lastDateAmendment) : null;

    this.form.patchValue(
      {
        parameterCode: data.parameterCode,
        mainParameterId: this.selectedMainParameterData?.id || data.mainParameterId,
        subParameter: data.subParameter,
        weightage: data.weightage != null ? Number(data.weightage) : null,
        parameterTypeId: this.selectedParameterTypeData?.id || data.parameterTypeId,
        parameterAssessment: data.parameterAssessment,
        lastDateAmendment: lastAmendmentDate,
        hintForParameter: data.hintForParameter,
        domainId: this.selectedDomainData?.id || data.domainId,
        country: typeof data.country === 'object' ? (data.country?.name || data.country?.nameCode) : data.country,
        state: typeof data.state === 'object' ? (data.state?.name || data.state?.nameCode) : data.state,
        mandatory: this.parseBoolean(data.mandatory),
        apiSourceId: this.selectedApiSourceData?.id || data.apiSourceId,
        apiUrl: data.apiUrl,
        responseTypeId: responseTypeIds,
        serviceId: this.selectedServiceData?.id || data.serviceId,
        subServiceId: this.selectedSubServiceData?.id || data.subServiceId,
        auditTaskApplicable: this.parseBoolean(data.auditTaskApplicable),
        dataAnalysisApplicable: this.parseBoolean(data.dataAnalysisApplicable),
        complianceAmendments: this.parseBoolean(data.complianceAmendments),
        sourceId: this.selectedSourceData?.id || data.sourceId,
        overallGroupingValueId: this.selectedOverallGroupingData?.id || data.overallGroupingValueId,
        transport: this.parseBoolean(data.transport),
        warehouse: this.parseBoolean(data.warehouse),
        accessDataFromApi: this.normalizeAccessDataFromApi(data.accessDataFromApi),
        questions: data.questions,
        standardMandatory: this.normalizeStandardMandatory(data.standardMandatory),
        specialCommodityValueId: this.selectedSpecialCommodityData?.id || data.specialCommodityValueId,
        productCategoryId: this.selectedProductCategoryData?.id || data.productCategoryId,
        isActive: this.parseBoolean(data.isActive) ?? true
      },
      { emitEvent: false }
    );

    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
    }

    this.isPopulating = false;
    this.resolveMissingQuickCodeLabels();
    this.cdr.markForCheck();
  }

  private buildPayload(): MainParameterPayload {
    const raw = this.form.getRawValue();
    const payload: MainParameterPayload = {
      mainParameterId: raw.mainParameterId,
      subParameter: raw.subParameter,
      weightage: raw.weightage,
      parameterTypeId: raw.parameterTypeId,
      parameterAssessment: raw.parameterAssessment,
      lastDateAmendment: raw.lastDateAmendment instanceof Date ? raw.lastDateAmendment.toISOString() : raw.lastDateAmendment,
      hintForParameter: raw.hintForParameter,
      domainId: raw.domainId,
      country: raw.country,
      state: raw.state,
      mandatory: raw.mandatory,
      apiSourceId: raw.apiSourceId,
      apiUrl: raw.apiUrl,
      responseTypeId: Array.isArray(raw.responseTypeId)
        ? raw.responseTypeId
        : raw.responseTypeId
          ? [raw.responseTypeId]
          : [],
      serviceId: raw.serviceId,
      subServiceId: raw.subServiceId,
      auditTaskApplicable: raw.auditTaskApplicable,
      dataAnalysisApplicable: raw.dataAnalysisApplicable,
      complianceAmendments: raw.complianceAmendments,
      sourceId: raw.sourceId,
      overallGroupingValueId: raw.overallGroupingValueId,
      transport: raw.transport,
      warehouse: raw.warehouse,
      accessDataFromApi: raw.accessDataFromApi,
      questions: raw.questions,
      standardMandatory: raw.standardMandatory,
      specialCommodityValueId: raw.specialCommodityValueId,
      productCategoryId: raw.productCategoryId,
      isActive: raw.isActive
    };

    if (this.isAddMode && raw.parameterCode) {
      payload.parameterCode = raw.parameterCode;
    }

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

    if (this.isAddMode) {
      this.mainParameterService
        .createMainParameter(payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res: any) => {
            this.isSaving = false;
            this.isExiting = false;
            this.utilityService.showSuccess(
              this.t('dialogs.mainParameterSaved', 'Main Parameter saved successfully.')
            );
            if (exitAfterSave) {
              this.onCancel();
            } else if (res?.data?.id) {
              this.recordId = res.data.id;
              this.isAddMode = false;
              this.populateForm(res.data);
            }
          },
          error: (err: any) => {
            this.isSaving = false;
            this.isExiting = false;
            this.utilityService.showError(
              err?.error?.message || this.t('errorMessages.saveFailed', 'Failed to save Main Parameter.')
            );
          }
        });
    } else {
      if (!this.recordId) {
        this.isSaving = false;
        this.isExiting = false;
        return;
      }
      this.mainParameterService
        .updateMainParameter(this.recordId, payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.isSaving = false;
            this.isExiting = false;
            this.utilityService.showSuccess(
              this.t('dialogs.mainParameterUpdated', 'Main Parameter updated successfully.')
            );
            if (exitAfterSave) {
              this.onCancel();
            }
          },
          error: (err: any) => {
            this.isSaving = false;
            this.isExiting = false;
            this.utilityService.showError(
              err?.error?.message || this.t('errorMessages.updateFailed', 'Failed to update Main Parameter.')
            );
          }
        });
    }
  }

  onResponseTypeSelect(items: any[]): void {
    this.selectedResponseTypeData = items || [];
  }

  onServiceSelect(option: any): void {
    this.selectedServiceData = option;
  }

  onSubServiceSelect(option: any): void {
    this.selectedSubServiceData = option;
  }

  onReset(): void {
    if (this.viewOnly) return;
    this.form.reset({
      responseTypeId: [],
      isActive: true
    });
    this.selectedMainParameterData = null;
    this.selectedParameterTypeData = null;
    this.selectedDomainData = null;
    this.selectedCountryData = null;
    this.selectedStateData = null;
    this.selectedApiSourceData = null;
    this.selectedResponseTypeData = [];
    this.selectedServiceData = null;
    this.selectedSubServiceData = null;
    this.selectedSourceData = null;
    this.selectedOverallGroupingData = null;
    this.selectedSpecialCommodityData = null;
    this.selectedProductCategoryData = null;
    this.updateSubServicePayload(null);
  }

  onDelete(): void {
    if (!this.canDelete || !this.recordId) {
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecord',
        'Are you sure you want to delete this main parameter?'
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.isDeleting = true;
        this.mainParameterService
          .deleteMainParameters([this.recordId!])
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.isDeleting = false;
              this.utilityService.showSuccess(
                this.t('common.deletedSuccessfully', 'Deleted successfully.')
              );
              this.router.navigateByUrl(this.returnUrl);
            },
            error: (err: any) => {
              this.isDeleting = false;
              this.utilityService.showError(
                err?.error?.message || this.t('errorMessages.deleteFailed', 'Failed to delete record(s).')
              );
            }
          });
      }
    });
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
