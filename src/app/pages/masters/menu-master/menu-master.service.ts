import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { COMPONENT_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  ComponentItem,
  ComponentQueryFilter,
  CreateComponentPayload,
  UpdateComponentPayload,
} from './menu-master.models';

export interface DropdownItem {
  label: string;
  value: string | number;
}

/**
 * Feature service for Menu Master (Component Domain).
 * Strictly handles API communication via ApiClientService per AGENTS.md Rule 4.
 */
@Injectable({
  providedIn: 'root',
})
export class MenuMasterService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Search component master records with pagination, sorting, filters, and parent relations.
   */
  getMenuMaster(payload: ComponentQueryFilter): Observable<{ items: ComponentItem[]; totalRecords: number }> {
    return this.apiClient.post<any>(COMPONENT_ENDPOINTS.GET_ALL, payload).pipe(
      map((res) => {
        const data = res?.data?.data || res?.data || res?.items || [];
        const total = res?.data?.totalRecords ?? res?.totalRecords ?? data.length;
        return {
          items: data as ComponentItem[],
          totalRecords: total,
        };
      }),
    );
  }

  /**
   * Load component detail by ID including parent relation.
   */
  getMenuMasterDetail(
    id: string | number,
    payload: Record<string, unknown> = { include: { parent: { select: { componentName: true } } } },
  ): Observable<ComponentItem> {
    return this.apiClient
      .post<any>(`${COMPONENT_ENDPOINTS.GET_DETAIL}/${id}`, payload)
      .pipe(map((res) => (res?.data?.data || res?.data || res) as ComponentItem));
  }

  /**
   * Create new component record.
   */
  addMenuMaster(payload: CreateComponentPayload): Observable<{ status: string; message: string; data?: any }> {
    return this.apiClient.post<any>(COMPONENT_ENDPOINTS.ADD, payload);
  }

  /**
   * Update existing component record by ID.
   */
  updateMenuMaster(
    id: string | number,
    payload: UpdateComponentPayload,
  ): Observable<{ status: string; message: string; data?: any }> {
    return this.apiClient.put<any>(`${COMPONENT_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  /**
   * Delete component records by array of IDs.
   */
  deleteMenuMaster(ids: Array<string | number>): Observable<{ status: string; message: string }> {
    return this.apiClient.delete<any>(COMPONENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Lookup Methods ──────────────────────────────────────────────────────────

  /**
   * Lookup General Code items (ComponentType, Module, Sub-Module, Component, Sub-Component).
   */
  searchGeneralCodes(codeType: string, search?: string): Observable<DropdownItem[]> {
    const filters: Record<string, unknown> = { codeType };
    if (search && search.trim()) {
      filters['codeValue'] = { contains: search.trim(), mode: 'insensitive' };
    }

    const payload = {
      page: 1,
      limit: 100,
      filters,
      sortBy: 'codeValue',
      sortOrder: 'asc',
      sort: [{ field: 'codeValue', order: 1 }],
    };

    return this.apiClient.post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, payload).pipe(
      map((res) => {
        const raw = res?.data?.data || res?.data || [];
        return raw.map((item: any) => ({
          label: item.codeValue,
          value: item.codeValue,
        }));
      }),
    );
  }

  /**
   * Lookup parent components filtered by parentComponentType.
   */
  searchParentComponents(parentType?: string, search?: string): Observable<DropdownItem[]> {
    const filters: Record<string, unknown> = {};
    if (parentType) {
      filters['componentType'] = parentType;
    }
    if (search && search.trim()) {
      filters['componentName'] = { contains: search.trim(), mode: 'insensitive' };
    }

    const payload = {
      page: 1,
      limit: 100,
      filters,
      sortBy: 'componentName',
      sortOrder: 'asc',
      sort: [{ field: 'componentName', order: 1 }],
    };

    return this.apiClient.post<any>(COMPONENT_ENDPOINTS.GET_ALL, payload).pipe(
      map((res) => {
        const raw = res?.data?.data || res?.data || [];
        return raw.map((item: any) => ({
          label: item.componentName,
          value: item.id,
        }));
      }),
    );
  }
}
