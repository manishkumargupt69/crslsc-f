import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { PermissionFacade } from '@/core/permissions/permission.facade';

export interface ListQueryState {
  page: number;
  limit: number;
  search: string;
  sortBy: string;
  sortOrder: string;
  filters?: Record<string, unknown>;
}

@Injectable()
export abstract class EntityListFacade<TItem = any, TResponse = any> {
  rowData: TItem[] = [];
  totalItems = 0;
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';

  lastPayload: ListQueryState = {
    page: 1,
    limit: 25,
    search: '',
    sortBy: '',
    sortOrder: ''
  };

  protected constructor(private readonly permissionFacade: PermissionFacade) {}

  setAccessContext(moduleName: string, componentName: string): void {
    this.moduleName = moduleName;
    this.componentName = componentName;
    this.applyPermissions();
  }

  updateTablePayload(payload: Partial<ListQueryState>): Observable<TResponse> {
    this.lastPayload = { ...this.lastPayload, ...payload };
    return this.load();
  }

  load(extra: Record<string, unknown> = {}): Observable<TResponse> {
    return this.fetch(this.buildPayload(extra)).pipe(
      tap((response) => {
        const { items, total } = this.mapResponse(response);
        this.rowData = items;
        this.totalItems = total;
      })
    );
  }

  exportPayload(extra: Record<string, unknown> = {}): Record<string, unknown> {
    return this.buildPayload(extra);
  }

  protected applyPermissions(): void {
    const permissions = this.permissionFacade.getComponentPermissions(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  protected mapResponse(response: any): { items: TItem[]; total: number } {
    return {
      items: response?.data?.data || [],
      total: response?.data?.totalRecords || 0
    };
  }

  protected abstract fetch(payload: Record<string, unknown>): Observable<TResponse>;
  protected abstract buildPayload(extra?: Record<string, unknown>): Record<string, unknown>;
}
