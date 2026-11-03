import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  ARTICLE_ENDPOINTS,
  GHU_ENDPOINTS,
  HSN_CODE_ENDPOINTS,
  INVENTORY_TRANSACTION_ENDPOINTS,
  ITEM_ENDPOINTS,
  ITEM_GROUP_ENDPOINTS,
  ITEM_SUB_GROUP_ENDPOINTS,
  OEM_ENDPOINTS,
  ON_HAND_INVENTORY_DAY_WISE_ENDPOINTS,
  ON_HAND_INVENTORY_ENDPOINTS,
  STORE_ENDPOINTS
} from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class InventoryService {
  private readonly apiClient = inject(ApiClientService);

  // GHU
  getGhu(payload: any): Observable<any> {
    return this.apiClient.post(GHU_ENDPOINTS.GET_ALL, payload);
  }

  deleteGhu(ids: string[]): Observable<any> {
    return this.apiClient.delete(GHU_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getInventoryStatus(payload: any): Observable<any> {
    return this.apiClient.post(ITEM_ENDPOINTS.GET_INVENTORY_STATUS, payload);
  }

  getStockStatus(payload: any): Observable<any> {
    return this.apiClient.post(ITEM_ENDPOINTS.GET_STOCK_STATUS, payload);
  }

  getItem(payload: any): Observable<any> {
    return this.apiClient.post(ITEM_ENDPOINTS.GET_ALL, payload);
  }

  deleteItem(ids: string[]): Observable<any> {
    return this.apiClient.delete(ITEM_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // Item Group
  getItemGroup(payload: any): Observable<any> {
    return this.apiClient.post(ITEM_GROUP_ENDPOINTS.GET_ALL, payload);
  }

  deleteItemGroup(ids: string[]): Observable<any> {
    return this.apiClient.delete(ITEM_GROUP_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // item sub group 
  getItemSubGroup(payload: any): Observable<any> {
    return this.apiClient.post(ITEM_SUB_GROUP_ENDPOINTS.GET_ALL, payload);
  }

  deleteItemSubGroup(ids: string[]): Observable<any> {
    return this.apiClient.delete(ITEM_SUB_GROUP_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // OEM
  getOems(payload: any): Observable<any> {
    return this.apiClient.post(OEM_ENDPOINTS.GET_ALL, payload);
  }

  // Store
  getStore(payload: any): Observable<any> {
    return this.apiClient.post(STORE_ENDPOINTS.GET_ALL, payload);
  }

  deleteStore(ids: string[]): Observable<any> {
    return this.apiClient.delete(STORE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // oem 
  getOem(payload: any): Observable<any> {
    return this.apiClient.post(OEM_ENDPOINTS.GET_ALL, payload);
  }

  deleteOem(ids: string[]): Observable<any> {
    return this.apiClient.delete(OEM_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // article 
  getArticle(payload: any): Observable<any> {
    return this.apiClient.post(ARTICLE_ENDPOINTS.GET_ALL, payload);
  }

  addArticle(payload: any): Observable<any> {
    return this.apiClient.post(ARTICLE_ENDPOINTS.ADD, payload);
  }

  updateArticle(id: string, payload: any): Observable<any> {
    return this.apiClient.put(`${ARTICLE_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  deleteArticle(ids: string[]): Observable<any> {
    return this.apiClient.delete(ARTICLE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  detailArticle(id: string, payload?: any): Observable<any> {
    return this.apiClient.post(`${ARTICLE_ENDPOINTS.GET_DETAIL}/${id}`, payload ?? {});
  }

  getArticleDetail(id: string, payload?: any): Observable<any> {
    return this.detailArticle(id, payload);
  }

  // hsn code 
  gethsnCode(payload: any): Observable<any> {
    return this.apiClient.post(HSN_CODE_ENDPOINTS.GET_ALL, payload);
  }

  deletehsnCode(ids: string[]): Observable<any> {
    return this.apiClient.delete(HSN_CODE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // inventory transaction
  getInventoryTransactionList(payload: any): Observable<any> {
    return this.apiClient.post(INVENTORY_TRANSACTION_ENDPOINTS.GET_ALL, payload);
  }

  deleteInventoryTransaction(ids: string[]): Observable<any> {
    return this.apiClient.delete(INVENTORY_TRANSACTION_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // on hand inventory
  getOnHandInventoryList(payload: any): Observable<any> {
    return this.apiClient.post(ON_HAND_INVENTORY_ENDPOINTS.GET_ALL, payload);
  }

  // on hand inventory day wise
  getInventoryDayWise(payload: any): Observable<any> {
    return this.apiClient.post(ON_HAND_INVENTORY_DAY_WISE_ENDPOINTS.GET_ALL, payload);
  }

  downloadReport(payload: any): Observable<any> {
    return this.apiClient.post(ON_HAND_INVENTORY_ENDPOINTS['DOWN_REPORT'], payload);
  }

  getInventoryItemByCompany(payload: any): Observable<any> {
    return this.apiClient.post(ON_HAND_INVENTORY_ENDPOINTS['GET_CO_ITEM'], payload);
  }

}
