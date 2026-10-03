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

  private applySchema(schema: DynamicFormSchema): void {
    // Clear existing controls
    Object.keys(this.form.controls).forEach((key) => {
      this.form.removeControl(key);
    });

    for (const group of schema.groups) {
      for (const field of group.fields) {
        const control = new FormControl(
          field.defaultValue ??
            (field.type === 'switch' || field.type === 'checkbox' ? false : null),
          this.buildValidators(field),
        );
        this.form.addControl(field.name, control);

        // Listen for value changes and emit fieldChange event
        control.valueChanges
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((val) => {
            this.fieldChange.emit({ field: field.name, value: val });
          });

        // Preload options for dropdowns
        if (field.type === 'select' || field.type === 'multiselect') {
          this.loadFieldOptions(field);
        }
      }
    }

    // Set up cascading / dependent dropdowns
    this.setupFieldDependencies(schema);
  }

  private buildValidators(field: DynamicFieldConfig): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    const v = field.validations;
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

    this.dynamicOptionsService
      .getOptions(field.options, parentValue)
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

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = {
      ...this.form.getRawValue(),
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
      ...this.form.getRawValue(),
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
      ...this.form.getRawValue(),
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
