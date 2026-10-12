export type FieldType = 'text' | 'textarea' | 'dropdown' | 'checkbox' | 'radio' | 'date' | 'datepicker';

export type PublicFormLocalizedOption = string | { key: string; label: string };

export interface PublicFormQuestion {
  id: number;
  question: string;
  fieldType: FieldType;
  mandatory: boolean;
  photoRequired?: boolean;
  options?: string[];
}

export interface PublicFormQuestionLocalized {
  id: number;
  question: string;
  fieldType: FieldType;
  mandatory: boolean;
  photoRequired?: boolean;
  options?: PublicFormLocalizedOption[];
  questionKey?: string;
  questionLabel?: string;
}

export interface PublicFormSection {
  id: number;
  title: string;
  questions: PublicFormQuestion[];
}

export interface PublicFormSectionLocalized {
  id: number;
  title: string;
  titleKey?: string;
  titleLabel?: string;
  questions: PublicFormQuestionLocalized[];
}

export interface PublicFormConfig {
  id: string;
  formId: string;
  heading: string;
  headingHi?: string;
  title: string;
  titleHi?: string;
  inspectionDate: boolean;
  sections: PublicFormSection[];
  sectionsHi?: PublicFormSectionLocalized[];
  status?: { codeValue?: string, id?: string };
}

export interface PublicQuestionResponse {
  questionId: number;
  question: string;
  fieldType: string;
  mandatory: boolean;
  photoRequired: boolean;
  answer: string | string[] | Date | null;
}

export interface PublicSectionResponse {
  sectionId: number;
  sectionTitle: string;
  questions: PublicQuestionResponse[];
}

export interface PublicFormSubmitEvent {
  config: PublicFormConfig;
  inspectionDate: string | null;
  responses: PublicSectionResponse[];
}
