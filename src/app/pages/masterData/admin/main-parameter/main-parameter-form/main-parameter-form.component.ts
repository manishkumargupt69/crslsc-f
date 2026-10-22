import { Component, OnInit, OnDestroy, ViewEncapsulation, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { QUICK_CODE_ENDPOINTS, COUNTRY_ENDPOINTS, STATE_ENDPOINTS, SERVICE_ENDPOINTS, SUB_SERVICE_ENDPOINTS } from '@/apiEndPoint';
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
    return false;
  }

  private initialLoadedData: any = null;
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
    if (!Array.isArray(list)) {
      return [];
    }
    return list.map((item: any) => {
      const label = item.serviceName?.codeValue ||
        item.serviceName?.nameCode ||
        item.nameCode ||
        item.codeValue ||
        item.serviceName?.itemName || '';
      return {
        ...item,
        nameCode: item.nameCode || label,
        displayName: label
      };
    });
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

  countryResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    if (!Array.isArray(list)) {
      return [];
    }
    return list.map((item: any) => ({
      ...item,
      nameCode: item.nameCode || item.name || '',
      displayName: item.nameCode || item.name || ''
    }));
  };

  stateResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    if (!Array.isArray(list)) {
      return [];
    }
    return list.map((item: any) => ({
      ...item,
      nameCode: item.nameCode || item.name || '',
      displayName: item.nameCode || item.name || ''
    }));
  };

  // Pre-seed option data for lazy dropdowns during edit/view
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
      mandatory: [true, Validators.required],
      apiSourceId: [null],
      apiUrl: [null],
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
      questions: [null],
      standardMandatory: [false, Validators.required],
      specialCommodityValueId: [null],
      productCategoryId: [null],
      isActive: [false]
    });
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
      { key: 'selectedResponseTypeData', data: this.selectedResponseTypeData },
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


  private isUuid(val: any): boolean {
    if (typeof val !== 'string') return false;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());
  }

  private resolveMissingGeoLabels(): void {
    const countryVal = this.form.get('country')?.value || this.selectedCountryData?.id;
    if (countryVal && (!this.selectedCountryData?.nameCode || this.isUuid(this.selectedCountryData.nameCode))) {
      this.mainParameterService
        .getCountry({ filters: { id: countryVal }, limit: 20 })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res: any) => {
            const list: any[] = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
            const match = list.find((c: any) => c.id === countryVal) || (list.length === 1 ? list[0] : null);
            if (match) {
              this.applyCountryMatch(match, countryVal);
            } else {
              this.mainParameterService
                .getCountry({ limit: 300 })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                  next: (allRes: any) => {
                    const allList: any[] = allRes?.data?.data || (Array.isArray(allRes?.data) ? allRes.data : []);
                    const found = allList.find((c: any) => c.id === countryVal);
                    if (found) {
                      this.applyCountryMatch(found, countryVal);
                    }
                  }
                });
            }
          }
        });
    }

    const stateVal = this.form.get('state')?.value || this.selectedStateData?.id;
    if (stateVal && (!this.selectedStateData?.nameCode || this.isUuid(this.selectedStateData.nameCode))) {
      this.mainParameterService
        .getState({ filters: { id: stateVal }, limit: 20 })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res: any) => {
            const list: any[] = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
            const match = list.find((s: any) => s.id === stateVal) || (list.length === 1 ? list[0] : null);
            if (match) {
              this.applyStateMatch(match, stateVal);
            } else {
              this.mainParameterService
                .getState({ limit: 300 })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                  next: (allRes: any) => {
                    const allList: any[] = allRes?.data?.data || (Array.isArray(allRes?.data) ? allRes.data : []);
                    const found = allList.find((s: any) => s.id === stateVal);
                    if (found) {
                      this.applyStateMatch(found, stateVal);
                    }
                  }
                });
            }
          }
        });
    }
  }

  private applyCountryMatch(match: any, countryId: string): void {
    const label = match.nameCode || match.name || match.codeValue || '';
    if (label) {
      this.selectedCountryData = {
        id: countryId,
        nameCode: label,
        name: label,
        displayName: label
      };
      this.cdr.markForCheck();
    }
  }

  private applyStateMatch(match: any, stateId: string): void {
    const label = match.nameCode || match.name || match.codeValue || '';
    if (label) {
      this.selectedStateData = {
        id: stateId,
        nameCode: label,
        name: label,
        displayName: label
      };
      this.cdr.markForCheck();
    }
  }

  private parseBoolean(val: any): boolean | null {
    if (val === null || val === undefined) return null;
    if (typeof val === 'boolean') return val;
    if (val === 1 || val === '1' || val === 'true') return true;
    if (val === 0 || val === '0' || val === 'false') return false;
    return null;
  }

  private normalizeBooleanString(val: any): string {
    if (val === true || val === 'True' || val === 'true' || val === 1 || val === '1') {
      return 'True';
    }
    return 'False';
  }

  private normalizeAccessDataFromApi(val: any): string {
    if (val === null || val === undefined) return 'False';
    const str = String(val).trim().toLowerCase();
    if (str === 'true' || str === '1' || str === 'yes') return 'True';
    return 'False';
  }

  private normalizeStandardMandatory(val: any): string {
    if (val === null || val === undefined) return 'False';
    const str = String(val).trim().toLowerCase();
    if (str === 'true' || str === '1' || str === 'mandatory') return 'True';
    return 'False';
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
    const respId = Array.isArray(data.responseTypeId)
      ? data.responseTypeId[0]
      : data.responseTypeId;
    const respObj = Array.isArray(data.responseType)
      ? data.responseType[0]
      : (data.responseType || rawR.responseType);

    this.selectedResponseTypeData = this.getDropdownOption(
      respId,
      respObj,
      this.selectedResponseTypeData
    );

    let parsedOptions: string[] = [];
    if (Array.isArray(data.responseOptions)) {
      parsedOptions = data.responseOptions;
    } else if (typeof data.responseOptions === 'string' && data.responseOptions.trim()) {
      try {
        const parsed = JSON.parse(data.responseOptions);
        parsedOptions = Array.isArray(parsed) ? parsed : [data.responseOptions];
      } catch {
        parsedOptions = data.responseOptions.split(',').map((s: string) => s.trim()).filter(Boolean);
      }
    }

    const serviceId = data.serviceId || data.service?.id || null;
    const subServiceId = data.subServiceId || data.subService?.id || null;

    if (serviceId) {
      const display =
        data.service?.displayName ||
        data.service?.serviceName?.codeValue ||
        data.service?.serviceName?.nameCode ||
        data.service?.nameCode ||
        data.service?.codeValue ||
        data.service?.serviceName?.itemName ||
        rawR.service?.displayName ||
        rawR.service?.serviceName?.codeValue ||
        rawR.service?.nameCode ||
        rawR.service?.codeValue ||
        data.serviceName ||
        '';
      this.selectedServiceData = {
        id: serviceId,
        displayName: display,
        nameCode: display,
        codeValue: display
      };
    } else {
      this.selectedServiceData = null;
    }

    if (subServiceId) {
      const subName =
        data.subService?.name ||
        data.subService?.codeValue ||
        rawR.subService?.name ||
        rawR.subService?.codeValue ||
        data.subServiceName ||
        '';
      this.selectedSubServiceData = {
        id: subServiceId,
        name: subName,
        codeValue: subName
      };
    } else {
      this.selectedSubServiceData = null;
    }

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

    this.initialLoadedData = { ...data };

    const countryId = typeof data.country === 'object'
      ? data.country?.id
      : (data.countryId || (this.isUuid(data.country) ? data.country : null));
    const countryLabel = typeof data.country === 'object'
      ? (data.country?.nameCode || data.country?.name || data.country?.codeValue)
      : (data.countryName || (data.country && !this.isUuid(data.country) ? data.country : null));
    this.selectedCountryData = countryId
      ? { id: countryId, nameCode: countryLabel || '', name: countryLabel || '', displayName: countryLabel || '' }
      : (countryLabel ? { id: countryLabel, nameCode: countryLabel, name: countryLabel, displayName: countryLabel } : null);

    const stateId = typeof data.state === 'object'
      ? data.state?.id
      : (data.stateId || (this.isUuid(data.state) ? data.state : null));
    const stateLabel = typeof data.state === 'object'
      ? (data.state?.nameCode || data.state?.name || data.state?.codeValue)
      : (data.stateName || (data.state && !this.isUuid(data.state) ? data.state : null));
    this.selectedStateData = stateId
      ? { id: stateId, nameCode: stateLabel || '', name: stateLabel || '', displayName: stateLabel || '' }
      : (stateLabel ? { id: stateLabel, nameCode: stateLabel, name: stateLabel, displayName: stateLabel } : null);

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
        country: countryId || (data.country && !this.isUuid(data.country) ? data.country : null),
        state: stateId || (data.state && !this.isUuid(data.state) ? data.state : null),
        mandatory: this.parseBoolean(data.mandatory) ?? true,
        apiSourceId: this.selectedApiSourceData?.id || data.apiSourceId,
        apiUrl: data.apiUrl,
        responseTypeId: this.selectedResponseTypeData?.id || respId || null,
        responseOptions: parsedOptions,
        serviceId: this.selectedServiceData?.id || data.serviceId,
        subServiceId: this.selectedSubServiceData?.id || data.subServiceId,
        auditTaskApplicable: this.parseBoolean(data.auditTaskApplicable) ?? false,
        dataAnalysisApplicable: this.parseBoolean(data.dataAnalysisApplicable) ?? false,
        complianceAmendments: this.parseBoolean(data.complianceAmendments) ?? false,
        sourceId: this.selectedSourceData?.id || data.sourceId,
        overallGroupingValueId: this.selectedOverallGroupingData?.id || data.overallGroupingValueId,
        transport: this.parseBoolean(data.transport) ?? true,
        warehouse: this.parseBoolean(data.warehouse) ?? true,
        accessDataFromApi: this.parseBoolean(data.accessDataFromApi) ?? false,
        questions: data.questions,
        standardMandatory: this.parseBoolean(data.standardMandatory) ?? false,
        specialCommodityValueId: this.selectedSpecialCommodityData?.id || data.specialCommodityValueId,
        productCategoryId: this.selectedProductCategoryData?.id || data.productCategoryId,
        isActive: this.parseBoolean(data.isActive) ?? false
      },
      { emitEvent: false }
    );

    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
      this.newResponseOptionControl.disable({ emitEvent: false });
    }

    this.isPopulating = false;
    this.resolveMissingQuickCodeLabels();
    this.resolveMissingGeoLabels();
    this.cdr.markForCheck();
  }

  private buildPayload(): MainParameterPayload {
    const raw = this.form.getRawValue();
    const countryValue = typeof raw.country === 'object' && raw.country !== null
      ? raw.country.id
      : (raw.country || this.selectedCountryData?.id || null);
    const stateValue = typeof raw.state === 'object' && raw.state !== null
      ? raw.state.id
      : (raw.state || this.selectedStateData?.id || null);

    const payload: MainParameterPayload = {
      mainParameterId: raw.mainParameterId,
      subParameter: raw.subParameter,
      weightage: raw.weightage != null ? Number(raw.weightage) : undefined,
      parameterTypeId: raw.parameterTypeId,
      parameterAssessment: raw.parameterAssessment,
      lastDateAmendment: raw.lastDateAmendment instanceof Date ? raw.lastDateAmendment.toISOString() : raw.lastDateAmendment,
      hintForParameter: raw.hintForParameter,
      domainId: raw.domainId,
      country: countryValue,
      state: stateValue,
      mandatory: raw.mandatory,
      apiSourceId: raw.apiSourceId,
      apiUrl: raw.apiUrl,
      responseTypeId: raw.responseTypeId || null,
      responseOptions: this.isDescriptiveResponseType ? [] : this.getResponseOptionsArray(),
      serviceId: raw.serviceId || null,
      subServiceId: raw.subServiceId || null,
      auditTaskApplicable: raw.auditTaskApplicable,
      dataAnalysisApplicable: raw.dataAnalysisApplicable,
      complianceAmendments: raw.complianceAmendments,
      sourceId: raw.sourceId,
      overallGroupingValueId: raw.overallGroupingValueId,
      transport: raw.transport,
      warehouse: raw.warehouse,
      accessDataFromApi: this.parseBoolean(raw.accessDataFromApi) ?? false,
      questions: raw.questions,
      standardMandatory: this.parseBoolean(raw.standardMandatory) ?? false,
      specialCommodityValueId: raw.specialCommodityValueId,
      productCategoryId: raw.productCategoryId
    };

    if (!this.isAddMode) {
      payload.isActive = raw.isActive;
    }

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

  get responseOptionsList(): string[] {
    return this.getResponseOptionsArray();
  }

  getResponseOptionsArray(): string[] {
    const val = this.form.get('responseOptions')?.value;
    if (Array.isArray(val)) return [...val];
    if (typeof val === 'string' && val.trim()) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return val.split(',').map((s: string) => s.trim()).filter(Boolean);
      }
    }
    return [];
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
    const label = typeof this.selectedResponseTypeData === 'object'
      ? (this.selectedResponseTypeData.codeValue ||
         this.selectedResponseTypeData.codeDescription ||
         this.selectedResponseTypeData.name ||
         this.selectedResponseTypeData.label ||
         '')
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
    if (this.isPopulating) return;
    const previousServiceId = this.form.get('serviceId')?.value;
    if (serviceId !== previousServiceId) {
      this.form.get('serviceId')?.setValue(serviceId);
      this.form.get('serviceId')?.markAsTouched();
      this.form.get('subServiceId')?.reset();
      this.selectedSubServiceData = null;
    }
  }

  onServiceSelect(option: any): void {
    if (this.isPopulating) return;
    const previousServiceId = this.form.get('serviceId')?.value;
    this.selectedServiceData = option;
    if (previousServiceId !== option?.id) {
      this.form.get('subServiceId')?.reset();
      this.selectedSubServiceData = null;
    }
  }

  onSubServiceSelect(option: any): void {
    this.selectedSubServiceData = option;
  }

  onCountryValueChange(countryId: any): void {
    if (this.isPopulating) return;
    const previousCountryId = this.form.get('country')?.value;
    if (countryId !== previousCountryId) {
      this.form.get('country')?.setValue(countryId);
      this.form.get('country')?.markAsTouched();
      this.form.get('state')?.reset();
      this.selectedStateData = null;
    }
  }

  onCountrySelect(item: any): void {
    if (this.isPopulating) return;
    const previousCountryId = this.form.get('country')?.value;
    this.selectedCountryData = item;
    if (previousCountryId !== item?.id) {
      this.form.get('state')?.reset();
      this.selectedStateData = null;
    }
  }

  onStateSelect(item: any): void {
    this.selectedStateData = item;
  }

  onReset(): void {
    if (this.viewOnly || !this.isSuperAdmin) return;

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
