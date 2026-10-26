import { SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

/**
 * Helper to resolve relation values whether they are strings, objects with codeValue, nameCode, or name.
 */
function resolveRelation(val: any, field = 'codeValue'): string {
  if (val === null || val === undefined || val === '') return '-';
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    return val[field] || val.nameCode || val.name || val.code || val.codeValue || '-';
  }
  return String(val);
}

/**
 * Helper to format boolean flags to Yes/No.
 */
function resolveBool(val: any, t: (key: string, fallback: string) => string): string {
  if (val === true || val === 'true' || val === 1 || val === '1') {
    return t('buttons.yes', 'Yes');
  }
  if (val === false || val === 'false' || val === 0 || val === '0') {
    return t('buttons.no', 'No');
  }
  return '-';
}

/**
 * Helper to format date strings.
 */
function resolveDate(val: any): string {
  if (!val) return '-';
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return String(val);
  }
}

/**
 * Helper to format question list/strings.
 */
function resolveQuestions(val: any): string {
  if (!val) return '-';
  if (Array.isArray(val)) {
    return val
      .map((q: any) => (typeof q === 'string' ? q : q?.questionText || q?.question || JSON.stringify(q)))
      .join('; ');
  }
  if (typeof val === 'object') {
    return val.questionText || val.question || JSON.stringify(val);
  }
  return String(val);
}

/**
 * Defines all columns for the Main Parameter table in SortableFilterTable format.
 */
export function getMainParameterTableColumns(
  t: (key: string, fallback: string) => string
): SortableFilterColumn[] {
  return [
    {
      key: 'lineNo',
      header: t('label.lineNo', '#'),
      minWidth: '55px',
      align: 'center',
      sortable: false,
      filterable: false,
      wrap: false
    },
    {
      key: 'parameterCode',
      header: t('label.parameterCode', 'Parameter Code'),
      getValue: (row) => row?.parameterCode || '-',
      minWidth: '140px',
      sortable: true,
      filterable: true
    },
    {
      key: 'mainParameter',
      header: t('label.mainParameter', 'Main Parameter'),
      getValue: (row) => resolveRelation(row?.mainParameter, 'codeValue'),
      minWidth: '170px',
      sortable: true,
      filterable: true
    },
    {
      key: 'subParameter',
      header: t('label.subParameter', 'Sub Parameter'),
      getValue: (row) => row?.subParameter || '-',
      minWidth: '220px',
      sortable: true,
      filterable: true
    },
    {
      key: 'parameterType',
      header: t('label.parameterType', 'Parameter Type'),
      getValue: (row) => resolveRelation(row?.parameterType, 'codeValue'),
      minWidth: '150px',
      sortable: true,
      filterable: true
    },
    {
      key: 'weightage',
      header: t('label.weightage', 'Weightage (%)'),
      getValue: (row) => (row?.weightage !== undefined && row?.weightage !== null ? String(row.weightage) : '-'),
      minWidth: '110px',
      align: 'right',
      sortable: true,
      filterable: true
    },
    {
      key: 'parameterAssessment',
      header: t('label.parameterAssessment', 'Parameter Assessment'),
      getValue: (row) => row?.parameterAssessment || '-',
      minWidth: '240px',
      sortable: true,
      filterable: true
    },
    {
      key: 'hintForParameter',
      header: t('label.hintForParameter', 'Hint for Parameter'),
      getValue: (row) => row?.hintForParameter || '-',
      minWidth: '240px',
      sortable: true,
      filterable: true
    },
    {
      key: 'lastDateAmendment',
      header: t('label.lastDateAmendment', 'Last Date Amendment'),
      getValue: (row) => resolveDate(row?.lastDateAmendment),
      minWidth: '150px',
      sortable: true,
      filterable: true
    },
    {
      key: 'domain',
      header: t('label.domain', 'Domain'),
      getValue: (row) => resolveRelation(row?.domain, 'codeValue'),
      minWidth: '140px',
      sortable: true,
      filterable: true
    },
    {
      key: 'country',
      header: t('label.country', 'Country'),
      getValue: (row) => resolveRelation(row?.country, 'nameCode'),
      minWidth: '130px',
      sortable: true,
      filterable: true
    },
    {
      key: 'state',
      header: t('label.state', 'State'),
      getValue: (row) => resolveRelation(row?.state, 'nameCode'),
      minWidth: '130px',
      sortable: true,
      filterable: true
    },
    {
      key: 'service',
      header: t('label.service', 'Service'),
      getValue: (row) => resolveRelation(row?.service, 'nameCode'),
      minWidth: '140px',
      sortable: true,
      filterable: true
    },
    {
      key: 'subService',
      header: t('label.subService', 'Sub Service'),
      getValue: (row) => resolveRelation(row?.subService, 'name'),
      minWidth: '160px',
      sortable: true,
      filterable: true
    },
    {
      key: 'mandatory',
      header: t('label.mandatory', 'Mandatory'),
      getValue: (row) => resolveBool(row?.mandatory, t),
      minWidth: '110px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'standardMandatory',
      header: t('label.standardMandatory', 'Standard Mandatory'),
      getValue: (row) => resolveBool(row?.standardMandatory, t),
      minWidth: '150px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'auditTaskApplicable',
      header: t('label.auditTaskApplicable', 'Audit Task Applicable'),
      getValue: (row) => resolveBool(row?.auditTaskApplicable, t),
      minWidth: '160px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'dataAnalysisApplicable',
      header: t('label.dataAnalysisApplicable', 'Data Analysis Applicable'),
      getValue: (row) => resolveBool(row?.dataAnalysisApplicable, t),
      minWidth: '170px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'complianceAmendments',
      header: t('label.complianceAmendments', 'Compliance Amendments'),
      getValue: (row) => resolveBool(row?.complianceAmendments, t),
      minWidth: '170px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'transport',
      header: t('label.transportMaster', 'Transport'),
      getValue: (row) => resolveBool(row?.transport, t),
      minWidth: '110px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'warehouse',
      header: t('label.warehouse', 'Warehouse'),
      getValue: (row) => resolveBool(row?.warehouse, t),
      minWidth: '110px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'overallGroupingValue',
      header: t('label.overallGroupingValue', 'Overall Grouping Value'),
      getValue: (row) => resolveRelation(row?.overallGroupingValue, 'codeValue'),
      minWidth: '170px',
      sortable: true,
      filterable: true
    },
    {
      key: 'specialCommodityValue',
      header: t('label.specialCommodityValue', 'Special Commodity Value'),
      getValue: (row) => resolveRelation(row?.specialCommodityValue, 'codeValue'),
      minWidth: '170px',
      sortable: true,
      filterable: true
    },
    {
      key: 'productCategory',
      header: t('label.productCategory', 'Product Category'),
      getValue: (row) => resolveRelation(row?.productCategory, 'codeValue'),
      minWidth: '150px',
      sortable: true,
      filterable: true
    },
    {
      key: 'source',
      header: t('label.source', 'Source'),
      getValue: (row) => resolveRelation(row?.source, 'codeValue'),
      minWidth: '130px',
      sortable: true,
      filterable: true
    },
    {
      key: 'responseType',
      header: t('label.responseType', 'Response Type'),
      getValue: (row) => resolveRelation(row?.responseType, 'codeValue'),
      minWidth: '140px',
      sortable: true,
      filterable: true
    },
    {
      key: 'responseOptions',
      header: t('label.responseOptions', 'Response Options'),
      getValue: (row) => row?.responseOptions || '-',
      minWidth: '150px',
      sortable: true,
      filterable: true
    },
    {
      key: 'apiSource',
      header: t('label.apiSource', 'API Source'),
      getValue: (row) => resolveRelation(row?.apiSource, 'codeValue'),
      minWidth: '140px',
      sortable: true,
      filterable: true
    },
    {
      key: 'apiUrl',
      header: t('label.apiUrl', 'API URL'),
      getValue: (row) => row?.apiUrl || '-',
      minWidth: '160px',
      sortable: true,
      filterable: true
    },
    {
      key: 'accessDataFromApi',
      header: t('label.accessDataFromApi', 'Access Data From API'),
      getValue: (row) => resolveBool(row?.accessDataFromApi, t),
      minWidth: '160px',
      align: 'center',
      sortable: true,
      filterable: true
    },
    {
      key: 'questions',
      header: t('label.questions', 'Questions'),
      getValue: (row) => resolveQuestions(row?.questions),
      minWidth: '220px',
      sortable: true,
      filterable: true
    }
  ];
}
