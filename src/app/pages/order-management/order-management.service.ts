import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DEPS_ENDPOINTS } from '@/apiEndPoint';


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

}
