import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ACCESS_MANAGEMENT_ENDPOINTS,
  API_MODULE_ENDPOINTS,
  CODETYPE_ENDPOINTS,
  COMPONENT_ENDPOINTS,
  DEFAULT_COMPONENT_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  DOCUMENT_TYPE_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ROLE_COMPONENT_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

export type GlobalMasterType =
  | 'doc-type'
  | 'doctype-category'
  | 'document-types'
  | 'menu-master'
  | 'role-menu-mapping'
  | 'api-module'
  | 'api-modules'
  | 'inventory-status'
  | 'inventory-statuses'
  | 'stock-status'
  | 'stock-statuses'
  | 'menu-permission'
  | 'department'
  | 'departments'
  | 'access-management'
  | 'cost-center'
  | 'cost-centers'
  | 'movement-type'
  | 'movement-types'
  | 'financial-year'
  | 'financial-years'
  | 'reasons'
  | 'reason';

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

  private readonly endpointMap: Record<string, any> = {
    'doc-type': DOCUMENT_TYPE_ENDPOINTS,
    'doctype-category': DOCUMENT_TYPE_ENDPOINTS,
    'document-types': DOCUMENT_TYPE_ENDPOINTS,
    'menu-master': COMPONENT_ENDPOINTS,
    'role-menu-mapping': ROLE_COMPONENT_ENDPOINTS,
    'api-module': API_MODULE_ENDPOINTS,
    'api-modules': API_MODULE_ENDPOINTS,
    'inventory-status': INVENTORY_STATUS_ENDPOINTS,
    'inventory-statuses': INVENTORY_STATUS_ENDPOINTS,
    'stock-status': STOCK_STATUS_ENDPOINTS,
    'stock-statuses': STOCK_STATUS_ENDPOINTS,
    'menu-permission': DEFAULT_COMPONENT_ENDPOINTS,
    'department': DEPARTMENT_ENDPOINTS,
    'departments': DEPARTMENT_ENDPOINTS,
    'access-management': ACCESS_MANAGEMENT_ENDPOINTS,
    'cost-center': CODETYPE_ENDPOINTS,
    'cost-centers': CODETYPE_ENDPOINTS,
    'movement-type': CODETYPE_ENDPOINTS,
    'movement-types': CODETYPE_ENDPOINTS,
    'financial-year': {
      ADD: 'financialYear/add-financialYear',
      GET_ALL: 'financialYear/search-financialYear',
      UPDATE: 'financialYear/update-financialYear',
      DELETE: 'financialYear/delete-financialYear',
      GET_DETAIL: 'financialYear/details-financialYear',
    },
    'financial-years': {
      ADD: 'financialYear/add-financialYear',
      GET_ALL: 'financialYear/search-financialYear',
      UPDATE: 'financialYear/update-financialYear',
      DELETE: 'financialYear/delete-financialYear',
      GET_DETAIL: 'financialYear/details-financialYear',
    },
    'reasons': QUICK_CODE_ENDPOINTS,
    'reason': QUICK_CODE_ENDPOINTS,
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
