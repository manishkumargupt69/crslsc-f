import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { CARRIER_ENDPOINTS, DOCTYPE_STATUS_ENDPOINTS, STATUS_MANAGEMENT_ENDPOINTS, WORK_ENGINE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class ConfigurationService {
  private readonly apiClient = inject(ApiClientService);

  getWorkEngine(payload: any): Observable<any> {
    return this.apiClient.post(WORK_ENGINE_ENDPOINTS.GET_ALL, payload);
  }

  deleteWorkEngine(ids: string[]): Observable<any> {
    return this.apiClient.delete(WORK_ENGINE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getStatus(payload: any): Observable<any> {
    return this.apiClient.post(STATUS_MANAGEMENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteStatus(ids: string[]): Observable<any> {
    return this.apiClient.delete(STATUS_MANAGEMENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  addDocStatus(data: any): Observable<{ status: string; data: any }> {
    return this.apiClient.post<{ status: string; data: any }>(
      `${DOCTYPE_STATUS_ENDPOINTS.ADD}`, data
    );
  }

  getCarrier(payload: any): Observable<any> {
    return this.apiClient.post(CARRIER_ENDPOINTS['GET_ALL'], payload);
  }

  deleteCarrier(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(CARRIER_ENDPOINTS['DELETE'], 'api', {
      body: { ids }
    });
  }
}
