import { Component, Input, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, AbstractControl } from '@angular/forms';
import { FORM_FIELD_LABELS } from '@/shared/constant-data';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { ToastModule } from 'primeng/toast';
import { Router, ActivatedRoute } from '@angular/router';
import { MessageService } from 'primeng/api';
import { TranslationService } from '@/core/i18n/translation.service';
import { MasterDataService } from '@/pages/booking-request/services/master-data.service';

// ── Tab definitions (synced with real tabs in booking page) ─────────────────
export const BOOKING_FORM_TABS = [
  { key: 'tab_basic_info',        label: 'Basic Information',      step: 1 },
  { key: 'tab_article_list',      label: 'Articles',               step: 2 },
  { key: 'tab_goods_info',        label: 'Goods Information',      step: 3 },
  { key: 'tab_charges',           label: 'Charges',                step: 4 },
  { key: 'tab_booking_execution', label: 'Booking Execution Plan', step: 5 },
  { key: 'tab_br_cn',             label: 'BR/CN',                  step: 6 },
];

const TAB_LABEL_MAP: Record<string, string> = {
  ...BOOKING_FORM_TABS.reduce((acc, t) => ({ ...acc, [t.key]: t.label }), {}),
  tab_execution_plan: 'Booking Execution Plan', // legacy alias support
};

// ── Per-form tab label maps ────────────────────────────────────────────────────
export const FORM_TAB_LABELS: Record<string, Record<string, string>> = {
  BookingForm: TAB_LABEL_MAP,
  CN_Form:     TAB_LABEL_MAP,
  GHUForm:     TAB_LABEL_MAP,
};

@Component({
  selector: 'app-config-form',
  templateUrl: './config-form.component.html',
  styleUrls: ['./config-form.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    SelectModule,
    CheckboxModule,
    ButtonModule,
    InputTextModule,
    TooltipModule,
    ToastModule,
  ],
  providers: [MessageService],
})
export class ConfigFormComponent implements OnInit {
  @Input() initialConfig: any;

  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  isEditMode = false;
  returnUrl  = '/operations/config-list';

  configForm!: FormGroup;

  /** Human-readable labels for fields (used in "When field …" dropdown) */
  fieldLabels: Record<string, string> = {};
  /** Human-readable labels for tabs (used in "Target tab" dropdown) */
  tabLabels: Record<string, string>   = {};

  /** 0 = Field Rules panel  |  1 = Tab Rules panel */
  activeConfigTab = 0;

  // ── Static option lists ──────────────────────────────────────────────────
  formNameOptions = [
    { label: 'BookingForm', value: 'BookingForm' },
    { label: 'CN_Form', value: 'CN_Form' },
    { label: 'GHUForm',     value: 'GHUForm'},
  ];

  /** Shown as a top-level dropdown — only one type at a time */
  get configTypeOptions() {
    return [
      { label: this.t('label.fieldVisibilityRule', 'Field Visibility Rule'), value: 'field', icon: 'pi pi-th-large' },
      { label: this.t('label.tabVisibilityRule', 'Tab Visibility Rule'),   value: 'tab',   icon: 'pi pi-window-maximize' },
    ];
  }

  operatorOptions = [
    { label: 'AND', value: 'AND' },
    { label: 'OR',  value: 'OR'  },
  ];

  conditionOperatorOptions = [
    { label: 'EQUALS',     value: 'EQUALS'     },
    { label: 'IN',         value: 'IN'         },
    { label: 'NOT_EQUALS', value: 'NOT_EQUALS' },
    { label: 'NOT_IN',     value: 'NOT_IN'     },
  ];

  // ── Computed option lists ─────────────────────────────────────────────────

  /**
   * "When field …" / "Target field" dropdown.
   * Driven by the selected formName.
   */
  get fieldDropdownOptions(): { label: string; value: string }[] {
    const formName = this.configForm?.get('formName')?.value;
    if (!formName) return [];
    const labels = FORM_FIELD_LABELS[formName] ?? {};
    return Object.keys(labels).map(k => ({ label: labels[k], value: k }));
  }

  get targetFieldOptions(): { label: string; value: string }[] {
    return this.fieldDropdownOptions;
  }

  /**
   * "Target tab" dropdown for Tab Rules.
   *
   * FIX: falls back to 'BookingForm' when no formName is selected yet,
   * so the dropdown is never empty when the Tab Rules panel is open.
   */
  get targetTabOptions(): { label: string; value: string }[] {
    return BOOKING_FORM_TABS.map(t => ({ label: t.label, value: t.key }));
  }

  // ── FormArray getters ─────────────────────────────────────────────────────
  get fields(): FormArray { return this.configForm.get('fields') as FormArray; }
  get tabs():   FormArray { return this.configForm.get('tabs')   as FormArray; }

  getConditions(group: AbstractControl): FormArray {
    return group.get('conditions') as FormArray;
  }

  constructor(
    private fb:                FormBuilder,
    private router:            Router,
    private route:             ActivatedRoute,
    private messageService:    MessageService,
    private masterDataService: MasterDataService,
  ) {}

  // ────────────────────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.configForm = this.fb.group({
      formName:   ['BookingForm', Validators.required], // default — ensures tab list is populated immediately
      configType: ['field'],
      fields:     this.fb.array([]),
      tabs:       this.fb.array([]),
    });

    // Keep label maps in sync when formName changes
    this.configForm.get('formName')!.valueChanges.subscribe((name: string) => {
      this.fieldLabels = FORM_FIELD_LABELS[name] ?? {};
      this.tabLabels   = FORM_TAB_LABELS[name]   ?? FORM_TAB_LABELS['BookingForm'] ?? {};
    });

    // Keep activeConfigTab in sync with configType control
    this.configForm.get('configType')!.valueChanges.subscribe((type: string) => {
      this.activeConfigTab = type === 'tab' ? 1 : 0;
    });

    // Seed label maps for the default 'BookingForm'
    this.fieldLabels = FORM_FIELD_LABELS['BookingForm'] ?? {};
    this.tabLabels   = FORM_TAB_LABELS['BookingForm']   ?? {};

    // Edit mode: patch from existing config; else start with one empty field rule
    const navState = this.initialConfig ?? history.state?.initialConfig;
    if (navState?.key || navState?.tabKey) {
      this.isEditMode = true;
      this.patchForm(navState);
    } else {
      this.addField();
    }
  }


  // ── Config-type selector ─────────────────────────────────────────────────

  /** Called from the header dropdown (value = 'field' | 'tab') */
  onConfigTypeDropdownChange(value: string): void {
    this.activeConfigTab = value === 'tab' ? 1 : 0;
    this.configForm.patchValue({ configType: value });
    if (value === 'tab') { this.fields.clear(); if (!this.tabs.length) this.addTab(); }
    else                        { this.tabs.clear();   if (!this.fields.length) this.addField(); }
  }

  get activeConfigType(): string {
    return this.configForm?.get('configType')?.value ?? 'field';
  }

  // ── Field rules ───────────────────────────────────────────────────────────
  addField(): void {
    this.fields.push(this.fb.group({
      key:        ['', Validators.required],
      visible:    [true],
      operator:   ['AND'],
      conditions: this.fb.array([this.createCondition()]),
    }));
  }

  removeField(index: number): void { this.fields.removeAt(index); }

  // ── Tab rules ─────────────────────────────────────────────────────────────
  addTab(): void {
    this.tabs.push(this.fb.group({
      key:        ['', Validators.required],
      visible:    [true],
      operator:   ['AND'],
      conditions: this.fb.array([this.createCondition()]),
    }));
  }

  removeTab(index: number): void { this.tabs.removeAt(index); }

  // ── Conditions ────────────────────────────────────────────────────────────
  createCondition(): FormGroup {
    return this.fb.group({
      field:    ['', Validators.required],
      operator: ['EQUALS'],
      value:    ['', Validators.required],
    });
  }

  addCondition(groupIndex: number, isTab = false): void {
    const arr = isTab ? this.tabs : this.fields;
    (arr.at(groupIndex).get('conditions') as FormArray).push(this.createCondition());
  }

  removeCondition(groupIndex: number, condIndex: number, isTab = false): void {
    const arr = isTab ? this.tabs : this.fields;
    (arr.at(groupIndex).get('conditions') as FormArray).removeAt(condIndex);
  }

  // ── Patch form from existing config ──────────────────────────────────────
  patchForm(config: any): void {
    const formName    = config.formName ?? 'BookingForm';
    const isTabConfig = !!(config.tabKey || config.configType === 'tab');

    this.configForm.patchValue({
      formName,
      configType: isTabConfig ? 'tab' : 'field',
    });

    this.fieldLabels     = FORM_FIELD_LABELS[formName] ?? {};
    this.tabLabels       = FORM_TAB_LABELS[formName]   ?? {};
    this.activeConfigTab = isTabConfig ? 1 : 0;

    const targetArray = isTabConfig ? this.tabs : this.fields;
    targetArray.clear();

    const configs = Array.isArray(config) ? config : [config];
    configs.forEach((item: any) => {
      const itemKey = item.key ?? item.tabKey ?? '';
      const group   = this.fb.group({
        key:        [itemKey, Validators.required],
        visible:    [item.visible ?? true],
        operator:   [item.operator ?? 'AND'],
        conditions: this.fb.array([]),
      });
      this._patchConditions(group, item.condition);
      targetArray.push(group);
    });
  }

  private _patchConditions(group: FormGroup, condition: any): void {
    if (!condition) return;
    const condArr = group.get('conditions') as FormArray;

    if (condition.rules && Array.isArray(condition.rules)) {
      condition.rules.forEach((r: any) => condArr.push(this._buildCondGroup(r)));
    } else if (Array.isArray(condition)) {
      condition.forEach((c: any) => condArr.push(this._buildCondGroup(c)));
    } else if (condition.conditions && Array.isArray(condition.conditions)) {
      condition.conditions.forEach((c: any) => condArr.push(this._buildCondGroup(c)));
    } else if (condition.field) {
      condArr.push(this._buildCondGroup(condition));
    }
  }

  private _buildCondGroup(cond: any): FormGroup {
    let val = cond.value;
    if (Array.isArray(val)) val = val.length > 0 ? val[0] : '';
    val = val ?? '';
    const op = cond.operator === 'EQUAL' ? 'EQUALS' : (cond.operator ?? 'EQUALS');
    return this.fb.group({
      field:    [cond.key ?? cond.field ?? '', Validators.required],
      operator: [op],
      value:    [val, Validators.required],
    });
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  saveConfig(): void {
    this.configForm.markAllAsTouched();
    if (this.configForm.invalid) {
      this.messageService.add({ severity: 'warn', summary: this.t('common.validation', 'Validation'), detail: this.t('errorMessages.fillRequiredFields', 'Please fill all required fields') });
      return;
    }

    const formValue = this.configForm.value;
    const isTabMode = formValue.configType === 'tab';
    const sourceArr = isTabMode ? formValue.tabs : formValue.fields;

    const config = sourceArr.map((item: any) => {
      const condition = this._buildConditionPayload(item);
      const base: any = {
        formName:   formValue.formName,
        configType: formValue.configType,
        visible:    item.visible,
        condition,
      };
      if (isTabMode) { base.tabKey = item.key; }
      else           { base.key    = item.key; }
      return base;
    });

    const payload    = config.length === 1 ? config[0] : config;
    const editConfig = window.history.state?.initialConfig ?? this.initialConfig;

    const onSuccess = (detail: string) => {
      this.messageService.add({ severity: 'success', summary: this.t('common.success', 'Success'), detail });
      this.router.navigate([this.returnUrl]);
    };
    
    const onError = () =>{
      // this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to save configuration.' });
    }

    if (editConfig?.id) {
      this.masterDataService.updateConfigFormList(payload, editConfig.id)
        .subscribe({ next: () => onSuccess(this.t('errorMessages.configurationUpdatedSuccess', 'Configuration updated successfully.')), error: onError });
    } else {
      this.masterDataService.getDynamicFormConfig(payload)
        .subscribe({ next: () => onSuccess(this.t('errorMessages.configurationSavedSuccess', 'Configuration saved successfully.')), error: onError });
    }
  }

  private _buildConditionPayload(item: any): any {
    const conditions = item.conditions ?? [];
    if (conditions.length === 0) return undefined;

    if (conditions.length === 1) {
      const c = conditions[0];
      return {
        operator: c.operator,
        field:    c.field,
        value:    Array.isArray(c.value) ? c.value : [c.value],
      };
    }

    return {
      operator: item.operator,
      rules: conditions.map((c: any) => ({
        operator: c.operator,
        field:    c.field,
        value:    Array.isArray(c.value) ? c.value : [c.value],
      })),
    };
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  onCancel(): void { this.router.navigate([this.returnUrl]); }

  onReset(): void {
    this.configForm.patchValue({ formName: 'BookingForm', configType: 'field' });
    this.fields.clear();
    this.tabs.clear();
    this.addField();
    this.activeConfigTab = 0;
  }

  getFieldLabel(key: string): string { return this.fieldLabels[key] ?? key; }
  getTabLabel(key: string):   string { return this.tabLabels[key]   ?? key; }
}