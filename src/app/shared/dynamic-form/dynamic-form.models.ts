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
  | 'table';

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

export interface DynamicTableColumn {
  name: string;
  labelKey: string;
  type: 'text' | 'number' | 'select' | 'date' | 'checkbox' | 'switch';
  placeholderKey?: string;
  options?: DynamicOptionSource;
  validations?: DynamicFieldValidation;
  width?: string;
  defaultValue?: any;
  editable?: boolean;
}

export interface DynamicFieldConfig {
  name: string;
  labelKey: string;
  type: DynamicFieldType;
  colSpan?: number;
  placeholderKey?: string;
  defaultValue?: any;
  editable?: boolean;
  disabled?: boolean;
  validations?: DynamicFieldValidation;
  options?: DynamicOptionSource;
  dependsOn?: string;
  tableColumns?: DynamicTableColumn[];
  minRows?: number;
  maxRows?: number;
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
