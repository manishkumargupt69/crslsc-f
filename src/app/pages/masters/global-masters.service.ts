import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ACCESS_MANAGEMENT_ENDPOINTS,
  API_MODULE_ENDPOINTS,
  COMPONENT_ENDPOINTS,
  DEFAULT_COMPONENT_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  DOCUMENT_TYPE_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS,
  ROLE_COMPONENT_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

export type GlobalMasterType =
  | 'doc-type'
  | 'menu-master'
  | 'role-menu-mapping'
  | 'api-module'
  | 'inventory-status'
  | 'stock-status'
  | 'menu-permission'
  | 'department'
  | 'access-management';

/**
 * Enterprise Feature Service for Global Masters.
 * Routes API calls strictly through ApiClientService without hardcoded mock data.
 * Adheres to AGENTS.md Rule 1 and Rule 4.
 */
@Injectable({
  providedIn: 'root',
})
export class GlobalMastersService {
  private readonly apiClient = inject(ApiClientService);

  private readonly endpointMap: Record<GlobalMasterType, any> = {
    'doc-type': DOCUMENT_TYPE_ENDPOINTS,
    'menu-master': COMPONENT_ENDPOINTS,
    'role-menu-mapping': ROLE_COMPONENT_ENDPOINTS,
    'api-module': API_MODULE_ENDPOINTS,
    'inventory-status': INVENTORY_STATUS_ENDPOINTS,
    'stock-status': STOCK_STATUS_ENDPOINTS,
    'menu-permission': DEFAULT_COMPONENT_ENDPOINTS,
    'department': DEPARTMENT_ENDPOINTS,
    'access-management': ACCESS_MANAGEMENT_ENDPOINTS,
  };

  getEndpoints(master: GlobalMasterType): any {
    return this.endpointMap[master];
  }

  search(master: GlobalMasterType, payload: any): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.post(ep.GET_ALL, payload);
  }

  getById(master: GlobalMasterType, id: string, payload: any = {}): Observable<any> {
    const ep = this.getEndpoints(master);
    if (!ep.GET_DETAIL) {
      return this.apiClient.post(`${ep.GET_ALL}/${id}`, payload);
    }
    return this.apiClient.post(`${ep.GET_DETAIL}/${id}`, payload);
  }

  add(master: GlobalMasterType, data: any): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.post(ep.ADD, data);
  }

  update(master: GlobalMasterType, id: string, data: any): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.put(`${ep.UPDATE}/${id}`, data);
  }

  delete(master: GlobalMasterType, ids: string[]): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.delete(ep.DELETE, 'api', { body: { ids } });
  }
}
