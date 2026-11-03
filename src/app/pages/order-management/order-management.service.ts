import { Injectable, inject } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DEPS_ENDPOINTS, GN } from '@/apiEndPoint';


@Injectable({
  providedIn: 'root'
})
export class OrderManagementService {
  private readonly apiClient = inject(ApiClientService);

  getDeps(payload: any): Observable<any> {
    return this.apiClient.post(DEPS_ENDPOINTS.GET_ALL, payload);
  }

  addDeps(payload: any): Observable<any> {
    return this.apiClient.post(DEPS_ENDPOINTS.ADD, payload);
  }

  updateDeps(id: string, payload: any): Observable<any> {
    return this.apiClient.put(`${DEPS_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  detailDeps(id: string, payload?: any): Observable<any> {
    return this.apiClient.post(`${DEPS_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  deleteDeps(ids: string[]): Observable<any> {
    return this.apiClient.delete(DEPS_ENDPOINTS.DELETE, 'api', { body: ids });
  }

  detailCn(id: string, payload?: any): Observable<any> {
    return this.apiClient.post(`${GN.GET_DETAIL}/${id}`, payload || {});
  }

  saveInvestigation(incidentId: string, payload: any): Observable<any> {
    const headers = new HttpHeaders({
      'incidentId': incidentId,
      'depsIncidentId': incidentId
    });
    return this.apiClient.put(`${DEPS_ENDPOINTS.SAVE_INVESTIGATION}/${incidentId}`, payload, 'api', { headers });
  }
}
