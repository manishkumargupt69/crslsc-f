import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { COMPONENT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { NotificationService, TranslatePipe } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { FormFieldComponent } from '@/shared/components/form-field/form-field.component';
import { FormShellComponent } from '@/shared/components/form-shell/form-shell.component';
import { ConfigDropdownOption, ConfigService } from '../../../services/config.service';

@Component({
  selector: 'app-process-level-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    DatePickerModule,
    SelectModule,
    RadioButtonModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './process-level-form.component.html',
  styleUrl: './process-level-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProcessLevelFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly apiClient = inject(ApiClientService);
  private readonly configService = inject(ConfigService);
  private readonly notificationService = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = signal<'add' | 'edit' | 'view'>('add');
  readonly isSubmitting = signal<boolean>(false);
  readonly isReadOnly = computed(() => this.mode() === 'view');
  readonly processLevelId = signal<string | number | null>(null);
  readonly returnUrl = signal<string>(ROUTE_ENDPOINTS.MASTERS.CONFIG.MASTER_CONFIGS);

  // ── Lookups Signals ────────────────────────────────────────────────────────
  readonly mainParameterOptions = signal<ConfigDropdownOption[]>([]);
  readonly parameterTypeOptions = signal<ConfigDropdownOption[]>([]);
  readonly domainOptions = signal<ConfigDropdownOption[]>([]);
  readonly countryOptions = signal<ConfigDropdownOption[]>([]);
  readonly stateOptions = signal<ConfigDropdownOption[]>([]);
  readonly apiSourceOptions = signal<ConfigDropdownOption[]>([]);
  readonly responseTypeOptions = signal<ConfigDropdownOption[]>([]);
  readonly serviceOptions = signal<ConfigDropdownOption[]>([]);
  readonly subServiceOptions = signal<ConfigDropdownOption[]>([]);
  readonly sourceOptions = signal<ConfigDropdownOption[]>([]);
  readonly overallGroupingValueOptions = signal<ConfigDropdownOption[]>([]);
  readonly specialCommodityValueOptions = signal<ConfigDropdownOption[]>([]);
  readonly productCategoryOptions = signal<ConfigDropdownOption[]>([]);
  readonly activeStatusOptions = signal<ConfigDropdownOption[]>([
    { label: 'Yes', value: true },
    { label: 'No', value: false },
  ]);

  // Legacy module lookups
  moduleOptions: Array<{ label: string; value: string }> = [];
  subModuleOptions: Array<{ label: string; value: string }> = [];
  componentOptions: Array<{ label: string; value: string }> = [];
  readonly processScopeOptions = [
    { label: 'Company', value: 'Company' },
    { label: 'Module', value: 'Module' },
  ];

  editForm!: FormGroup;

  readonly pageTitle = computed(() => {
    switch (this.mode()) {
      case 'edit':
        return 'buttons.edit';
      case 'view':
        return 'buttons.view';
      default:
        return 'buttons.add';
    }
  });

  ngOnInit(): void {
    this.initializeForm();
    this.loadLookups();
    this.setupCountryStateCascade();
    this.loadModules();
    this.extractNavigationState();
  }

  private initializeForm(): void {
    this.editForm = this.fb.group({
      // ── 30 Updated Fields ──────────────────────────────────────────────────
      parameterCode: [{ value: '', disabled: true }],
      mainParameterId: [null, [Validators.required]],
      subParameter: ['', [Validators.required]],
      weightage: [null],
      parameterTypeId: [null],
      parameterAssessment: [''],
      lastDateAmendment: [null],
      hintForParameter: [''],
      domainId: [null],
      country: ['India'],
      state: ['All'],
      mandatory: ['NO'],
      apiSourceId: [null],
      apiUrl: [''],
      responseTypeId: [null],
      serviceId: [null],
      subServiceId: [null],
      auditTaskApplicable: ['NO'],
      dataAnalysisApplicable: ['NO'],
      complianceAmendments: ['NO'],
      sourceId: [null],
      overallGroupingValueId: [null],
      transport: ['NO'],
      warehouse: ['NO'],
      accessDataFromApi: ['NO'],
      questions: [''],
      standardMandatory: ['STANDARD'],
      specialCommodityValueId: [null],
      productCategoryId: [null],
      isActive: [true],

      // ── Legacy / TMS Existing Fields ───────────────────────────────────────
      processScope: ['Company'],
      moduleId: [null],
      subModuleId: [null],
      componentId: [null],
      parameterName: [''],
      parameterValue: ['Standard'],
      impact: [''],
      remark: [''],
    });

    // Cascades for legacy module fields
    this.editForm
      .get('moduleId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((moduleId: string) => {
        this.editForm.patchValue({ subModuleId: null, componentId: null }, { emitEvent: false });
        if (moduleId) {
          this.loadSubModules(moduleId);
        } else {
          this.subModuleOptions = [];
          this.componentOptions = [];
          this.cdr.markForCheck();
        }
      });

    this.editForm
      .get('subModuleId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((subModuleId: string) => {
        this.editForm.patchValue({ componentId: null }, { emitEvent: false });
        if (subModuleId) {
          this.loadComponents(subModuleId);
        } else {
          this.componentOptions = [];
          this.cdr.markForCheck();
        }
      });
  }

  private loadLookups(): void {
    this.configService
      .getQuickCodeOptions('MainParameter')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.mainParameterOptions.set(opts));

    this.configService
      .getQuickCodeOptions('ParameterType')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.parameterTypeOptions.set(opts));

    this.configService
      .getQuickCodeOptions('Domain')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.domainOptions.set(opts));

    this.configService
      .getQuickCodeOptions('ApiSource')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.apiSourceOptions.set(opts));

    this.configService
      .getQuickCodeOptions('ResponseType')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.responseTypeOptions.set(opts));

    this.configService
      .getQuickCodeOptions('Service')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.serviceOptions.set(opts));

    this.configService
      .getQuickCodeOptions('SubService')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.subServiceOptions.set(opts));

    this.configService
      .getQuickCodeOptions('Source')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.sourceOptions.set(opts));

    this.configService
      .getQuickCodeOptions('OverallGroupingValue')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.overallGroupingValueOptions.set(opts));

    this.configService
      .getQuickCodeOptions('SpecialCommodityValue')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.specialCommodityValueOptions.set(opts));

    this.configService
      .getQuickCodeOptions('ProductCategory')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.productCategoryOptions.set(opts));

    this.configService
      .getCountries()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.countryOptions.set(opts));

    this.configService
      .getStates()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((opts) => this.stateOptions.set(opts));
  }

  private setupCountryStateCascade(): void {
    this.editForm.controls['country'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((countryVal) => {
        if (!countryVal) {
          this.stateOptions.set([{ label: 'All', value: 'All' }]);
          return;
        }
        this.configService
          .getStates(countryVal)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((states) => {
            this.stateOptions.set(states);
            const currentState = this.editForm.controls['state'].value;
            if (currentState && !states.some((s) => s.value === currentState)) {
              this.editForm.controls['state'].setValue('All');
            }
          });
      });
  }

  private extractNavigationState(): void {
    const routeId = this.route.snapshot.paramMap.get('id');
    const queryMode = this.route.snapshot.queryParamMap.get('mode');
    const state = typeof window !== 'undefined' ? window.history.state : null;
    const targetId = routeId ? routeId : (state?.row?.id || state?.id || null);

    if (queryMode === 'view' || state?.viewOnly || state?.mode === 'view') {
      this.mode.set('view');
    } else if (targetId) {
      this.mode.set('edit');
    } else {
      this.mode.set('add');
    }

    if (targetId) {
      this.processLevelId.set(targetId);
      this.getProcessLevelDetail(String(targetId));
    } else if (state?.initialValue || state?.row) {
      this.populateForm(state?.initialValue || state?.row);
    }

    if (this.isReadOnly()) {
      this.editForm.disable({ emitEvent: false });
    }
  }

  private loadModules(): void {
    this.apiClient
      .post<any>(COMPONENT_ENDPOINTS.GET_ALL, {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Module' },
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res: any) => {
        const data = res?.data?.data || [];
        this.moduleOptions = data.map((item: any) => ({
          label: item.componentName,
          value: item.id,
        }));
        this.cdr.markForCheck();
      });
  }

  private loadSubModules(moduleId: string): void {
    this.apiClient
      .post<any>(COMPONENT_ENDPOINTS.GET_ALL, {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Sub-Module', parentId: moduleId },
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res: any) => {
        const data = res?.data?.data || [];
        this.subModuleOptions = data.map((item: any) => ({
          label: item.componentName,
          value: item.id,
        }));
        this.cdr.markForCheck();
      });
  }

  private loadComponents(subModuleId: string): void {
    this.apiClient
      .post<any>(COMPONENT_ENDPOINTS.GET_ALL, {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Component', parentId: subModuleId },
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res: any) => {
        const data = res?.data?.data || [];
        this.componentOptions = data.map((item: any) => ({
          label: item.componentName,
          value: item.id,
        }));
        this.cdr.markForCheck();
      });
  }

  private getProcessLevelDetail(id: string): void {
    this.configService
      .getProcessDetail(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const data = res?.data?.data ?? res?.data ?? res;
          if (data && Object.keys(data).length > 0) {
            this.populateForm(data);
          }
        },
        error: (err: any) => {
          this.notificationService.error('common.somethingWentWrong', {
            fallback: err?.error?.message || 'Failed to load process level details',
          });
        },
      });
  }

  private populateForm(data: any): void {
    let parsedDate: Date | null = null;
    if (data.lastDateAmendment) {
      const d = new Date(data.lastDateAmendment);
      if (!isNaN(d.getTime())) {
        parsedDate = d;
      }
    }

    const toYesNo = (val: any): string => {
      if (val === true || val === 'YES' || val === 'Yes') return 'YES';
      return 'NO';
    };

    this.editForm.patchValue(
      {
        parameterCode: data.parameterCode || '',
        mainParameterId: data.mainParameterId ?? data.mainParameter?.id ?? data.mainParameter ?? null,
        subParameter: data.subParameter || data.parameterName || '',
        weightage: data.weightage !== undefined && data.weightage !== null ? Number(data.weightage) : null,
        parameterTypeId: data.parameterTypeId ?? data.parameterType?.id ?? data.parameterType ?? null,
        parameterAssessment: data.parameterAssessment || '',
        lastDateAmendment: parsedDate,
        hintForParameter: data.hintForParameter || '',
        domainId: data.domainId ?? data.domain?.id ?? data.domain ?? null,
        country: data.country ?? 'India',
        state: data.state ?? 'All',
        mandatory: toYesNo(data.mandatory),
        apiSourceId: data.apiSourceId ?? data.apiSource?.id ?? data.apiSource ?? null,
        apiUrl: data.apiUrl || '',
        responseTypeId: data.responseTypeId ?? data.responseType?.id ?? data.responseType ?? null,
        serviceId: data.serviceId ?? data.service?.id ?? data.service ?? null,
        subServiceId: data.subServiceId ?? data.subService?.id ?? data.subService ?? null,
        auditTaskApplicable: toYesNo(data.auditTaskApplicable),
        dataAnalysisApplicable: toYesNo(data.dataAnalysisApplicable),
        complianceAmendments: toYesNo(data.complianceAmendments),
        sourceId: data.sourceId ?? data.source?.id ?? data.source ?? null,
        overallGroupingValueId: data.overallGroupingValueId ?? data.overallGroupingValue?.id ?? data.overallGroupingValue ?? null,
        transport: toYesNo(data.transport),
        warehouse: toYesNo(data.warehouse),
        accessDataFromApi:
          data.accessDataFromApi === 'NA' || data.accessDataFromApi === 'N/A'
            ? 'N/A'
            : data.accessDataFromApi === 'YES' || data.accessDataFromApi === true
              ? 'YES'
              : 'NO',
        questions: data.questions || '',
        standardMandatory: data.standardMandatory ?? 'STANDARD',
        specialCommodityValueId: data.specialCommodityValueId ?? data.specialCommodityValue?.id ?? data.specialCommodityValue ?? null,
        productCategoryId: data.productCategoryId ?? data.productCategory?.id ?? data.productCategory ?? null,
        isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,

        // Legacy fields
        moduleId: data.moduleId ?? null,
        subModuleId: data.subModuleId ?? null,
        componentId: data.componentId ?? null,
        processScope: data.processScope || 'Company',
        parameterName: data.parameterName || data.subParameter || '',
        parameterValue: data.parameterValue || 'Standard',
        impact: data.impact || '',
        remark: data.remark || '',
      },
      { emitEvent: false },
    );

    if (data.moduleId) this.loadSubModules(data.moduleId);
    if (data.subModuleId) this.loadComponents(data.subModuleId);
    if (data.country) {
      this.configService
        .getStates(data.country)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((states) => {
          this.stateOptions.set(states);
          this.cdr.markForCheck();
        });
    }

    if (this.isReadOnly()) {
      this.editForm.disable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  private findOptionLabel(options: ConfigDropdownOption[], value: any): string | null {
    if (value === null || value === undefined) return null;
    const found = options.find((o) => o.value === value || o.label === value);
    return found?.label ?? (typeof value === 'string' ? value : null);
  }

  onSubmit(shouldExit: boolean = false): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      this.notificationService.warning('errorMessages.validationFailed', {
        fallback: 'Please correct validation errors before submitting.',
      });
      return;
    }

    const raw = this.editForm.getRawValue();

    // Reconcile payload for both backend Prisma model and UI display fields
    const payload: Record<string, any> = {
      // Core required legacy fields
      parameterName: raw.subParameter || raw.parameterName || '',
      parameterValue: raw.parameterValue || 'Standard',
      processScope: raw.processScope || 'Company',
      moduleId: raw.moduleId || null,
      subModuleId: raw.subModuleId || null,
      componentId: raw.componentId || null,
      impact: raw.impact || '',
      remark: raw.remark || '',

      // 30 Updated Fields
      parameterCode: raw.parameterCode || undefined,
      mainParameterId: raw.mainParameterId ?? null,
      mainParameter: this.findOptionLabel(this.mainParameterOptions(), raw.mainParameterId),
      subParameter: raw.subParameter || '',
      weightage: raw.weightage !== null && raw.weightage !== undefined ? Number(raw.weightage) : 0,
      parameterTypeId: raw.parameterTypeId ?? null,
      parameterType: this.findOptionLabel(this.parameterTypeOptions(), raw.parameterTypeId),
      parameterAssessment: raw.parameterAssessment || '',
      lastDateAmendment:
        raw.lastDateAmendment instanceof Date
          ? raw.lastDateAmendment.toISOString().split('T')[0]
          : raw.lastDateAmendment || null,
      hintForParameter: raw.hintForParameter || '',
      domainId: raw.domainId ?? null,
      domain: this.findOptionLabel(this.domainOptions(), raw.domainId),
      country: raw.country || 'India',
      state: raw.state || 'All',
      mandatory: raw.mandatory || 'NO',
      apiSourceId: raw.apiSourceId ?? null,
      apiSource: this.findOptionLabel(this.apiSourceOptions(), raw.apiSourceId),
      apiUrl: raw.apiUrl || '',
      responseTypeId: raw.responseTypeId ?? null,
      responseType: this.findOptionLabel(this.responseTypeOptions(), raw.responseTypeId),
      serviceId: raw.serviceId ?? null,
      service: this.findOptionLabel(this.serviceOptions(), raw.serviceId),
      subServiceId: raw.subServiceId ?? null,
      subService: this.findOptionLabel(this.subServiceOptions(), raw.subServiceId),
      auditTaskApplicable: raw.auditTaskApplicable || 'NO',
      dataAnalysisApplicable: raw.dataAnalysisApplicable || 'NO',
      complianceAmendments: raw.complianceAmendments || 'NO',
      sourceId: raw.sourceId ?? null,
      source: this.findOptionLabel(this.sourceOptions(), raw.sourceId),
      overallGroupingValueId: raw.overallGroupingValueId ?? null,
      overallGroupingValue: this.findOptionLabel(this.overallGroupingValueOptions(), raw.overallGroupingValueId),
      transport: raw.transport || 'NO',
      warehouse: raw.warehouse || 'NO',
      accessDataFromApi: raw.accessDataFromApi || 'NO',
      questions: raw.questions || '',
      standardMandatory: raw.standardMandatory || 'STANDARD',
      specialCommodityValueId: raw.specialCommodityValueId ?? null,
      specialCommodityValue: this.findOptionLabel(this.specialCommodityValueOptions(), raw.specialCommodityValueId),
      productCategoryId: raw.productCategoryId ?? null,
      productCategory: this.findOptionLabel(this.productCategoryOptions(), raw.productCategoryId),
      isActive: typeof raw.isActive === 'boolean' ? raw.isActive : raw.isActive === 'Yes' || raw.isActive === true,
    };

    const isEdit = this.mode() === 'edit' && !!this.processLevelId();
    this.isSubmitting.set(true);

    const request$ = isEdit
      ? this.configService.updateProcessLevel(String(this.processLevelId()), payload)
      : this.configService.addProcessLevel(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: any) => {
        this.isSubmitting.set(false);
        this.editForm.markAsPristine();

        this.notificationService.success('common.operationSuccess', {
          fallback: isEdit ? 'Process level updated successfully' : 'Process level added successfully',
        });

        if (!isEdit && res?.data?.parameterCode) {
          this.editForm.controls['parameterCode'].setValue(res.data.parameterCode);
        }

        if (shouldExit || isEdit) {
          this.onCancel();
        } else if (res?.data?.id) {
          this.processLevelId.set(res.data.id);
          this.mode.set('edit');
        }
      },
      error: (err: any) => {
        this.isSubmitting.set(false);
        this.notificationService.error('common.somethingWentWrong', {
          fallback: err?.error?.message || 'Failed to save process level',
        });
        this.cdr.markForCheck();
      },
    });
  }

  onCancel(): void {
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.MASTER_CONFIGS], {
      queryParams: { tab: 'process-level' },
    });
  }

  onReset(): void {
    if (this.processLevelId()) {
      this.getProcessLevelDetail(String(this.processLevelId()!));
    } else {
      this.editForm.reset({
        country: 'India',
        state: 'All',
        mandatory: 'NO',
        auditTaskApplicable: 'NO',
        dataAnalysisApplicable: 'NO',
        complianceAmendments: 'NO',
        transport: 'NO',
        warehouse: 'NO',
        accessDataFromApi: 'NO',
        standardMandatory: 'STANDARD',
        isActive: true,
        processScope: 'Company',
        parameterValue: 'Standard',
      });
    }
  }
}
