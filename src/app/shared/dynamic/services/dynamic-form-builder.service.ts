import { Injectable } from '@angular/core';
import { FormBuilder, FormGroup, FormControl, Validators, ValidatorFn } from '@angular/forms';
import { DynamicField, DynamicFieldGroup, FieldValidations } from '../models/dynamic-form.model';

@Injectable({
  providedIn: 'root'
})
export class DynamicFormBuilderService {
  constructor(private fb: FormBuilder) { }

  flattenFields(groupsOrFields: (DynamicFieldGroup | DynamicField)[]): DynamicField[] {
    if (!Array.isArray(groupsOrFields)) return [];

    const result: DynamicField[] = [];
    for (const item of groupsOrFields) {
      if ('fields' in item && Array.isArray((item as DynamicFieldGroup).fields)) {
        result.push(...(item as DynamicFieldGroup).fields);
      } else if ('name' in item) {
        result.push(item as DynamicField);
      }
    }
    return result;
  }

  buildForm(
    groupsOrFields: (DynamicFieldGroup | DynamicField)[],
    initialValue: Record<string, any> = {},
    options: { isEditMode?: boolean; viewOnly?: boolean } = {}
  ): FormGroup {
    const flatFields = this.flattenFields(groupsOrFields);
    const groupConfig: Record<string, FormControl> = {};

    for (const field of flatFields) {
      if (!field.name) continue;

      const validators = this.buildValidators(field);
      const isFieldDisabled = options.viewOnly || field.config?.editable === false ||
        (options.isEditMode && field.config?.editableInEdit === false);

      const rawVal = initialValue[field.name];
      const initialVal = rawVal !== undefined && rawVal !== null ? rawVal : '';

      groupConfig[field.name] = new FormControl(
        { value: initialVal, disabled: isFieldDisabled },
        validators
      );
    }

    return this.fb.group(groupConfig);
  }

  buildValidators(field: DynamicField): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    const valConfig: FieldValidations = field.config?.validations || {};

    if (valConfig.required) {
      validators.push(Validators.required);
    }

    if (valConfig.pattern) {
      validators.push(Validators.pattern(valConfig.pattern));
    }

    if (valConfig.min != null) {
      validators.push(Validators.min(valConfig.min));
    }

    if (valConfig.max != null) {
      validators.push(Validators.max(valConfig.max));
    }

    if (valConfig.minLength != null) {
      validators.push(Validators.minLength(valConfig.minLength));
    }

    if (valConfig.maxLength != null) {
      validators.push(Validators.maxLength(valConfig.maxLength));
    }

    if (valConfig.email || field.config?.type === 'email') {
      validators.push(Validators.email);
    }

    return validators;
  }

  /**
   * Safely patches values into form controls without clearing missing controls.
   */
  patchFormValues(form: FormGroup, values: Record<string, any>): void {
    if (!form || !values || typeof values !== 'object') return;

    Object.keys(values).forEach(key => {
      const control = form.get(key);
      if (control) {
        control.patchValue(values[key], { emitEvent: false });
      }
    });
  }

  /**
   * Marks all controls in a FormGroup as touched and dirty to trigger validation errors.
   */
  markAllAsTouched(form: FormGroup): void {
    if (!form) return;
    form.markAllAsTouched();
    Object.values(form.controls).forEach(control => {
      control.markAsDirty();
      control.updateValueAndValidity({ emitEvent: true });
    });
  }

  /**
   * Returns true if field has required validator configured.
   */
  isFieldRequired(field: DynamicField): boolean {
    return !!field.config?.validations?.required;
  }

  toPayload(
    form: FormGroup,
    groupsOrFields: (DynamicFieldGroup | DynamicField)[]
  ): Record<string, any> {
    if (!form) return {};
    const rawValues = form.getRawValue();
    const flatFields = this.flattenFields(groupsOrFields);
    const payload: Record<string, any> = {};

    for (const field of flatFields) {
      if (!field.name) continue;
      const value = rawValues[field.name];
      const fieldType = field.config?.type;

      // 1. Number type: convert to number or null
      if (fieldType === 'number') {
        if (value !== null && value !== undefined && value !== '') {
          const num = Number(value);
          payload[field.name] = isNaN(num) ? null : num;
        } else {
          payload[field.name] = null;
        }
      }
      // 2. Checkbox: strictly boolean
      else if (fieldType === 'checkbox') {
        payload[field.name] = value === true;
      }
      // 3. Date / DateTime: ISO string
      else if (fieldType === 'date' || fieldType === 'dateTime') {
        if (value) {
          const d = value instanceof Date ? value : new Date(String(value));
          payload[field.name] = !isNaN(d.getTime()) ? d.toISOString() : value;
        } else {
          payload[field.name] = null;
        }
      }
      // 4. Strings: trimmed
      else if (typeof value === 'string') {
        payload[field.name] = value.trim();
      }
      // 5. Default: preserve as is
      else {
        payload[field.name] = value;
      }
    }

    return payload;
  }
}
