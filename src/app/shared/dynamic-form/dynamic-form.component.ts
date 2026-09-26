import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnChanges,
  OnInit,
  output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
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
  DynamicTableColumn,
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
export class DynamicFormComponent implements OnInit, OnChanges {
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
  readonly currentSchema = signal<DynamicFormSchema | null>(null);
  readonly optionsMap = signal<Map<string, DynamicSelectOption[]>>(new Map());

  readonly resolvedTitle = computed(
    () => this.title() || this.currentSchema()?.titleKey || 'common.details',
  );
  readonly resolvedSubtitle = computed(
    () => this.subtitle() || this.currentSchema()?.subtitleKey || '',
  );

  ngOnInit(): void {
    this.initForm();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes['schema'] || changes['schemaKey']) &&
      !changes['schema']?.firstChange &&
      !changes['schemaKey']?.firstChange
    ) {
      this.initForm();
    }

    if (changes['initialValue'] && !changes['initialValue'].firstChange) {
      this.patchInitialValues(this.initialValue());
    }

    if (changes['mode'] && !changes['mode'].firstChange) {
      this.applyMode(this.mode());
    }
  }

  // ── Schema & Form Generation ────────────────────────────────────────────────

  initForm(): void {
    const explicitSchema = this.schema();
    const key = this.schemaKey();

    if (explicitSchema) {
      this.applySchema(explicitSchema);
    } else if (key) {
      const found = this.masterFieldConfigService.getSchema(key);
      if (found) {
        this.applySchema(found);
      }
    }

    const values = this.initialValue();
    if (values && Object.keys(values).length > 0) {
      this.patchInitialValues(values);
    }

    this.applyMode(this.mode());
  }

  private applyMode(mode: FormNavigationMode): void {
    if (mode === 'view') {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
  }

  private applySchema(schema: DynamicFormSchema): void {
    this.currentSchema.set(schema);

    // Clear existing controls
    Object.keys(this.form.controls).forEach((key) => {
      this.form.removeControl(key);
    });

    for (const group of schema.groups) {
      for (const field of group.fields) {
        if (field.type === 'table') {
          const formArray = this.fb.array<FormGroup>([]);
          this.form.addControl(field.name, formArray);
        } else {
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
    }

    // Set up cascading / dependent dropdowns
    this.setupFieldDependencies(schema);
  }

  private buildValidators(field: DynamicFieldConfig | DynamicTableColumn): ValidatorFn[] {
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
    Object.entries(values).forEach(([key, val]) => {
      const control = this.form.get(key);
      if (control instanceof FormArray) {
        control.clear();
        if (Array.isArray(val)) {
          const schema = this.currentSchema();
          const field = this.findField(key, schema);
          if (field) {
            val.forEach((item) => this.addRow(field, item));
          }
        }
      } else if (control) {
        control.patchValue(val, { emitEvent: false });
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
              .pipe(takeUntilDestroyed(this.destroyRef))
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

    this.dynamicOptionsService
      .getOptions(field.options, parentValue)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((options) => {
        const nextMap = new Map(this.optionsMap());
        nextMap.set(field.name, options);
        this.optionsMap.set(nextMap);
      });
  }

  getFieldOptions(fieldName: string): DynamicSelectOption[] {
    return this.optionsMap().get(fieldName) ?? [];
  }

  getTableColOptions(fieldName: string, col: DynamicTableColumn): DynamicSelectOption[] {
    if (col.options?.type === 'static') {
      return col.options.data ?? [];
    }
    return [];
  }

  // ── FormArray Tabular Rows ──────────────────────────────────────────────────

  getFormArray(fieldName: string): FormArray {
    return this.form.get(fieldName) as FormArray;
  }

  addRow(field: DynamicFieldConfig, initialData?: Record<string, any>): void {
    if (!field.tableColumns) return;

    const rowGroup = this.fb.group({});
    for (const col of field.tableColumns) {
      const val =
        initialData?.[col.name] ??
        col.defaultValue ??
        (col.type === 'switch' || col.type === 'checkbox' ? false : null);
      const ctrl = new FormControl(val, this.buildValidators(col));
      rowGroup.addControl(col.name, ctrl);
    }

    const formArray = this.getFormArray(field.name);
    formArray.push(rowGroup);
  }

  removeRow(field: DynamicFieldConfig, index: number): void {
    const formArray = this.getFormArray(field.name);
    if (index >= 0 && index < formArray.length) {
      formArray.removeAt(index);
    }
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
      }
    }
  }
}
