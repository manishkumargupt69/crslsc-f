import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { CUSTOMER_ENDPOINTS, CUSTOMER_CONTRACT_ENDPOINTS, BILLING_PARTY_ENDPOINTS, PAYMENT_TERMS_ENDPOINTS, CUSTOMER_GROUP_ENDPOINTS, CUS_GHU_MAP_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class CreditControlService {
  private readonly apiClient = inject(ApiClientService);

  getCustomer(payload: any): Observable<any> {
    return this.apiClient.post(CUSTOMER_ENDPOINTS.GET_ALL, payload);
  }

  deleteCustomer(ids: string[]): Observable<any> {
    return this.apiClient.delete(CUSTOMER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  detailCustomer(id: string, payload: any): Observable<any> {
    return this.apiClient.post(CUSTOMER_ENDPOINTS.GET_DETAIL + `/${id}`, payload);
  }

  // customer contract 
  getContract(payload: any): Observable<any> {
    return this.apiClient.post(CUSTOMER_CONTRACT_ENDPOINTS.GET_ALL, payload);
  }

  deleteContract(ids: string[]): Observable<any> {
    return this.apiClient.delete(CUSTOMER_CONTRACT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // Payment terms
  getPaymentTerms(payload: any): Observable<{ status: string; data: any }> {
    return this.apiClient.post(PAYMENT_TERMS_ENDPOINTS.GET_ALL, payload);
  }

  deletePaymentTerms(ids: string[]): Observable<any> {
    return this.apiClient.delete(PAYMENT_TERMS_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // billing party
  getBillingParty(payload: any): Observable<any> {
    return this.apiClient.post(BILLING_PARTY_ENDPOINTS.GET_ALL, payload);
  }

  deleteBillingParty(ids: string[]): Observable<any> {
    return this.apiClient.delete(BILLING_PARTY_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  //  customer group
  getCustomerGroup(payload: any): Observable<any> {
    return this.apiClient.post(CUSTOMER_GROUP_ENDPOINTS.GET_ALL, payload);
  }

  deleteCustomerGroup(ids: string[]): Observable<any> {
    return this.apiClient.delete(CUSTOMER_GROUP_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // cusghu map
  getCusGHUMap(payload: any): Observable<any> {
    return this.apiClient.post(CUS_GHU_MAP_ENDPOINTS.GET_ALL, payload);
  }

  deleteCusGHUMap(ids: string[]): Observable<any> {
    return this.apiClient.delete(CUS_GHU_MAP_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }
}
