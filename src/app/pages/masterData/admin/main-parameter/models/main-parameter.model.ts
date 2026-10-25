export interface QuickCodeRelation {
  id?: string;
  codeType?: string;
  codeValue?: string;
  codeDescription?: string;
}

export interface SubServiceRelation {
  id?: string;
  name?: string;
  description?: string;
  serviceMasterId?: string;
  codeValue?: string;
}

export interface GeoRelation {
  id?: string;
  name?: string;
  nameCode?: string;
  code?: string;
}

export interface MainParameter {
  id?: string;
  parameterCode?: string;
  mainParameterId?: string;
  mainParameter?: QuickCodeRelation | string;
  subParameter?: string;
  weightage?: number | null;
  parameterTypeId?: string;
  parameterType?: QuickCodeRelation | string;
  parameterAssessment?: string;
  lastDateAmendment?: string | Date | null;
  hintForParameter?: string;
  domainId?: string;
  domain?: QuickCodeRelation | string;
  country?: GeoRelation | string;
  state?: GeoRelation | string;
  mandatory?: boolean;
  apiSourceId?: string;
  apiSource?: QuickCodeRelation | string;
  apiUrl?: string;
  responseTypeId?: string | string[];
  responseType?: QuickCodeRelation | QuickCodeRelation[] | string | string[];
  responseOptions?: string[] | string;
  serviceId?: string;
  service?: QuickCodeRelation | string;
  subServiceId?: string;
  subService?: SubServiceRelation | QuickCodeRelation | string;
  auditTaskApplicable?: boolean;
  dataAnalysisApplicable?: boolean;
  complianceAmendments?: boolean;
  sourceId?: string;
  source?: QuickCodeRelation | string;
  overallGroupingValueId?: string;
  overallGroupingValue?: QuickCodeRelation | string;
  transport?: boolean;
  warehouse?: boolean;
  accessDataFromApi?: boolean | string;
  questions?: string;
  standardMandatory?: boolean | string;
  specialCommodityValueId?: string;
  specialCommodityValue?: QuickCodeRelation | string;
  productCategoryId?: string;
  productCategory?: QuickCodeRelation | string;
  clientId?: number | string;
  companyId?: string;
  isActive?: boolean;
  createdBy?: string;
  createdAt?: string;
  updateBy?: string;
  updateAt?: string;
  updatedAt?: string;
}

export interface MainParameterPayload {
  parameterCode?: string;
  mainParameterId?: string;
  subParameter?: string;
  weightage?: number;
  parameterTypeId?: string;
  parameterAssessment?: string;
  lastDateAmendment?: string;
  hintForParameter?: string;
  domainId?: string;
  country?: string;
  state?: string;
  mandatory?: boolean;
  apiSourceId?: string;
  apiUrl?: string;
  responseTypeId?: string | string[];
  responseOptions?: string[] | string;
  serviceId?: string;
  subServiceId?: string;
  auditTaskApplicable?: boolean;
  dataAnalysisApplicable?: boolean;
  complianceAmendments?: boolean;
  sourceId?: string;
  overallGroupingValueId?: string;
  transport?: boolean;
  warehouse?: boolean;
  accessDataFromApi?: boolean | string;
  questions?: string;
  standardMandatory?: boolean | string;
  specialCommodityValueId?: string;
  productCategoryId?: string;
  isActive?: boolean;
}

export interface MainParameterFilterPayload {
  page?: number;
  limit?: number;
  search?: Record<string, any> | string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  filters?: Record<string, any>;
  include?: Record<string, any>;
}
