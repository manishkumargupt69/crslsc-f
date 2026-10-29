export interface FieldValidations {
  required?: boolean;
  pattern?: string | RegExp;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  email?: boolean;
  [key: string]: any;
}

export interface FieldConfig {
  type: 'text' | 'number' | 'email' | 'password' | 'textarea' | 'select' | 'multi-select' | 'checkbox' | 'radio' | 'date' | 'dateTime' | 'chips' | string;
  editable?: boolean;
  editableInEdit?: boolean;
  validations?: FieldValidations;
  errorMessages?: Record<string, string>;
  step?: string | number;
  minDate?: Date | string;
  maxDate?: Date | string;
  dateFormat?: string;
  showTime?: boolean;
  hourFormat?: string;
  defaultValue?: any;
  [key: string]: any;
}

export interface DynamicField {
  name: string;
  label?: string;
  colClass?: string;
  placeholder?: string;
  defaultValue?: any;
  config?: FieldConfig;
  transformType?: 'firstLetterUpper' | 'allUppercase' | 'firstLetterUpperEachWord' | 'none';
  specialCase?: any;
  options?: any;
  hidden?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean | string;
  validations?: FieldValidations;
  showWhen?: any;
  [key: string]: any;
}

export interface DynamicFieldGroup {
  group?: string;
  fields: DynamicField[];
  [key: string]: any;
}
