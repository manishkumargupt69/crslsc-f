export interface InspectionFormQuestionResponse {
  questionId: number;
  question: string;
  fieldType: string;
  mandatory: boolean;
  photoRequired: boolean;
  answer: string | string[] | null;
}

export interface InspectionFormSectionResponse {
  sectionId: number;
  sectionTitle: string;
  questions: InspectionFormQuestionResponse[];
}

export interface InspectionFormResponseItem {
  id: string;
  inspectionFormConfigId: string;
  inspectionFormConfig:any;
  documentId: string;
  documentNumber: string;
  inspectionDate?: string;
  responses?: InspectionFormSectionResponse[];
  createdAt?: string;
  updatedAt?: string;
  launchType?: string;
  employeeId?: string;
  employee?: any;
  customerId?: string;
  customer?: any;
  vendorId?: string;
  vendor?: any;
  name?: string;
  email?: string;
  contactNo?: string;
  sendVia?: string;
  lastResponseDate?: string;
  questionaryConfig?: any;
}

export interface InspectionFormSearchResponse {
  data?: {
    data?: InspectionFormResponseItem[];
    totalRecords?: number;
  };
}
