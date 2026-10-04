import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ROLE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  RoleItem,
  RoleQueryFilter,
} from './role.models';

/**
 * Global Role Master Service.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Strictly handles Global Role Master CRUD (/masterData/global/role).
 */
@Injectable({
  providedIn: 'root',
})
export class RoleService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Fetches paginated, filtered roles from backend API (POST role/search-role).
   */
  getRoles(filter: RoleQueryFilter = {}): Observable<{ items: RoleItem[]; totalRecords: number }> {
    const payload: Record<string, any> = {
      page: filter.page ?? 1,
      limit: filter.limit ?? 25,
      sort: filter.sort ?? { createdAt: 'desc' },
      ...(filter.search
        ? typeof filter.search === 'string'
          ? { search: { name: filter.search } }
          : { search: filter.search }
        : {}),
      ...(filter.filters ? { filters: filter.filters } : {}),
    };

    return this.apiClient
      .post<any>(ROLE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items: RoleItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body)
            ? body
            : [];
          const totalRecords = body?.totalRecords ?? body?.total ?? items.length;

          return {
            items,
            totalRecords,
          };
        }),
      );
  }

  /**
   * Fetches a single role record by ID (POST role/details-role/:id).
   */
  getRoleById(id: string): Observable<RoleItem> {
    return this.apiClient
      .post<any>(`${ROLE_ENDPOINTS.GET_DETAIL}/${id}`, {})
      .pipe(map((res) => res?.data?.data ?? res?.data ?? res));
  }

  /**
   * Creates a new role record (POST role/add-role).
   */
  createRole(data: Partial<RoleItem>): Observable<any> {
    const payload = {
      roleName: data.roleName,
      admin: !!data.admin,
    };
    return this.apiClient.post(ROLE_ENDPOINTS.ADD, payload);
  }

  /**
   * Updates an existing role record (PUT role/update-role/:id).
   */
  updateRole(id: string, data: Partial<RoleItem>): Observable<any> {
    const payload = {
      roleName: data.roleName,
      admin: !!data.admin,
    };
    return this.apiClient.put(`${ROLE_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  /**
   * Deletes role records by array of IDs (DELETE role/delete-role).
   */
  deleteRole(ids: string[]): Observable<any> {
    return this.apiClient.delete(ROLE_ENDPOINTS.DELETE, 'api', {
      body: { ids },
    });
  }
}
