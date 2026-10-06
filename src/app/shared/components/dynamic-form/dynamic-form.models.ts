/**
 * Dynamic Form Engine Models & Contracts.
 * Follows AGENTS.md Rule 8 (Forms & Dynamic Form Engine Rules).
 */

export type DynamicFieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'textarea'
  | 'checkbox'
  | 'switch'
  | 'date'
  | 'phone';

export interface DynamicFieldValidation {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string | RegExp;
  email?: boolean;
}

export interface DynamicSelectOption<T = any> {
  label: string;
  value: T;
  disabled?: boolean;
  data?: any;
}

export interface DynamicOptionSource {
  type: 'static' | 'dynamic';
  data?: DynamicSelectOption[];
  endpoint?: string;
  payload?: Record<string, any>;
  optionLabel?: string;
  optionValue?: string;
  parentKey?: string;
}

export interface DynamicFieldConfig {
  name: string;
  labelKey: string;
  type: DynamicFieldType;
  countryControlName?: string;
  colSpan?: number;
  placeholderKey?: string;
  hintKey?: string;
  defaultValue?: any;
  editable?: boolean;
  disabled?: boolean;
  filter?: boolean;
  validations?: DynamicFieldValidation;
  customErrorMessages?: Record<string, string>;
  options?: DynamicOptionSource;
  dependsOn?: string;
  transformType?: 'uppercase' | 'lowercase' | 'firstLetterUpper';
}

export interface DynamicFieldGroup {
  groupKey: string;
  titleKey?: string;
  descriptionKey?: string;
  fields: DynamicFieldConfig[];
}

export interface DynamicFormSchema {
  schemaKey: string;
  titleKey?: string;
  subtitleKey?: string;
  groups: DynamicFieldGroup[];
}

export interface DynamicFieldChangeEvent {
  field: string;
  value: any;
  previousValue?: any;
}
