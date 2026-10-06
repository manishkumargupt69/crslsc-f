import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { distinctUntilChanged } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TooltipModule } from 'primeng/tooltip';
import { FormNavigationMode } from '@/core/guards/guard.models';
import { TranslatePipe } from '@/core/i18n';
import { FormFieldComponent, FormShellComponent } from '@/shared/components';
import { PhoneInputComponent } from '../phone-input/phone-input.component';
import {
  DynamicFieldChangeEvent,
  DynamicFieldConfig,
  DynamicFormSchema,
  DynamicSelectOption,
} from './dynamic-form.models';
import { DynamicOptionsService } from './dynamic-options.service';
import { MasterFieldConfigService } from './master-field-config.service';

/**
 * Standardized Dynamic Form Engine Component.
 * Follows AGENTS.md Rule 3 (Form Shell & Field Wrappers) and Rule 8 (Dynamic Forms & FormArray).
 */
@Component({
  selector: 'app-dynamic-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    SelectModule,
    MultiSelectModule,
    DatePickerModule,
    CheckboxModule,
    ToggleSwitchModule,
    TooltipModule,
    TranslatePipe,
    PhoneInputComponent,
  ],
  templateUrl: './dynamic-form.component.html',
  styleUrl: './dynamic-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly masterFieldConfigService = inject(MasterFieldConfigService);
  private readonly dynamicOptionsService = inject(DynamicOptionsService);

  // ── Inputs (Signals) ────────────────────────────────────────────────────────
  readonly schemaKey = input<string>();
  readonly schema = input<DynamicFormSchema>();
  readonly initialValue = input<Record<string, any>>({});
  readonly mode = input<FormNavigationMode>('add');
  readonly loading = input<boolean>(false);
  readonly title = input<string>();
  readonly subtitle = input<string>();
  readonly company = input<string>();
  readonly backUrl = input<string>();
  readonly showSave = input<boolean | null>(null);
  readonly showSaveAndExit = input<boolean>(true);
  readonly showSubmit = input<boolean>(false);
  readonly showSubmitButton = input<boolean>(false);
  readonly saveLabel = input<string>();
  readonly saveAndExitLabel = input<string>();
  readonly submitLabel = input<string>();

  // ── Outputs (Signals) ───────────────────────────────────────────────────────
  readonly formSave = output<Record<string, any>>();
  readonly formSaveAndStay = output<Record<string, any>>();
  readonly formSaveAndExit = output<Record<string, any>>();
  readonly formSubmit = output<Record<string, any>>();
  readonly formCancel = output<void>();
  readonly formReset = output<void>();
  readonly fieldChange = output<DynamicFieldChangeEvent>();

  // ── State ───────────────────────────────────────────────────────────────────
  readonly form: FormGroup = this.fb.group({});
  readonly optionsMap = signal<Map<string, DynamicSelectOption[]>>(new Map());

  private lastAppliedSchema: DynamicFormSchema | null = null;
  private lastPatchedValue: any = null;
  private lastAppliedMode: FormNavigationMode | null = null;

  /**
   * Computed active schema - automatically stays in sync with schema() or schemaKey()
   */
  readonly currentSchema = computed<DynamicFormSchema | null>(() => {
    const explicit = this.schema();
    if (explicit) return explicit;
    const key = this.schemaKey();
    if (key) {
      return this.masterFieldConfigService.getSchema(key) ?? null;
    }
    return null;
  });

  readonly resolvedTitle = computed(
    () => this.title() || this.currentSchema()?.titleKey || 'common.details',
  );
  readonly resolvedSubtitle = computed(
    () => this.subtitle() || this.currentSchema()?.subtitleKey || '',
  );

  constructor() {
    // 1. Reactively generate form controls ONLY when the schema itself changes
    effect(() => {
      const schema = this.currentSchema();
      if (schema && schema !== this.lastAppliedSchema) {
        this.lastAppliedSchema = schema;
        untracked(() => {
          this.applySchema(schema);
          const values = this.initialValue();
          if (values && Object.keys(values).length > 0) {
            this.patchInitialValues(values);
            this.lastPatchedValue = values;
          }
          const mode = this.mode();
          this.applyMode(mode);
          this.lastAppliedMode = mode;
        });
      }
    });

    // 2. Reactively patch initial values when initialValue signal updates asynchronously
    effect(() => {
      const values = this.initialValue();
      if (
        this.lastAppliedSchema &&
        values &&
        Object.keys(values).length > 0 &&
        values !== this.lastPatchedValue
      ) {
        this.lastPatchedValue = values;
        untracked(() => {
          this.patchInitialValues(values);
        });
      }
    });

    // 3. Reactively update form disabled/enabled state when navigation mode changes
    effect(() => {
      const mode = this.mode();
      if (this.lastAppliedSchema && mode !== this.lastAppliedMode) {
        this.lastAppliedMode = mode;
        untracked(() => {
          this.applyMode(mode);
        });
      }
    });
  }

  // ── Schema & Form Generation ────────────────────────────────────────────────

  initForm(): void {
    const schema = this.currentSchema();
    if (schema) {
      this.lastAppliedSchema = schema;
      this.applySchema(schema);
      const values = this.initialValue();
      if (values && Object.keys(values).length > 0) {
        this.patchInitialValues(values);
        this.lastPatchedValue = values;
      }
      const mode = this.mode();
      this.applyMode(mode);
      this.lastAppliedMode = mode;
    }
  }

  private applyMode(mode: FormNavigationMode): void {
    if (mode === 'view') {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
  }

  readonly minDobDate = new Date(1900, 0, 1);
  readonly maxDobDate = new Date(
    new Date().getFullYear() - 18,
    new Date().getMonth(),
    new Date().getDate(),
  );

  private applySchema(schema: DynamicFormSchema): void {
    // Clear existing controls
    Object.keys(this.form.controls).forEach((key) => {
      this.form.removeControl(key);
    });

    for (const group of schema.groups) {
      for (const field of group.fields) {
        const control = new FormControl(
          {
            value:
              field.defaultValue ??
              (field.type === 'switch' || field.type === 'checkbox' ? false : null),
            disabled: !!field.disabled,
          },
          this.buildValidators(field),
        );
        this.form.addControl(field.name, control);

        if (
          field.type === 'phone' &&
          field.countryControlName &&
          !this.form.contains(field.countryControlName)
        ) {
          this.form.addControl(field.countryControlName, new FormControl(''));
        }

        // Listen for value changes and emit fieldChange event
        control.valueChanges
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((val) => {
            this.fieldChange.emit({ field: field.name, value: val });
          });

        // Text transformations (e.g. firstLetterUpper, uppercase, lowercase)
        if (field.transformType) {
          control.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((val) => {
              if (typeof val !== 'string' || !val) return;
              let transformed = val;
              if (field.transformType === 'firstLetterUpper') {
                transformed = val.charAt(0).toUpperCase() + val.slice(1);
              } else if (field.transformType === 'uppercase') {
                transformed = val.toUpperCase();
              } else if (field.transformType === 'lowercase') {
                transformed = val.toLowerCase();
              }
              if (transformed !== val) {
                control.setValue(transformed, { emitEvent: false });
              }
            });
        }

        // Preload options for dropdowns (excluding dependent dropdowns whose parent is not yet set)
        if ((field.type === 'select' || field.type === 'multiselect') && !field.dependsOn) {
          this.loadFieldOptions(field);
        }
      }
    }

    // Set up cascading / dependent dropdowns
    this.setupFieldDependencies(schema);

    // Special Employee dynamics: auto fullName and autoCodeGenerated toggle
    if (schema.schemaKey === 'employee') {
      const updateFullName = () => {
        const first = (this.form.get('firstName')?.value || '').trim();
        const mid = (this.form.get('middleName')?.value || '').trim();
        const last = (this.form.get('lastName')?.value || '').trim();
        const full = mid ? `${first} ${mid} ${last}`.trim() : `${first} ${last}`.trim();
        this.form.get('fullName')?.setValue(full, { emitEvent: false });
      };
      this.form.get('firstName')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(updateFullName);
      this.form.get('middleName')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(updateFullName);
      this.form.get('lastName')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(updateFullName);

      const autoCodeCtrl = this.form.get('autoCodeGenerated');
      const codeCtrl = this.form.get('employeeCode');
      if (autoCodeCtrl && codeCtrl) {
        const handleAutoCode = (isAuto: boolean) => {
          if (isAuto) {
            codeCtrl.clearValidators();
          } else {
            codeCtrl.setValidators([Validators.required, Validators.maxLength(50)]);
          }
          codeCtrl.updateValueAndValidity({ emitEvent: false });
        };
        handleAutoCode(autoCodeCtrl.value ?? true);
        autoCodeCtrl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
          handleAutoCode(val ?? true);
        });
      }
    }

    // Special Client dynamics: uppercase tax fields and capitalized names
    if (schema.schemaKey === 'client' || schema.schemaKey === 'client-master') {
      const panCtrl = this.form.get('panNo');
      const gstCtrl = this.form.get('gstNo');
      const tanCtrl = this.form.get('tanNo');

      [panCtrl, gstCtrl, tanCtrl].forEach((ctrl) => {
        ctrl?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((v) => {
          if (typeof v === 'string' && v !== v.toUpperCase()) {
            ctrl.setValue(v.toUpperCase(), { emitEvent: false });
          }
        });
      });

      const nameCtrl = this.form.get('name');
      const dispCtrl = this.form.get('displayName');
      [nameCtrl, dispCtrl].forEach((ctrl) => {
        ctrl?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((v) => {
          if (typeof v === 'string' && v.length > 0) {
            const cap = v.charAt(0).toUpperCase() + v.slice(1);
            if (cap !== v) {
              ctrl.setValue(cap, { emitEvent: false });
            }
          }
        });
      });
    }
  }

  isFieldVisible(field: DynamicFieldConfig): boolean {
    if (field.name === 'employeeCode') {
      return !this.form.get('autoCodeGenerated')?.value;
    }
    return true;
  }

  private buildValidators(field: DynamicFieldConfig): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    const v = field.validations;

    if (field.name === 'dob') {
      validators.push((ctrl: any) => {
        if (!ctrl.value) return null;
        const d = new Date(ctrl.value);
        if (isNaN(d.getTime())) return null;
        const earliest = new Date(1900, 0, 1);
        if (d < earliest) return { invalidDob: true };
        const today = new Date();
        const min18 = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
        if (d > min18) return { atLeast18: true };
        return null;
      });
    }

    if (!v) return validators;

    if (v.required) validators.push(Validators.required);
    if (v.email) validators.push(Validators.email);
    if (typeof v.minLength === 'number') validators.push(Validators.minLength(v.minLength));
    if (typeof v.maxLength === 'number') validators.push(Validators.maxLength(v.maxLength));
    if (typeof v.min === 'number') validators.push(Validators.min(v.min));
    if (typeof v.max === 'number') validators.push(Validators.max(v.max));
    if (v.pattern) validators.push(Validators.pattern(v.pattern));

    return validators;
  }

  private patchInitialValues(values: Record<string, any>): void {
    if (!values || typeof values !== 'object') return;

    // Normalize field aliases commonly returned by TMS API
    const normalized: Record<string, any> = { ...values };
    if (!normalized['codeType']) {
      normalized['codeType'] =
        values['codeTypeName'] ??
        values['codeTypeId'] ??
        values['generalCodeType'] ??
        values['type'] ??
        values['key'];
    }
    if (!normalized['moduleName']) {
      normalized['moduleName'] = values['codeTypeModule'] ?? values['module'];
    }
    if (!normalized['codeValue']) {
      normalized['codeValue'] = values['value'] ?? values['code'];
    }

    Object.entries(normalized).forEach(([key, val]) => {
      const control = this.form.get(key);
      if (control) {
        const effectiveVal =
          typeof val === 'object' && val !== null && !Array.isArray(val)
            ? (val['codeType'] ?? val['value'] ?? val['key'] ?? val['id'] ?? val['name'])
            : val;
        control.patchValue(effectiveVal, { emitEvent: false });
      }
    });

    // For any dependent fields, trigger option loading if parent value is present in initial values
    const schema = this.currentSchema();
    if (schema) {
      for (const group of schema.groups) {
        for (const field of group.fields) {
          if (field.dependsOn && (field.type === 'select' || field.type === 'multiselect')) {
            const parentVal = this.form.get(field.dependsOn)?.value;
            if (parentVal !== null && parentVal !== undefined && parentVal !== '') {
              this.loadFieldOptions(field, parentVal);
            }
          }
        }
      }
    }
  }

  // ── Cascading / Dependent Dropdowns ─────────────────────────────────────────

  private setupFieldDependencies(schema: DynamicFormSchema): void {
    for (const group of schema.groups) {
      for (const field of group.fields) {
        if (field.dependsOn && (field.type === 'select' || field.type === 'multiselect')) {
          const parentControl = this.form.get(field.dependsOn);
          if (parentControl) {
            parentControl.valueChanges
              .pipe(
                distinctUntilChanged(),
                takeUntilDestroyed(this.destroyRef),
              )
              .subscribe((parentVal) => {
                // Reset child control
                const childControl = this.form.get(field.name);
                childControl?.reset(null, { emitEvent: false });

                // Reload options with parent value
                this.loadFieldOptions(field, parentVal);
              });

            // If parent already has an initial value, load child options immediately
            const initialParentVal = parentControl.value;
            if (initialParentVal !== null && initialParentVal !== undefined && initialParentVal !== '') {
              this.loadFieldOptions(field, initialParentVal);
            }
          }
        }
      }
    }
  }

  private loadFieldOptions(field: DynamicFieldConfig, parentValue?: any): void {
    if (!field.options) return;

    if (field.options.type === 'static' && !field.dependsOn) {
      // Direct static options - no async fetch or signal churn needed
      return;
    }

    if (
      field.dependsOn &&
      (parentValue === undefined || parentValue === null || parentValue === '')
    ) {
      this.optionsMap.update((prev) => {
        const next = new Map(prev);
        next.set(field.name, []);
        return next;
      });
      return;
    }

    const cleanParentValue =
      typeof parentValue === 'object' && parentValue !== null
        ? (parentValue['id'] ?? parentValue['value'] ?? parentValue)
        : parentValue;

    this.dynamicOptionsService
      .getOptions(field.options, cleanParentValue)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((options) => {
        untracked(() => {
          this.optionsMap.update((prev) => {
            const currentOptions = prev.get(field.name);
            if (currentOptions === options) return prev;
            const next = new Map(prev);
            next.set(field.name, options);
            return next;
          });
        });
      });
  }

  isFieldDisabled(field: DynamicFieldConfig): boolean {
    if (this.mode() === 'view' || field.disabled) {
      return true;
    }
    if (field.dependsOn) {
      const parentVal = this.form.get(field.dependsOn)?.value;
      if (parentVal === null || parentVal === undefined || parentVal === '') {
        return true;
      }
    }
    return false;
  }

  getFieldPlaceholder(field: DynamicFieldConfig): string {
    if (field.dependsOn && !this.form.get(field.dependsOn)?.value) {
      return 'placeholder.selectStateFirst';
    }
    return field.placeholderKey || '';
  }

  onDropdownShow(field: DynamicFieldConfig): void {
    if (field.dependsOn) {
      const parentVal = this.form.get(field.dependsOn)?.value;
      if (parentVal !== null && parentVal !== undefined && parentVal !== '') {
        const current = this.optionsMap().get(field.name);
        if (!current || current.length === 0) {
          this.loadFieldOptions(field, parentVal);
        }
      }
    } else if (field.options?.type === 'dynamic') {
      const current = this.optionsMap().get(field.name);
      if (!current || current.length === 0) {
        this.loadFieldOptions(field);
      }
    }
  }

  getFieldOptions(fieldName: string): DynamicSelectOption[] {
    const schema = this.currentSchema();
    const field = this.findField(fieldName, schema);
    let options: DynamicSelectOption[] = [];
    if (field?.options?.type === 'static' && !field.dependsOn) {
      options = field.options.data ? [...field.options.data] : [];
    } else {
      options = this.optionsMap().get(fieldName) ?? [];
    }

    // Auto-include current control value if not present in options
    // (Crucial for View/Edit mode when the backend record has an existing value not in the static list)
    const currentVal = this.form.get(fieldName)?.value;
    if (
      currentVal !== undefined &&
      currentVal !== null &&
      currentVal !== '' &&
      !options.some(
        (opt) =>
          String(opt.value).trim().toLowerCase() === String(currentVal).trim().toLowerCase(),
      )
    ) {
      const label =
        typeof currentVal === 'object'
          ? (currentVal.label ?? currentVal.name ?? JSON.stringify(currentVal))
          : String(currentVal);
      return [{ label, value: currentVal }, ...options];
    }

    return options;
  }

  // ── Helpers & Form Actions ──────────────────────────────────────────────────

  getColSpanClass(colSpan?: number): string {
    const span = colSpan ?? 3;
    switch (span) {
      case 12:
        return 'col-span-12';
      case 9:
        return 'col-span-9';
      case 8:
        return 'col-span-8';
      case 6:
        return 'col-span-6';
      case 4:
        return 'col-span-4';
      case 3:
      default:
        return 'col-span-3';
    }
  }

  private findField(name: string, schema: DynamicFormSchema | null): DynamicFieldConfig | null {
    if (!schema) return null;
    for (const group of schema.groups) {
      for (const f of group.fields) {
        if (f.name === name) return f;
      }
    }
    return null;
  }

  private cleanPayload(raw: Record<string, any>): Record<string, any> {
    const isAdd = this.mode() === 'add';
    const cleaned: Record<string, any> = {};
    for (const [key, val] of Object.entries(raw)) {
      if (isAdd) {
        if (val === null || val === undefined || val === '' || val === 0) {
          continue;
        }
        if (Array.isArray(val) && val.length === 0) {
          continue;
        }
      }
      cleaned[key] = val;
    }
    return cleaned;
  }

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = {
      ...this.cleanPayload(this.form.getRawValue()),
      submit: false,
    };
    this.formSave.emit(payload);
    this.formSaveAndStay.emit(payload);
  }

  onSaveAndExit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = {
      ...this.cleanPayload(this.form.getRawValue()),
      submit: false,
    };
    this.formSaveAndExit.emit(payload);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = {
      ...this.cleanPayload(this.form.getRawValue()),
      submit: true,
    };
    this.formSubmit.emit(payload);
  }

  onCancel(): void {
    this.formCancel.emit();
  }

  onReset(): void {
    this.resetForm();
    this.formReset.emit();
  }

  private resetForm(): void {
    const schema = this.currentSchema();
    if (schema) {
      this.applySchema(schema);
      const init = this.initialValue();
      if (init && Object.keys(init).length > 0) {
        this.patchInitialValues(init);
        this.lastPatchedValue = init;
      }
      this.applyMode(this.mode());
    }
  }
}
