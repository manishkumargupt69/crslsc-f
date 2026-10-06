/**
 * Role Menu Mapping Domain Models & Types.
 * Matches backend contracts and TMS reference specs:
 * - Hierarchical component tree with access flags and assigned actions.
 * - Compact payload format where selected parent branches compact the output.
 */

export interface RoleComponentNodeItem {
  id: string | number;
  componentName?: string;
  name?: string;
  title?: string;
  icon?: string;
  hasAccess?: boolean | number | string;
  assignedActions?: string[];
  actions?: string[];
  availableActions?: string[];
  children?: RoleComponentNodeItem[];
  [key: string]: any;
}

export interface RoleMenuMappingComponentPayload {
  componentId: string | number;
  actions: string[];
}

export interface RoleMenuMappingPayload {
  roleId: string | number;
  components: RoleMenuMappingComponentPayload[];
}

export interface RoleOption {
  label: string;
  value: string | number;
  companyName?: string;
}

export interface RoleSearchQueryFilter {
  page?: number;
  limit?: number;
  sort?: Record<string, any> | Array<{ field: string; order: number }>;
  search?: Record<string, any> | string;
  filters?: Record<string, any>;
  [key: string]: any;
}
