import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ROLE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  RoleComponentNodeItem,
  RoleMenuMappingPayload,
} from './role-menu-mapping.models';

/**
 * Role Menu Mapping Feature Service.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Strictly handles:
 * - Role lookup with optional company/client header context (POST role/search-role)
 * - Fetching permission tree for a role (POST roleComponent/search-roleComponent/:id)
 * - Saving compact role-component mapping (POST roleComponent/save-roleComponent)
 */
@Injectable({
  providedIn: 'root',
})
export class RoleMenuMappingService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Fetches roles matching search criteria and optional company header.
   */
  getRoles(payload: Record<string, any>, headers?: Record<string, string>): Observable<any> {
    return this.apiClient.post<any>(
      ROLE_ENDPOINTS.GET_ALL,
      payload,
      'api',
      headers ? { headers } : undefined,
    );
  }

  /**
   * Fetches the hierarchical component tree for a role.
   */
  getRoleComponentMap(roleId: string | number): Observable<RoleComponentNodeItem[]> {
    return this.apiClient
      .post<any>(`${ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP}/${roleId}`, {})
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          return Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
        }),
      );
  }

  /**
   * Saves the compacted role-component permission tree mapping.
   */
  saveRoleComponentMap(payload: RoleMenuMappingPayload): Observable<any> {
    return this.apiClient.post<any>(ROLE_ENDPOINTS.SAVE_ROLE_COMPONENT_MAP, payload);
  }
}
