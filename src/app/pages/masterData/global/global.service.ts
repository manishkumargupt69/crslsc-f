import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  CLIENT_ENDPOINTS,
  ROLE_ENDPOINTS,
  ROLE_COMPONENT_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  CODETYPE_ENDPOINTS,
  UOM_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  COMPONENT_ENDPOINTS,
  DEFAULT_COMPONENT_ENDPOINTS,
  SLA_MASTER_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS,
  SHIPPER_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  SERVICE_ENDPOINTS,
  SUB_SERVICE_ENDPOINTS
} from '@/apiEndPoint';
import { HttpHeaders } from '@angular/common/http';
import {
  CreateShipperPayload,
  UpdateShipperPayload,
  ShipperSearchPayload,
  ShipperDetailPayload
} from './shipper/shipper.model';

@Injectable({
  providedIn: 'root'
})
export class GlobalService {
  private readonly apiClient = inject(ApiClientService);

  // Client
  getClient(payload: any): Observable<any> {
    return this.apiClient.post(CLIENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteClient(ids: string[]): Observable<any> {
    return this.apiClient.delete(CLIENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  clientStatus(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.apiClient.put(`${CLIENT_ENDPOINTS.STATUS}/${id}`, data);
  }

  uploadClientLogo(id: string, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.apiClient.put(`${CLIENT_ENDPOINTS.UPLOAD_LOGO}/${id}`, formData);
  }

  getClientLogoSignedUrl(path: string): Observable<any> {
    return this.apiClient.get(`${CLIENT_ENDPOINTS.LOGO_SIGNED_URL}`, 'api', { params: { path } });
  }

  getClientByClientId(clientId: number | string): Observable<any> {
    return this.apiClient.post('client/search-client', {
      page: 1,
      limit: 1,
      filters: { clientId: Number(clientId) }
    });
  }

  // Role
  getRole(payload: any, headers?: HttpHeaders): Observable<any> {
    return this.apiClient.post(ROLE_ENDPOINTS.GET_ALL, payload, 'api', { headers });
  }

  deleteRole(ids: string[]): Observable<any> {
    return this.apiClient.delete(ROLE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // role map
  getRoleComponentMap(id: any): Observable<any> {
    return this.apiClient.post(`${ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP}/${id}`, {});
  }
  saveRoleComponentMap(payload: any): Observable<any> {
    return this.apiClient.post(`${ROLE_ENDPOINTS.SAVE_ROLE_COMPONENT_MAP}`, payload);
  }

  // quick code
  getQuickCode(payload: any): Observable<any> {
    return this.apiClient.post(QUICK_CODE_ENDPOINTS.GET_ALL, payload);
  }

  deleteQuickCode(ids: string[]): Observable<any> {
    return this.apiClient.delete(QUICK_CODE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  upsertALias(data: any): Observable<{ status: string; data: any }> {
    return this.apiClient.post(QUICK_CODE_ENDPOINTS.UPSERT_ALIAS, data);
  }

  // code type
  getCodeType(payload: any): Observable<any> {
    return this.apiClient.post(CODETYPE_ENDPOINTS.GET_ALL, payload);
  }

  // uom 
  getUom(payload: any): Observable<any> {
    return this.apiClient.post(UOM_ENDPOINTS.GET_ALL, payload);
  }

  deleteUom(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(UOM_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  addUom(payload: any): Observable<any> {
    return this.apiClient.post(UOM_ENDPOINTS.ADD, payload);
  }

  updateUom(id: string, payload: any): Observable<any> {
    return this.apiClient.put(`${UOM_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  detailUom(id: string, payload: any): Observable<any> {
    return this.apiClient.post(`${UOM_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  upsertAlias(data: any): Observable<any> {
    return this.apiClient.post(`${UOM_ENDPOINTS.UPSERT_ALIAS}`, data);
  }

  //department
  getDepartment(payload: any): Observable<any> {
    return this.apiClient.post(DEPARTMENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteDepartment(ids: string[]): Observable<any> {
    return this.apiClient.delete(DEPARTMENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // menu master
  getMenuMaster(payload: any): Observable<any> {
    return this.apiClient.post(COMPONENT_ENDPOINTS.GET_ALL, payload);
  }

  addMenuMaster(payload: any): Observable<any> {
    return this.apiClient.post(COMPONENT_ENDPOINTS.ADD, payload);
  }

  updateMenuMaster(id: string, payload: any): Observable<any> {
    return this.apiClient.put(`${COMPONENT_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  getMenuMasterDetail(id: string, payload: any): Observable<any> {
    return this.apiClient.post(`${COMPONENT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  deleteMenuMaster(ids: string[]): Observable<any> {
    return this.apiClient.delete(COMPONENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // SLA Master
  getSlaMaster(payload: any): Observable<any> {
    return this.apiClient.post(SLA_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  deleteSlaMaster(ids: string[]): Observable<any> {
    return this.apiClient.delete(SLA_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // menu permission
  getMenuPermission(payload: any): Observable<any> {
    return this.apiClient.post(DEFAULT_COMPONENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteMenuPermission(ids: string[]): Observable<any> {
    return this.apiClient.delete(DEFAULT_COMPONENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  //  role component 
  getRoleComponent(payload: any): Observable<any> {
    return this.apiClient.post(ROLE_COMPONENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteRoleComponent(ids: string[]): Observable<any> {
    return this.apiClient.delete(ROLE_COMPONENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // stock status   
  getStockStatus(payload: any): Observable<any> {
    return this.apiClient.post(STOCK_STATUS_ENDPOINTS.GET_ALL, payload);
  }

  deleteStockStatus(ids: string[]): Observable<any> {
    return this.apiClient.delete(STOCK_STATUS_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // inv status
  getInventoryStatus(payload: any): Observable<any> {
    return this.apiClient.post(INVENTORY_STATUS_ENDPOINTS.GET_ALL, payload);
  }

  deleteInventoryStatus(ids: string[]): Observable<any> {
    return this.apiClient.delete(INVENTORY_STATUS_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // Shipper
  getShipper(payload: ShipperSearchPayload): Observable<any> {
    return this.apiClient.post(SHIPPER_ENDPOINTS.GET_ALL, payload);
  }

  addShipper(payload: CreateShipperPayload): Observable<any> {
    return this.apiClient.post(SHIPPER_ENDPOINTS.ADD, payload);
  }

  updateShipper(id: string, payload: UpdateShipperPayload): Observable<any> {
    return this.apiClient.put(`${SHIPPER_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  getShipperDetail(id: string, payload: ShipperDetailPayload = {}): Observable<any> {
    return this.apiClient.post(`${SHIPPER_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  deleteShipper(ids: string[] | string): Observable<any> {
    const idList = Array.isArray(ids) ? ids : [ids];
    const targetId = idList[0] || '';
    return this.apiClient.delete(`${SHIPPER_ENDPOINTS.DELETE}/${targetId}`, 'api', {
      body: {
        id: targetId,
        ids: idList
      }
    });
  }

  getCountry(payload: any): Observable<any> {
    return this.apiClient.post(COUNTRY_ENDPOINTS.GET_ALL, payload);
  }

  getService(payload: any): Observable<any> {
    return this.apiClient.post(SERVICE_ENDPOINTS.GET_ALL, payload);
  }

  getSubService(payload: any): Observable<any> {
    return this.apiClient.post(SUB_SERVICE_ENDPOINTS.GET_ALL, payload);
  }
}
