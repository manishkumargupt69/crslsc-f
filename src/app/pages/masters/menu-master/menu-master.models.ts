/**
 * Menu Master (Component Hierarchy) Models
 * Follows AGENTS.md Section 1 & Section 11:
 * - Strictly typed domain models matching backend 'component' table schema.
 * - Zero unconstrained 'any' types for core payload contracts.
 */

export interface ComponentParentRelation {
  id?: string | number;
  componentName?: string;
  componentType?: string;
}

export interface ComponentItem {
  id: string | number;
  clientId?: string | number;
  componentType: string;
  moduleName: string;
  componentName: string;
  orderNo: number;
  parentId?: string | number | null;
  routeLink?: string | null;
  icon: string;
  description: string;
  mobile: boolean;
  mobileRouteLink?: string | null;
  mobileIcon?: string | null;
  web: boolean;
  bulkUpload: boolean;
  parent?: ComponentParentRelation | null;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface CreateComponentPayload {
  componentType: string;
  moduleName: string;
  componentName: string;
  orderNo: number;
  parentId?: string | number;
  routeLink?: string;
  icon: string;
  description: string;
  mobile: boolean;
  mobileRouteLink?: string;
  mobileIcon?: string;
  web: boolean;
  bulkUpload: boolean;
}

export type UpdateComponentPayload = Partial<CreateComponentPayload>;

export interface ComponentQueryFilter {
  page: number;
  limit: number;
  search?: Record<string, string>;
  sort?: Record<string, 'asc' | 'desc'> | Array<{ field: string; order: number }>;
  sortBy?: string;
  sortOrder?: string;
  filters?: Record<string, unknown>;
  include?: Record<string, unknown>;
}

export interface ComponentTypeMappingRules {
  hasParent: boolean;
  hasRoute: boolean;
  moduleCodeType: string;
  componentCodeType: string;
  parentComponentType: string;
}

/**
 * Returns confirmed hierarchy and lookup mapping rules based on ComponentType:
 * - Module: hasParent=false, hasRoute=false, moduleCodeType='Module', compCodeType='Module', parentType=''
 * - Sub-Module: hasParent=true, hasRoute=true, moduleCodeType='Module', compCodeType='Sub-Module', parentType='Module'
 * - Component: hasParent=true, hasRoute=true, moduleCodeType='Sub-Module', compCodeType='Component', parentType='Sub-Module'
 * - Sub-Component: hasParent=true, hasRoute=true, moduleCodeType='Component', compCodeType='Sub-Component', parentType='Component'
 */
export function getComponentTypeMappingRules(componentType: unknown): ComponentTypeMappingRules {
  let type = '';
  if (typeof componentType === 'string') {
    type = componentType.trim();
  } else if (componentType && typeof componentType === 'object') {
    const obj = componentType as Record<string, unknown>;
    type = String(obj['value'] ?? obj['codeValue'] ?? obj['label'] ?? '').trim();
  }

  const normalized = type.toLowerCase().replace(/[\s_]+/g, '-');

  if (normalized === 'sub-module' || normalized === 'submodule') {
    return {
      hasParent: true,
      hasRoute: true,
      moduleCodeType: 'Module',
      componentCodeType: 'Sub-Module',
      parentComponentType: 'Module',
    };
  }

  if (normalized === 'component') {
    return {
      hasParent: true,
      hasRoute: true,
      moduleCodeType: 'Sub-Module',
      componentCodeType: 'Component',
      parentComponentType: 'Sub-Module',
    };
  }

  if (normalized === 'sub-component' || normalized === 'subcomponent') {
    return {
      hasParent: true,
      hasRoute: true,
      moduleCodeType: 'Component',
      componentCodeType: 'Sub-Component',
      parentComponentType: 'Component',
    };
  }

  return {
    hasParent: false,
    hasRoute: false,
    moduleCodeType: 'Module',
    componentCodeType: 'Module',
    parentComponentType: '',
  };
}
