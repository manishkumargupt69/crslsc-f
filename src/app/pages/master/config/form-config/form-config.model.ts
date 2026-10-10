export type FormConfigFieldType = 'text' | 'textarea' | 'radio' | 'checkbox';

export type FormConfigLocalizedOption = string | { key: string; label: string };

export interface FormConfigQuestion {
  id: number;
  question: string;
  fieldType: FormConfigFieldType;
  mandatory: boolean;
  photoRequired?: boolean;
  options?: string[];
}

export interface FormConfigQuestionLocalized {
  id: number;
  question: string;
  fieldType: FormConfigFieldType;
  mandatory: boolean;
  photoRequired?: boolean;
  options?: FormConfigLocalizedOption[];
  questionKey?: string;
  questionLabel?: string;
}

export interface FormConfigSection {
  id: number;
  title: string;
  questions: FormConfigQuestion[];
}

export interface FormConfigSectionLocalized {
  id: number;
  title: string;
  titleKey?: string;
  titleLabel?: string;
  questions: FormConfigQuestionLocalized[];
}

export interface FormConfigComponentRef {
  id?: string;
  componentName?: string;
  moduleName?: string;
}

export interface DynamicFormConfig {
  id?: string;
  formId: string;
  heading: string;
  headingHi?: string;
  title: string;
  titleHi?: string;
  moduleId: string;
  subModuleId: string;
  componentId: string;
  module?: string | FormConfigComponentRef;
  subModule?: string | FormConfigComponentRef;
  component?: string | FormConfigComponentRef;
  inspectionDate: boolean;
  showQuestionNumbers?: boolean;
  sections: FormConfigSection[];
  sectionsHi?: FormConfigSectionLocalized[];
  status?: { codeValue?: string, id?: string };
  release?: boolean;
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface FormConfigSearchResponse {
  data?: {
    data?: DynamicFormConfig[];
    totalRecords?: number;
  };
}
