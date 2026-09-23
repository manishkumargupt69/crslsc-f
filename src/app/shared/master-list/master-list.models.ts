import { ColDef } from 'ag-grid-community';

export interface TableColumnSetting {
  field: string;
  headerName?: string;
  visible: boolean;
  width?: number;
  pinned?: 'left' | 'right' | boolean | null;
  order?: number;
}

export interface TableSettingsPayload {
  tableKey: string;
  columns: TableColumnSetting[];
  updatedAt?: number;
}

export interface MasterListPaginationEvent {
  first: number;
  rows: number;
  page: number;
}

export interface RowActionClickEvent<T = unknown> {
  action: string;
  data: T;
  index?: number;
}

export interface RowActionConfig<T = unknown> {
  action: string;
  label?: string;
  icon: string;
  severity?: 'success' | 'info' | 'warn' | 'danger' | 'secondary';
  permission?: string;
  tooltip?: string;
  visible?: (data: T) => boolean;
  disabled?: (data: T) => boolean;
}

export interface MasterListToolbarAction {
  id: string;
  label?: string;
  icon: string;
  severity?: 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'help' | 'primary';
  permission?: string;
  tooltip?: string;
  disabled?: boolean;
  onClick?: (selectedRow?: any) => void;
}

export type ExportLimitOption = number | 'all';
export type ExportFormat = 'csv' | 'excel';

