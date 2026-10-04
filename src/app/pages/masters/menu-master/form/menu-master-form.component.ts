import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  DropdownOption,
  FormFieldComponent,
  FormShellComponent,
  LazyDropdownComponent,
} from '@/shared';
import {
  ComponentItem,
  CreateComponentPayload,
  getComponentTypeMappingRules,
  UpdateComponentPayload,
} from '../menu-master.models';
import { DropdownItem, MenuMasterService } from '../menu-master.service';

/**
 * Menu Master (Component Domain) Form Component (Add / Edit / View).
 * Implements confirmed TMS hierarchy, validation, payload, and lookup behavior:
 * - Internal master: 'component'.
 * - Dynamic dependent lookups:
 *   - ComponentType -> quick/search-generalCode (codeType: 'ComponentType')
 *   - ModuleName -> quick/search-generalCode (mapped codeType)
 *   - ComponentName -> quick/search-generalCode (mapped codeType)
 *   - ParentId -> component/search-component (mapped parentComponentType)
 * - Hierarchy rules:
 *   - hasParent & hasRoute = true for Sub-Module, Component, Sub-Component; false for Module.
 *   - When componentType changes outside initial population: clears moduleName, componentName, parentId.
 * - Mobile rules:
 *   - mobileIcon required when mobile=true.
 *   - mobileRouteLink required when mobile=true && hasRoute=true.
 * - Payload construction:
 *   - Removes only null, undefined, and empty string (''). Retains false and 0.
 * - View-only mode disables form and shows read-only close action.
 */
export const DEFAULT_COMPONENT_TYPE_OPTIONS: DropdownOption[] = [
  { label: 'Module', value: 'Module' },
  { label: 'Sub-Module', value: 'Sub-Module' },
  { label: 'Component', value: 'Component' },
  { label: 'Sub-Component', value: 'Sub-Component' },
];

@Component({
  selector: 'app-menu-master-form',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    LazyDropdownComponent,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    CheckboxModule,
    TranslatePipe,
  ],
  templateUrl: './menu-master-form.component.html',
  styleUrl: './menu-master-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuMasterFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly menuMasterService = inject(MenuMasterService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  // ── Form State Signals ──────────────────────────────────────────────────────
  readonly mode = signal<FormNavigationMode>('add');
  readonly isReadOnly = computed(() => this.mode() === 'view');
  readonly returnUrl = signal<string>(ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.LIST);
  readonly menuId = signal<string | number | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly isLoadingDetail = signal<boolean>(false);

  // ── Lookup Options Signals ──────────────────────────────────────────────────
  readonly componentTypeOptions = signal<DropdownOption[]>(DEFAULT_COMPONENT_TYPE_OPTIONS);
  readonly moduleOptions = signal<DropdownOption[]>([]);
  readonly componentOptions = signal<DropdownOption[]>([]);
  readonly parentOptions = signal<DropdownOption[]>([]);

  readonly selectedComponentTypeOption = signal<DropdownOption | null>(null);
  readonly selectedModuleOption = signal<DropdownOption | null>(null);
  readonly selectedComponentOption = signal<DropdownOption | null>(null);
  readonly selectedParentOption = signal<DropdownOption | null>(null);

  readonly isLoadingComponentType = signal<boolean>(false);
  readonly isLoadingModule = signal<boolean>(false);
  readonly isLoadingComponent = signal<boolean>(false);
  readonly isLoadingParent = signal<boolean>(false);

  // ── Hierarchy State Computed Signals ────────────────────────────────────────
  readonly componentType = signal<string>('');
  readonly isMobileEnabled = signal<boolean>(false);

  readonly hierarchyRules = computed(() => getComponentTypeMappingRules(this.componentType()));
  readonly hasParent = computed(() => this.hierarchyRules().hasParent);
  readonly hasRoute = computed(() => this.hierarchyRules().hasRoute);

  // ── Flag to prevent valueChanges clearing during form population ────────────
  private isPopulating = false;
  private originalDetailData: ComponentItem | null = null;

  // ── Reactive Form ───────────────────────────────────────────────────────────
  readonly form: FormGroup = this.fb.group({
    componentType: [null, [Validators.required]],
    moduleName: [null, [Validators.required]],
    componentName: [null, [Validators.required]],
    orderNo: [null, [Validators.required, Validators.min(0)]],
    parentId: [null],
    routeLink: [''],
    icon: ['', [Validators.required]],
    description: ['', [Validators.required]],
    mobile: [false],
    mobileRouteLink: [''],
    mobileIcon: [''],
    web: [true],
    bulkUpload: [false],
  });

  readonly pageTitle = computed(() => {
    const base = this.translationService.translate('navbar.menuMaster', 'Menu Master');
    if (this.mode() === 'view') {
      return `${base} - ${this.translationService.translate('buttons.viewOnly', 'View Only')}`;
    }
    if (this.mode() === 'edit') {
      return `${base} - ${this.translationService.translate('buttons.editMode', 'Edit Mode')}`;
    }
    return base;
  });

  readonly saveButtonLabel = computed(() => {
    return this.mode() === 'edit'
      ? this.translationService.translate('buttons.update', 'Update')
      : this.translationService.translate('buttons.save', 'Save');
  });

  ngOnInit(): void {
    this.extractNavigationState();
    this.loadComponentTypeOptions();
    this.setupFormSubscriptions();
  }

  canDeactivate(): boolean {
    if (this.isReadOnly() || this.isSubmitting()) {
      return true;
    }
    return !this.form.dirty;
  }

  // ── Navigation State Extraction ─────────────────────────────────────────────
  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as
      | (FormNavigationState<ComponentItem> & { master?: string })
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as (FormNavigationState<ComponentItem> & { master?: string; info?: any; row?: any }) | null;

    const info = navState ?? historyState?.info ?? historyState ?? {};
    const fallbackRow = historyState?.row ?? info?.initialValue ?? {};

    // 1. Determine mode
    const routeId = this.route.snapshot?.paramMap?.get('id');
    const queryMode = this.route.snapshot?.queryParamMap?.get('mode') as FormNavigationMode | null;

    if (queryMode) {
      this.mode.set(queryMode);
    } else if (info?.viewOnly || info?.mode === 'view') {
      this.mode.set('view');
    } else if (routeId || info?.mode === 'edit' || (fallbackRow && fallbackRow.id)) {
      this.mode.set('edit');
    } else {
      this.mode.set('add');
    }

    // 2. Determine returnUrl
    const retUrl = info?.returnUrl || ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.LIST;
    this.returnUrl.set(retUrl);

    // 3. Determine ID
    const entityId = routeId || info?.id || fallbackRow?.id;
    if (entityId) {
      this.menuId.set(entityId);
      if (fallbackRow && fallbackRow.id) {
        this.originalDetailData = fallbackRow;
      }
      this.loadMenuMasterDetail(entityId, fallbackRow);
    } else {
      this.updateConditionalValidators();
    }

    if (this.isReadOnly()) {
      this.form.disable({ emitEvent: false });
    }
  }

  // ── Form Subscriptions ──────────────────────────────────────────────────────
  private setupFormSubscriptions(): void {
    // 1. ComponentType changes
    this.form
      .get('componentType')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((compType: unknown) => {
        const selectedType = typeof compType === 'object' && compType !== null
          ? String((compType as any).value ?? (compType as any).codeValue ?? (compType as any).label ?? '')
          : String(compType || '');

        this.componentType.set(selectedType);

        if (!this.isPopulating) {
          // Clear dependent fields when componentType changes outside populateForm
          this.form.get('moduleName')?.reset(null);
          this.form.get('componentName')?.reset(null);
          this.form.get('parentId')?.reset(null);

          const rules = getComponentTypeMappingRules(selectedType);
          if (!rules.hasRoute) {
            this.form.get('routeLink')?.reset('');
            this.form.get('mobileRouteLink')?.reset('');
          }

          this.selectedModuleOption.set(null);
          this.selectedComponentOption.set(null);
          this.selectedParentOption.set(null);

          this.moduleOptions.set([]);
          this.componentOptions.set([]);
          this.parentOptions.set([]);

          if (selectedType) {
            this.loadDependentOptions(selectedType);
          }
        }

        this.updateConditionalValidators();
      });

    // 2. Mobile checkbox changes
    this.form
      .get('mobile')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isMobile: boolean | null) => {
        this.isMobileEnabled.set(!!isMobile);
        if (!isMobile && !this.isPopulating) {
          this.form.get('mobileIcon')?.reset('');
          this.form.get('mobileRouteLink')?.reset('');
        }
        this.updateConditionalValidators();
      });
  }

  // ── Conditional Validation Updates ──────────────────────────────────────────
  updateConditionalValidators(): void {
    const compType = this.componentType();
    const isMobile = this.isMobileEnabled();
    const rules = getComponentTypeMappingRules(compType);

    const parentCtrl = this.form.get('parentId');
    const routeCtrl = this.form.get('routeLink');
    const mobileIconCtrl = this.form.get('mobileIcon');
    const mobileRouteCtrl = this.form.get('mobileRouteLink');

    // parentId: required when hasParent is true
    if (rules.hasParent) {
      parentCtrl?.setValidators([Validators.required]);
    } else {
      parentCtrl?.clearValidators();
    }
    parentCtrl?.updateValueAndValidity({ emitEvent: false });

    // routeLink: required when hasRoute is true
    if (rules.hasRoute) {
      routeCtrl?.setValidators([Validators.required]);
    } else {
      routeCtrl?.clearValidators();
    }
    routeCtrl?.updateValueAndValidity({ emitEvent: false });

    // mobileIcon: required when mobile is true
    if (isMobile) {
      mobileIconCtrl?.setValidators([Validators.required]);
    } else {
      mobileIconCtrl?.clearValidators();
    }
    mobileIconCtrl?.updateValueAndValidity({ emitEvent: false });

    // mobileRouteLink: required when mobile=true && hasRoute=true
    if (isMobile && rules.hasRoute) {
      mobileRouteCtrl?.setValidators([Validators.required]);
    } else {
      mobileRouteCtrl?.clearValidators();
    }
    mobileRouteCtrl?.updateValueAndValidity({ emitEvent: false });
  }

  // ── Lookup Loading ──────────────────────────────────────────────────────────
  loadComponentTypeOptions(search?: string): void {
    this.isLoadingComponentType.set(true);
    this.menuMasterService
      .searchGeneralCodes('ComponentType', search)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          if (items && items.length > 0) {
            this.componentTypeOptions.set(items);
          } else if (!search) {
            this.componentTypeOptions.set(DEFAULT_COMPONENT_TYPE_OPTIONS);
          }
          this.isLoadingComponentType.set(false);
        },
        error: () => {
          if (!search) {
            this.componentTypeOptions.set(DEFAULT_COMPONENT_TYPE_OPTIONS);
          }
          this.isLoadingComponentType.set(false);
        },
      });
  }

  onComponentTypeSelected(option: any): void {
    const val = typeof option === 'object' && option !== null
      ? (option.value ?? option.codeValue ?? option.label ?? '')
      : (option ?? '');
    if (val) {
      this.form.get('componentType')?.setValue(val);
      this.componentType.set(String(val));
      this.updateConditionalValidators();
    }
  }

  loadDependentOptions(compType: string): void {
    const rules = getComponentTypeMappingRules(compType);

    // Module Options
    this.loadModuleOptions(rules.moduleCodeType);

    // Component Options
    this.loadComponentOptions(rules.componentCodeType);

    // Parent Options
    if (rules.hasParent) {
      this.loadParentOptions(rules.parentComponentType);
    }
  }

  loadModuleOptions(codeType: string, search?: string): void {
    this.isLoadingModule.set(true);
    this.menuMasterService
      .searchGeneralCodes(codeType, search)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.moduleOptions.set(items);
          this.isLoadingModule.set(false);
        },
        error: () => this.isLoadingModule.set(false),
      });
  }

  loadComponentOptions(codeType: string, search?: string): void {
    this.isLoadingComponent.set(true);
    this.menuMasterService
      .searchGeneralCodes(codeType, search)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.componentOptions.set(items);
          this.isLoadingComponent.set(false);
        },
        error: () => this.isLoadingComponent.set(false),
      });
  }

  loadParentOptions(parentType?: string, search?: string): void {
    this.isLoadingParent.set(true);
    this.menuMasterService
      .searchParentComponents(parentType, search)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.parentOptions.set(items);
          this.isLoadingParent.set(false);
        },
        error: () => this.isLoadingParent.set(false),
      });
  }

  // ── Detail Loading & Form Population ────────────────────────────────────────
  private loadMenuMasterDetail(id: string | number, fallbackRow?: any): void {
    this.isLoadingDetail.set(true);

    this.menuMasterService
      .getMenuMasterDetail(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.isLoadingDetail.set(false);
          const detail = data || fallbackRow;
          this.originalDetailData = detail;
          this.populateForm(detail);
        },
        error: () => {
          this.isLoadingDetail.set(false);
          if (fallbackRow && fallbackRow.id) {
            this.originalDetailData = fallbackRow;
            this.populateForm(fallbackRow);
          }
        },
      });
  }

  populateForm(data: ComponentItem): void {
    if (!this.originalDetailData) {
      this.originalDetailData = data;
    }
    this.isPopulating = true;

    const parentIdVal = data.parentId ?? data.parent?.id ?? null;
    const compType = data.componentType || '';

    this.componentType.set(compType);
    this.isMobileEnabled.set(!!data.mobile);

    // Setup selected option objects for dropdown displays
    if (data.componentType) {
      this.selectedComponentTypeOption.set({ label: data.componentType, value: data.componentType });
    }
    if (data.moduleName) {
      this.selectedModuleOption.set({ label: data.moduleName, value: data.moduleName });
    }
    if (data.componentName) {
      this.selectedComponentOption.set({ label: data.componentName, value: data.componentName });
    }
    if (parentIdVal) {
      const parentLabel = data.parent?.componentName || String(parentIdVal);
      this.selectedParentOption.set({ label: parentLabel, value: parentIdVal });
    }

    // Load dependent lookup options for the populated type
    if (compType) {
      this.loadDependentOptions(compType);
    }

    this.form.patchValue({
      componentType: data.componentType || null,
      moduleName: data.moduleName || null,
      componentName: data.componentName || null,
      orderNo: data.orderNo ?? 0,
      parentId: parentIdVal,
      routeLink: data.routeLink ?? '',
      icon: data.icon ?? '',
      description: data.description ?? '',
      mobile: !!data.mobile,
      mobileRouteLink: data.mobileRouteLink ?? '',
      mobileIcon: data.mobileIcon ?? '',
      web: data.web !== undefined ? !!data.web : true,
      bulkUpload: !!data.bulkUpload,
    });

    this.updateConditionalValidators();

    if (this.isReadOnly()) {
      this.form.disable({ emitEvent: false });
    }

    this.isPopulating = false;
  }

  // ── Payload Compaction & Submission ─────────────────────────────────────────

  /**
   * Builds cleaned payload removing only null, undefined, and empty string ('').
   * Retains false and 0 per confirmed TMS contract.
   */
  cleanPayload(raw: Record<string, any>): Record<string, any> {
    const payload: Record<string, any> = {};

    for (const key of Object.keys(raw)) {
      const val = raw[key];
      if (val !== null && val !== undefined && val !== '') {
        payload[key] = val;
      }
    }

    return payload;
  }

  onSubmit(): void {
    if (this.isReadOnly()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = this.cleanPayload(raw) as CreateComponentPayload;

    if (!this.hasRoute()) {
      delete payload.routeLink;
      delete payload.mobileRouteLink;
      delete (payload as any).parentId;
    }
    if (!this.isMobileEnabled()) {
      delete payload.mobileIcon;
      delete payload.mobileRouteLink;
    }

    this.isSubmitting.set(true);

    if (this.mode() === 'edit' && this.menuId()) {
      this.menuMasterService
        .updateMenuMaster(this.menuId()!, payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'success',
              summary: this.translationService.translate('dialogs.successTitle', 'Success'),
              detail: res?.message || this.translationService.translate(
                'dialogs.menuMasterUpdateSuccess',
                'Component updated successfully',
              ),
            });
            void this.router.navigateByUrl(this.returnUrl());
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
              detail: err?.error?.message || this.translationService.translate(
                'common.somethingWentWrong',
                'Failed to update component',
              ),
            });
          },
        });
    } else {
      this.menuMasterService
        .addMenuMaster(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'success',
              summary: this.translationService.translate('dialogs.successTitle', 'Success'),
              detail: res?.message || this.translationService.translate(
                'dialogs.menuMasterSaveSuccess',
                'Component created successfully',
              ),
            });
            void this.router.navigateByUrl(this.returnUrl());
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
              detail: err?.error?.message || this.translationService.translate(
                'common.somethingWentWrong',
                'Failed to create component',
              ),
            });
          },
        });
    }
  }

  onReset(): void {
    if (this.mode() === 'edit' && this.originalDetailData) {
      this.populateForm(this.originalDetailData);
    } else {
      this.isPopulating = true;
      this.form.reset({
        componentType: null,
        moduleName: null,
        componentName: null,
        orderNo: null,
        parentId: null,
        routeLink: '',
        icon: '',
        description: '',
        mobile: false,
        mobileRouteLink: '',
        mobileIcon: '',
        web: true,
        bulkUpload: false,
      });

      this.componentType.set('');
      this.isMobileEnabled.set(false);

      this.selectedComponentTypeOption.set(null);
      this.selectedModuleOption.set(null);
      this.selectedComponentOption.set(null);
      this.selectedParentOption.set(null);

      this.moduleOptions.set([]);
      this.componentOptions.set([]);
      this.parentOptions.set([]);

      this.updateConditionalValidators();
      this.isPopulating = false;
    }
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
