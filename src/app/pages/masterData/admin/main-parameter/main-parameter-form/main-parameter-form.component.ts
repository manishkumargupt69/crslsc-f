import { Component, OnInit, OnDestroy, ViewEncapsulation, inject } from '@angular/core';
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
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { QUICK_CODE_ENDPOINTS, COUNTRY_ENDPOINTS, STATE_ENDPOINTS } from '@/apiEndPoint';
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
    LazyDropdownComponent
  ],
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
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  form!: FormGroup;
  isAddMode = true;
  viewOnly = false;
  recordId: string | null = null;
  returnUrl = '/masterData/admin/main-parameter';
  isPopulating = false;
  isSaving = false;

  // Endpoint constants for lookups
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;

  // Base payload filters for Quick Code fields
  readonly mainParameterPayload = {
    filters: { codeType: 'Main Parameter' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly parameterTypePayload = {
    filters: { codeType: 'Parameter Type' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly domainPayload = {
    filters: { codeType: 'Domain' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly apiSourcePayload = {
    filters: { codeType: 'Api Source' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly responseTypePayload = {
    filters: { codeType: 'Response Type' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly servicePayload = {
    filters: { codeType: 'Service' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly subServicePayload = {
    filters: { codeType: 'Sub Service' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly sourcePayload = {
    filters: { codeType: 'Source' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly overallGroupingValuePayload = {
    filters: { codeType: 'Overall Grouping Value' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly specialCommodityValuePayload = {
    filters: { codeType: 'Special Commodity Value' },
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
  selectedResponseTypeData: any = null;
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
      parameterCode: [{ value: '', disabled: true }],
      mainParameterId: [null, Validators.required],
      subParameter: ['', Validators.required],
      weightage: [null, [Validators.min(0), Validators.max(100)]],
      parameterTypeId: [null, Validators.required],
      parameterAssessment: [''],
      lastDateAmendment: [null],
      hintForParameter: [''],
      domainId: [null],
      countryId: [null],
      stateId: [null],
      mandatory: ['No', Validators.required],
      apiSourceId: [null],
      apiUrl: [''],
      responseTypeId: [null],
      serviceId: [null],
      subServiceId: [null],
      auditTaskApplicable: ['No', Validators.required],
      dataAnalysisApplicable: ['No', Validators.required],
      complianceAmendments: ['No', Validators.required],
      sourceId: [null],
      overallGroupingValueId: [null],
      transport: ['No', Validators.required],
      warehouse: ['No', Validators.required],
      accessDataFromApi: ['N/A', Validators.required],
      questions: [''],
      standardMandatory: ['Standard', Validators.required],
      specialCommodityValueId: [null],
      productCategoryId: [null],
      activeStatus: [{ value: null, disabled: true }]
    });

    // Country -> State dependency
    this.form
      .get('countryId')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((countryId: string | null) => {
        if (countryId) {
          this.statePayload = {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            filters: { countryId }
          };
        } else {
          this.statePayload = {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            filters: {}
          };
        }

        if (!this.isPopulating) {
          this.form.patchValue({ stateId: null }, { emitEvent: false });
          this.selectedStateData = null;
        }
      });
  }

  private resolveNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navInfo = (nav?.extras?.info as any) || (window.history.state?.info as any) || window.history.state;

    this.returnUrl = navInfo?.returnUrl || '/masterData/admin/main-parameter';
    this.viewOnly = !!navInfo?.viewOnly;

    const initialValue: any = navInfo?.initialValue || navInfo?.row || {};

    if (initialValue?.id) {
      this.recordId = initialValue.id;
      this.isAddMode = false;
      this.populateForm(initialValue);
      this.loadDetail(initialValue.id);
    } else {
      this.isAddMode = true;
      this.recordId = null;
    }

    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
    }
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
        },
        error: () => {
          // Keep current populated initialValue
        }
      });
  }

  private populateForm(data: any): void {
    this.isPopulating = true;

    // Seed lazy dropdown labels
    if (data.mainParameterId) {
      this.selectedMainParameterData = {
        id: data.mainParameterId,
        codeValue: data.mainParameter || data.mainParameterValue || ''
      };
    }
    if (data.parameterTypeId) {
      this.selectedParameterTypeData = {
        id: data.parameterTypeId,
        codeValue: data.parameterType || data.parameterTypeValue || ''
      };
    }
    if (data.domainId) {
      this.selectedDomainData = {
        id: data.domainId,
        codeValue: data.domain || data.domainValue || ''
      };
    }
    if (data.countryId) {
      this.selectedCountryData = {
        id: data.countryId,
        nameCode: data.country || data.countryName || ''
      };
      this.statePayload = {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        filters: { countryId: data.countryId }
      };
    }
    if (data.stateId) {
      this.selectedStateData = {
        id: data.stateId,
        nameCode: data.state || data.stateName || ''
      };
    }
    if (data.apiSourceId) {
      this.selectedApiSourceData = {
        id: data.apiSourceId,
        codeValue: data.apiSource || data.apiSourceValue || ''
      };
    }
    if (data.responseTypeId) {
      this.selectedResponseTypeData = {
        id: data.responseTypeId,
        codeValue: data.responseType || data.responseTypeValue || ''
      };
    }
    if (data.serviceId) {
      this.selectedServiceData = {
        id: data.serviceId,
        codeValue: data.service || data.serviceValue || ''
      };
    }
    if (data.subServiceId) {
      this.selectedSubServiceData = {
        id: data.subServiceId,
        codeValue: data.subService || data.subServiceValue || ''
      };
    }
    if (data.sourceId) {
      this.selectedSourceData = {
        id: data.sourceId,
        codeValue: data.source || data.sourceValue || ''
      };
    }
    if (data.overallGroupingValueId) {
      this.selectedOverallGroupingData = {
        id: data.overallGroupingValueId,
        codeValue: data.overallGroupingValue || data.overallGroupingValueText || ''
      };
    }
    if (data.specialCommodityValueId) {
      this.selectedSpecialCommodityData = {
        id: data.specialCommodityValueId,
        codeValue: data.specialCommodityValue || data.specialCommodityValueText || ''
      };
    }
    if (data.productCategoryId) {
      this.selectedProductCategoryData = {
        id: data.productCategoryId,
        codeValue: data.productCategory || data.productCategoryText || ''
      };
    }

    const lastAmendmentDate = data.lastDateAmendment ? new Date(data.lastDateAmendment) : null;

    this.form.patchValue(
      {
        parameterCode: data.parameterCode || '',
        mainParameterId: data.mainParameterId || null,
        subParameter: data.subParameter || '',
        weightage: data.weightage !== undefined && data.weightage !== null ? Number(data.weightage) : null,
        parameterTypeId: data.parameterTypeId || null,
        parameterAssessment: data.parameterAssessment || '',
        lastDateAmendment: lastAmendmentDate,
        hintForParameter: data.hintForParameter || '',
        domainId: data.domainId || null,
        countryId: data.countryId || null,
        stateId: data.stateId || null,
        mandatory: this.normalizeRadioBoolean(data.mandatory, 'No'),
        apiSourceId: data.apiSourceId || null,
        apiUrl: data.apiUrl || '',
        responseTypeId: data.responseTypeId || null,
        serviceId: data.serviceId || null,
        subServiceId: data.subServiceId || null,
        auditTaskApplicable: this.normalizeRadioBoolean(data.auditTaskApplicable, 'No'),
        dataAnalysisApplicable: this.normalizeRadioBoolean(data.dataAnalysisApplicable, 'No'),
        complianceAmendments: this.normalizeRadioBoolean(data.complianceAmendments, 'No'),
        sourceId: data.sourceId || null,
        overallGroupingValueId: data.overallGroupingValueId || null,
        transport: this.normalizeRadioBoolean(data.transport, 'No'),
        warehouse: this.normalizeRadioBoolean(data.warehouse, 'No'),
        accessDataFromApi: data.accessDataFromApi || 'N/A',
        questions: data.questions || '',
        standardMandatory: data.standardMandatory || 'Standard',
        specialCommodityValueId: data.specialCommodityValueId || null,
        productCategoryId: data.productCategoryId || null,
        activeStatus: data.activeStatus || null
      },
      { emitEvent: false }
    );

    this.isPopulating = false;
  }

  private normalizeRadioBoolean(val: any, fallback: 'Yes' | 'No'): 'Yes' | 'No' {
    if (val === true || val === 'Yes' || val === 'true') return 'Yes';
    if (val === false || val === 'No' || val === 'false') return 'No';
    return fallback;
  }

  private buildPayload(): MainParameterPayload {
    const raw = this.form.getRawValue();
    return {
      parameterCode: raw.parameterCode || undefined,
      mainParameterId: raw.mainParameterId || null,
      subParameter: (raw.subParameter || '').trim(),
      weightage: raw.weightage !== null && raw.weightage !== undefined ? Number(raw.weightage) : null,
      parameterTypeId: raw.parameterTypeId || null,
      parameterAssessment: (raw.parameterAssessment || '').trim(),
      lastDateAmendment: raw.lastDateAmendment instanceof Date ? raw.lastDateAmendment.toISOString() : raw.lastDateAmendment || null,
      hintForParameter: (raw.hintForParameter || '').trim(),
      domainId: raw.domainId || null,
      countryId: raw.countryId || null,
      stateId: raw.stateId || null,
      mandatory: raw.mandatory,
      apiSourceId: raw.apiSourceId || null,
      apiUrl: (raw.apiUrl || '').trim(),
      responseTypeId: raw.responseTypeId || null,
      serviceId: raw.serviceId || null,
      subServiceId: raw.subServiceId || null,
      auditTaskApplicable: raw.auditTaskApplicable,
      dataAnalysisApplicable: raw.dataAnalysisApplicable,
      complianceAmendments: raw.complianceAmendments,
      sourceId: raw.sourceId || null,
      overallGroupingValueId: raw.overallGroupingValueId || null,
      transport: raw.transport,
      warehouse: raw.warehouse,
      accessDataFromApi: raw.accessDataFromApi,
      questions: (raw.questions || '').trim(),
      standardMandatory: raw.standardMandatory,
      specialCommodityValueId: raw.specialCommodityValueId || null,
      productCategoryId: raw.productCategoryId || null,
      activeStatus: null
    };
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

    if (this.isAddMode) {
      this.mainParameterService
        .createMainParameter(payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res: any) => {
            this.isSaving = false;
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
            this.utilityService.showError(
              err?.error?.message || this.t('errorMessages.saveFailed', 'Failed to save Main Parameter.')
            );
          }
        });
    } else {
      if (!this.recordId) {
        this.isSaving = false;
        return;
      }
      this.mainParameterService
        .updateMainParameter(this.recordId, payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.isSaving = false;
            this.utilityService.showSuccess(
              this.t('dialogs.mainParameterUpdated', 'Main Parameter updated successfully.')
            );
            if (exitAfterSave) {
              this.onCancel();
            }
          },
          error: (err: any) => {
            this.isSaving = false;
            this.utilityService.showError(
              err?.error?.message || this.t('errorMessages.updateFailed', 'Failed to update Main Parameter.')
            );
          }
        });
    }
  }

  onReset(): void {
    if (this.viewOnly) return;
    this.form.reset({
      parameterCode: '',
      mandatory: 'No',
      auditTaskApplicable: 'No',
      dataAnalysisApplicable: 'No',
      complianceAmendments: 'No',
      transport: 'No',
      warehouse: 'No',
      accessDataFromApi: 'N/A',
      standardMandatory: 'Standard',
      activeStatus: null
    });
    this.selectedMainParameterData = null;
    this.selectedParameterTypeData = null;
    this.selectedDomainData = null;
    this.selectedCountryData = null;
    this.selectedStateData = null;
    this.selectedApiSourceData = null;
    this.selectedResponseTypeData = null;
    this.selectedServiceData = null;
    this.selectedSubServiceData = null;
    this.selectedSourceData = null;
    this.selectedOverallGroupingData = null;
    this.selectedSpecialCommodityData = null;
    this.selectedProductCategoryData = null;
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
