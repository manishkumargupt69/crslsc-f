export type FilterType =
  | 'text' | 'number' | 'select' | 'multi-select' | 'autocomplete'
  | 'date' | 'date-range' | 'checkbox' | 'radio' | 'boolean'
  | 'lazy-dropdown' | 'lazy-select' | 'lazy-multiselect' | 'lazy-multi-select';

export interface FilterOption { label: string; value: string | number | boolean; }

export interface FilterSource {
  type: 'api' | 'static' | 'lazy';
  method?: 'GET' | 'POST';
  endpoint?: string;
  valueField?: string;
  labelField?: string;
  options?: FilterOption[];
  payload?: any;
  dependsOn?: string;
}

export interface FilterVisibility {
  key: string;
  operator?: 'eq' | 'neq' | 'in' | 'notEmpty' | 'empty';
  value?: unknown;
}

export interface FilterValidation {
  greaterThanOrEqual?: string;
  lessThanOrEqual?: string;
  min?: number;
  max?: number;
  pattern?: string;
}

export interface FilterDef {
  key: string;
  label?: string;
  labelKey?: string;
  type?: FilterType;
  placeholder?: string;
  placeholderKey?: string;
  required?: boolean;
  defaultValue?: unknown;
  order?: number;
  multiple?: boolean;
  searchable?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  source?: FilterSource;
  apiParameter?: string;
  validation?: FilterValidation;
  visibility?: FilterVisibility;
  endpoint?: string;
  payload?: any;
  optionLabel?: string;
  optionValue?: string;
  labelField?: string;
  dependsOn?: string;
  dependsOnParam?: string;
  min?: number;
  max?: number;
  colSpan?: number | 'full';
  ref?: string;
}

export interface FilterGroupDef {
  id: string;
  label: string;
  labelKey?: string;
  order?: number;
  columns?: number;
  collapsible?: boolean;
  collapsed?: boolean;
  visibility?: FilterVisibility;
  filters: FilterDef[];
}

export interface OutputFormatDef {
  id: string;
  label: string;
  extension: string;
  mimeType: string;
  enabled?: boolean;
  icon?: string;
}

export interface ReportFormatsConfig {
  version?: string;
  defaultOutputFormat?: string;
  outputFormats?: OutputFormatDef[] | Record<string, OutputFormatDef>;
  formatMapping?: Record<string, Record<string, unknown>>;
}

export interface ReportApiDef {
  method: 'GET' | 'POST';
  endpoint: string;
  /** optional per-format endpoint override: { "csv": "/api/..." } */
  endpoints?: Record<string, string>;
  responseType?: 'blob' | 'json';
  formatParameter?: string;
  requestMapping?: 'filters';
  defaultPayload?: Record<string, unknown>;
  formatMapping?: Record<string, Record<string, unknown>>;
  include?: Record<string, unknown>;
}

export interface ReportResultDef {
  action: 'download';
  filename?: string;
  showPreview?: boolean;
}

export interface ReportDef {
  id: string;
  name: string;
  nameKey?: string;
  description?: string;
  descriptionKey?: string;
  icon?: string;
  enabled?: boolean;
  order?: number;
  permission?: string;
  filterGroups: FilterGroupDef[];
  outputFormats: OutputFormatDef[];
  defaultOutputFormat?: string;
  api: ReportApiDef;
  result?: ReportResultDef;
  formatMapping?: Record<string, Record<string, unknown>>;
  formats?: (OutputFormatDef | string)[] | string;
  /** runtime only – populated by config validation */
  configIssues?: string[];
}

export interface CategoryDef {
  id: string;
  label: string;
  labelKey?: string;
  icon?: string;
  order?: number;
  enabled?: boolean;
  reports: ReportDef[];
}

export interface PageDef {
  title: string;
  description?: string;
  layout?: 'two-panel';
  searchEnabled?: boolean;
  showReportDescription?: boolean;
}

export interface ReportsConfig {
  version: string;
  module: 'reports';
  filtersConfigUrl?: string;
  formatsConfigUrl?: string;
  defaultOutputFormat?: string;
  outputFormats?: (OutputFormatDef | string)[] | Record<string, OutputFormatDef>;
  formatMapping?: Record<string, Record<string, unknown>>;
  page: PageDef;
  categories: CategoryDef[];
}
