import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { MAIN_PARAMETER_ENDPOINTS } from '@/apiEndPoint';
import { MainParameter, MainParameterPayload, MainParameterFilterPayload } from '../models/main-parameter.model';

@Injectable({
  providedIn: 'root'
})
export class MainParameterService {
  private readonly apiClient = inject(ApiClientService);

  getMainParameters(payload: MainParameterFilterPayload = {}): Observable<{ data: { data: MainParameter[]; totalRecords: number } }> {
    return this.apiClient.post<{ data: { data: MainParameter[]; totalRecords: number } }>(
      MAIN_PARAMETER_ENDPOINTS.GET_ALL,
      payload
    );
  }

  getMainParameterDetail(id: string, payload: any = {}): Observable<{ data: { data: MainParameter } }> {
    return this.apiClient.post<{ data: { data: MainParameter } }>(
      `${MAIN_PARAMETER_ENDPOINTS.GET_DETAIL}/${id}`,
      payload
    );
  }

  createMainParameter(data: MainParameterPayload): Observable<any> {
    return this.apiClient.post(MAIN_PARAMETER_ENDPOINTS.ADD, data);
  }

  updateMainParameter(id: string, data: MainParameterPayload): Observable<any> {
    return this.apiClient.put(`${MAIN_PARAMETER_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteMainParameters(ids: string[]): Observable<any> {
    return this.apiClient.delete(MAIN_PARAMETER_ENDPOINTS.DELETE, 'api', {
      body: { ids }
    });
  }
}
