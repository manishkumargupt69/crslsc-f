import { Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { DynamicField, DynamicFieldGroup } from './models/dynamic-form.model';
import { DynamicFormBuilderService } from './services/dynamic-form-builder.service';
import { DynamicFieldWrapperComponent } from './components/dynamic-field-wrapper/dynamic-field-wrapper.component';
import { DynamicTextComponent } from './components/dynamic-text/dynamic-text.component';
import { DynamicTextareaComponent } from './components/dynamic-textarea/dynamic-textarea.component';
import { DynamicCheckboxComponent } from './components/dynamic-checkbox/dynamic-checkbox.component';
import { DynamicDateComponent } from './components/dynamic-date/dynamic-date.component';
import { DynamicSelectComponent } from './components/dynamic-select/dynamic-select.component';
import { DynamicChipsComponent } from './components/dynamic-chips/dynamic-chips.component';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-dynamic-form-v2',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    DynamicFieldWrapperComponent,
    DynamicTextComponent,
    DynamicTextareaComponent,
    DynamicCheckboxComponent,
    DynamicDateComponent,
    DynamicSelectComponent,
    DynamicChipsComponent
  ],
  templateUrl: './dynamic-form.component.html',
  styleUrls: ['./dynamic-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})

export class DynamicFormV2Component implements OnInit, OnChanges, OnDestroy {
  @Input() fields: any[] = [];
  @Input() initialValue: Record<string, any> = {};
  @Input() submitLabel: string = 'Save';
  @Input() returnUrl: string = '/dashboards';
  @Input() master: string = '';
  @Input() isAddMode: boolean = false;
  @Input() isEditMode: boolean = false;
  @Input() isViewMode: boolean = false;
  @Input() viewOnly: boolean = false;
  @Input() showSubmitButton: boolean = false;
  @Input() showCancel: boolean = true;
  @Input() showReset: boolean = true;

  @Output() formSubmit = new EventEmitter<any>();
  @Output() formSaveAndStay = new EventEmitter<any>();
  @Output() formCancel = new EventEmitter<void>();
  @Output() submitConfirmed = new EventEmitter<any>();

  form!: FormGroup;
  fieldGroups: DynamicFieldGroup[] = [];
  isSubmitDialogVisible: boolean = false;

  visibleFields: Record<string, boolean> = {};
  private previousVisibility: Record<string, boolean> = {};
  private selectedOptionsMap: Record<string, any> = {};
  private formSubscription?: Subscription;

  private destroy$ = new Subject<void>();
  private cdr = inject(ChangeDetectorRef);
  private builder = inject(DynamicFormBuilderService);
  private translation = inject(TranslationService);

  ngOnInit(): void {
    this.initForm();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['fields'] && !changes['fields'].firstChange) {
      this.initForm();
    } else if (changes['initialValue'] && !changes['initialValue'].firstChange && this.form) {
      this.builder.patchFormValues(this.form, this.initialValue || {}, this.fieldGroups);
      this.previousVisibility = {};
      this.initSelectedOptionsFromInitialValue();
      this.evaluateAllFieldVisibilities();
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
      this.formSubscription = undefined;
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initForm(): void {
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
      this.formSubscription = undefined;
    }

    this.previousVisibility = {};
    this.visibleFields = {};
    this.normalizeGroups();
    this.form = this.builder.buildForm(this.fieldGroups, this.initialValue || {}, {
      isEditMode: this.isEditMode,
      viewOnly: this.viewOnly || this.isViewMode
    });

    this.setupShowWhenWatcher();
    this.cdr.markForCheck();
  }

  private setupShowWhenWatcher(): void {
    if (!this.form) return;

    this.initSelectedOptionsFromInitialValue();
    this.evaluateAllFieldVisibilities();

    this.formSubscription = this.form.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.evaluateAllFieldVisibilities();
      });
  }

  private initSelectedOptionsFromInitialValue(): void {
    this.selectedOptionsMap = {};
    if (!this.initialValue || typeof this.initialValue !== 'object') return;

    const flatFields = this.builder.flattenFields(this.fieldGroups);
    for (const field of flatFields) {
      if (!field.name) continue;
      const val = this.initialValue[field.name];
      if (val && typeof val === 'object') {
        this.selectedOptionsMap[field.name] = val;
        continue;
      }
      if (field.name.endsWith('Id')) {
        const baseName = field.name.slice(0, -2);
        const baseVal = this.initialValue[baseName];
        if (baseVal && typeof baseVal === 'object') {
          this.selectedOptionsMap[field.name] = baseVal;
        } else if (typeof baseVal === 'string' && baseVal) {
          this.selectedOptionsMap[field.name] = { label: baseVal, codeValue: baseVal, nameCode: baseVal, name: baseVal };
        }
      }
    }
  }

  onFieldOptionSelect(fieldName: string, option: any): void {
    if (option) {
      this.selectedOptionsMap[fieldName] = option;
    } else {
      delete this.selectedOptionsMap[fieldName];
    }
    this.evaluateAllFieldVisibilities();
  }

  private getOptionsResolverInfo(fieldName: string): any {
    const flatFields = this.builder.flattenFields(this.fieldGroups);
    const field = flatFields.find(f => f.name === fieldName);
    if (!field) return null;

    const selectedOption = this.selectedOptionsMap[fieldName] || null;
    const options = Array.isArray(field.options?.data)
      ? field.options.data
      : (Array.isArray(field.options) ? field.options : null);
    const optionLabelKey = field.options?.optionLabel || 'label';
    const optionValueKey = field.options?.optionValue || 'value';

    return {
      options,
      selectedOption,
      optionLabelKey,
      optionValueKey
    };
  }

  private evaluateAllFieldVisibilities(): void {
    if (!this.form) return;
    const formValue = this.form.getRawValue();
    const flatFields = this.builder.flattenFields(this.fieldGroups);

    let hasChanged = false;

    for (const field of flatFields) {
      if (!field.name) continue;

      let isVisible = true;

      if (field.hidden === true) {
        isVisible = false;
      } else if (field.config?.['hideInAddMode'] && this.isAddMode) {
        isVisible = false;
      } else if (field.config?.['hideInEditMode'] && this.isEditMode) {
        isVisible = false;
      } else if (field.config?.['hideInViewMode'] && (this.isViewMode || this.viewOnly)) {
        isVisible = false;
      } else if (field.showWhen) {
        isVisible = this.builder.evaluateShowWhen(
          field.showWhen,
          formValue,
          (depFieldName) => this.getOptionsResolverInfo(depFieldName)
        );
      }

      const prevVisible = this.previousVisibility[field.name];

      // Only perform control toggle if visibility actually changed (or on first run)
      if (prevVisible === undefined || isVisible !== prevVisible) {
        hasChanged = true;
        this.previousVisibility[field.name] = isVisible;
        this.visibleFields[field.name] = isVisible;

        const control = this.form.get(field.name);
        if (control) {
          if (isVisible) {
            // Re-enable control if not viewOnly/disabled
            if (!this.viewOnly && !this.isViewMode && field.config?.editable !== false && !field.disabled) {
              if (control.disabled) {
                control.enable({ emitEvent: false });
              }
            }
            // In edit mode, if control has no value and initialValue exists, restore it
            if (this.isEditMode && this.initialValue && this.initialValue[field.name] !== undefined) {
              if (control.value === null || control.value === undefined || control.value === '') {
                control.setValue(this.initialValue[field.name], { emitEvent: false });
              }
            }
          } else {
            // Control is hidden: clear value & disable it to bypass validation
            if (control.value !== null) {
              control.setValue(null, { emitEvent: false });
            }
            if (control.enabled) {
              control.disable({ emitEvent: false });
            }
          }
        }
      }
    }

    if (hasChanged) {
      this.cdr.markForCheck();
    }
  }

  private normalizeGroups(): void {
    if (!Array.isArray(this.fields) || this.fields.length === 0) {
      this.fieldGroups = [];
      return;
    }

    const firstItem = this.fields[0];
    if (firstItem && 'fields' in firstItem && Array.isArray(firstItem.fields)) {
      this.fieldGroups = this.fields as DynamicFieldGroup[];
    } else {
      this.fieldGroups = [
        {
          group: '',
          fields: this.fields as DynamicField[]
        }
      ];
    }
  }

  getGroupTitle(group: DynamicFieldGroup): string {
    if (!group?.group) return '';
    return this.translation.translate(group.group, group.group);
  }

  isRequired(field: DynamicField): boolean {
    return this.builder.isFieldRequired(field);
  }

  isFieldVisible(field: DynamicField): boolean {
    if (field.hidden === true) return false;
    if (this.visibleFields[field.name] !== undefined) {
      return this.visibleFields[field.name];
    }
    return true;
  }

  isGroupVisible(group: DynamicFieldGroup): boolean {
    if (!group || !Array.isArray(group.fields) || group.fields.length === 0) return false;
    return group.fields.some(field => this.isFieldVisible(field));
  }

  isFormValid(): boolean {
    return !!(this.form && this.form.valid);
  }

  onSubmit(): void {
    if (!this.form) return;

    if (this.form.invalid) {
      this.builder.markAllAsTouched(this.form);
      this.cdr.markForCheck();
      return;
    }

    const payload = this.builder.toPayload(this.form, this.fieldGroups, {
      isAddMode: this.isAddMode,
      isEditMode: this.isEditMode,
      initialValue: this.initialValue
    });
    this.formSubmit.emit(payload);
  }

  onSaveAndStay(): void {
    if (!this.form) return;

    if (this.form.invalid) {
      this.builder.markAllAsTouched(this.form);
      this.cdr.markForCheck();
      return;
    }

    const payload = this.builder.toPayload(this.form, this.fieldGroups, {
      isAddMode: this.isAddMode,
      isEditMode: this.isEditMode,
      initialValue: this.initialValue
    });
    this.formSaveAndStay.emit(payload);
  }

  onCancel(): void {
    this.formCancel.emit();
  }

  onReset(): void {
    if (!this.form) return;
    this.initForm();
  }

  onSubmitDialogOpen(): void {
    if (!this.form) return;
    if (this.form.invalid) {
      this.builder.markAllAsTouched(this.form);
      this.cdr.markForCheck();
      return;
    }
    this.isSubmitDialogVisible = true;
    this.cdr.markForCheck();
  }

  onSubmitDialogYes(): void {
    this.isSubmitDialogVisible = false;
    const payload = {
      ...this.builder.toPayload(this.form, this.fieldGroups, {
        isAddMode: this.isAddMode,
        isEditMode: this.isEditMode,
        initialValue: this.initialValue
      }),
      submit: true
    };
    this.submitConfirmed.emit(payload);
    this.cdr.markForCheck();
  }

  onSubmitDialogNo(): void {
    this.isSubmitDialogVisible = false;
    this.cdr.markForCheck();
  }

  translateText(key: string, fallback: string): string {
    return this.translation.translate(key, fallback);
  }
}
