import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { USER_ENDPOINTS, COMPANY_ENDPOINTS, DOCUMENT_TYPE_ENDPOINTS, LOCATION_ENDPOINTS, PREFIX_ENDPOINTS, MAIN_PARAMETER_ENDPOINTS, PRODUCT_ENDPOINTS } from '@/apiEndPoint';
import { HttpHeaders } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private readonly apiClient = inject(ApiClientService);

  // User Endpoints
  getUser(payload: any): Observable<any> {
    return this.apiClient.post(USER_ENDPOINTS.GET_ALL, payload);
  }

  deleteUser(ids: string[]): Observable<any> {
    return this.apiClient.delete(USER_ENDPOINTS.DELETE, 'api', { body: ids });
  }

  // Company Endpoints
  getCompany(payload: any): Observable<any> {
    return this.apiClient.post(COMPANY_ENDPOINTS.GET_ALL, payload);
  }

  deleteCompany(ids: string[]): Observable<any> {
    return this.apiClient.delete(COMPANY_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // doc type 
  getDocType(payload: any): Observable<any> {
    return this.apiClient.post(DOCUMENT_TYPE_ENDPOINTS.GET_ALL, payload);
  }

  deleteDocType(ids: string[]): Observable<any> {
    return this.apiClient.delete(DOCUMENT_TYPE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // location api
  getLocation(payload: any): Observable<any> {
    return this.apiClient.post(LOCATION_ENDPOINTS.GET_ALL, payload);
  }

  deleteLocation(ids: string[]): Observable<any> {
    return this.apiClient.delete(LOCATION_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getLocationWithCompany(payload: any, headers?: HttpHeaders): Observable<any> {
    return this.apiClient.post(`${LOCATION_ENDPOINTS['GET_ALL']}`, payload, 'api', { headers });
  }

  // prefix master
  getPrefix(payload: any): Observable<any> {
    return this.apiClient.post(PREFIX_ENDPOINTS.GET_ALL, payload);
  }

  deletePrefix(ids: string[]): Observable<any> {
    return this.apiClient.delete(PREFIX_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // Main Parameter
  getMainParameter(payload: any): Observable<any> {
    return this.apiClient.post(MAIN_PARAMETER_ENDPOINTS.GET_ALL, payload);
  }

  deleteMainParameter(ids: string[]): Observable<any> {
    return this.apiClient.delete(MAIN_PARAMETER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // product master
  getProduct(payload: any): Observable<any> {
    return this.apiClient.post(PRODUCT_ENDPOINTS.GET_ALL, payload);
  }

  deleteProduct(ids: string[]): Observable<any> {
    return this.apiClient.delete(PRODUCT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }
}
