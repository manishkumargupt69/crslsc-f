import { ACCOUNT_GROUP_ENDPOINTS, ACCOUNT_HEAD_ENDPOINTS, ACCOUNT_LEDGER_TRANSACTION_MASTER_ENDPOINTS, ACCOUNT_MASTER_ENDPOINTS, ACCOUNT_SUB_GROUP_ENDPOINTS, FIXED_ASSET_ENDPOINTS, LEDGER_CONFIG_ENDPOINTS } from '@/apiEndPoint';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';


@Injectable({
  providedIn: 'root'
})
export class FinanceService {
  private readonly apiClient = inject(ApiClientService);

  getAccountHead(payload: any): Observable<any> {
    return this.apiClient.post(ACCOUNT_HEAD_ENDPOINTS.GET_ALL, payload);
  }

  deleteAccountHead(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(ACCOUNT_HEAD_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }


  // ACCOUNT GROUP API
  getAccountGroup(payload: any): Observable<any> {
    return this.apiClient.post(ACCOUNT_GROUP_ENDPOINTS.GET_ALL, payload);
  }

  deleteAccountGroup(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(ACCOUNT_GROUP_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ACCOUNT SUB GROUP API
  getAccountSubGroup(payload: any): Observable<any> {
    return this.apiClient.post(ACCOUNT_SUB_GROUP_ENDPOINTS.GET_ALL, payload);
  }

  deleteAccountSubGroup(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(ACCOUNT_SUB_GROUP_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ACCOUNT MASTER API
  getAccount(payload: any): Observable<any> {
    return this.apiClient.post(ACCOUNT_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  deleteAccount(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(ACCOUNT_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ledger config
  getLedgerConfig(payload: any): Observable<any> {
    return this.apiClient.post(LEDGER_CONFIG_ENDPOINTS.GET_ALL, payload);
  }

  deleteledgerConfig(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(LEDGER_CONFIG_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // fixed asset
  getFixedAssetList(payload: any): Observable<any> {
    return this.apiClient.post(FIXED_ASSET_ENDPOINTS.GET, payload);
  }

  detailFixedAsset(id: string, payload: any): Observable<any> {
    return this.apiClient.post(FIXED_ASSET_ENDPOINTS.GET_DETAIL, payload);
  }

  assignFAR(id: string, payload: any): Observable<any> {
    return this.apiClient.post(FIXED_ASSET_ENDPOINTS.ASSIGN_FAR, payload);
  }

  // account ledger transaction
  getAccountLedgerTransaction(payload: any): Observable<any> {
    return this.apiClient.post(ACCOUNT_LEDGER_TRANSACTION_MASTER_ENDPOINTS.GET_ALL, payload);
  }
}
