import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { MAIN_PARAMETER_ENDPOINTS, QUICK_CODE_ENDPOINTS, COUNTRY_ENDPOINTS, STATE_ENDPOINTS } from '@/apiEndPoint';
import { MainParameter, MainParameterPayload, MainParameterFilterPayload } from '../models/main-parameter.model';

@Injectable({
  providedIn: 'root'
})
export class MainParameterService {
  private readonly apiClient = inject(ApiClientService);

  readonly defaultInclude = {
    mainParameter: true,
    parameterType: true,
    domain: true,
    apiSource: true,
    responseType: true,
    service: true,
    subService: true,
    source: true,
    overallGroupingValue: true,
    specialCommodityValue: true,
    productCategory: true,
    country: true,
    state: true
  };

  getMainParameters(payload: MainParameterFilterPayload = {}): Observable<{ data: { data: MainParameter[]; totalRecords: number } }> {
    return this.apiClient.post<{ data: { data: MainParameter[]; totalRecords: number } }>(
      MAIN_PARAMETER_ENDPOINTS.GET_ALL,
      payload
    );
  }

  getMainParameterDetail(id: string, payload?: any): Observable<{ data: { data: MainParameter } | MainParameter }> {
    const finalPayload = {
      ...payload,
      include: {
        ...this.defaultInclude,
        ...(payload?.include || {})
      }
    };
    return this.apiClient.post<{ data: { data: MainParameter } | MainParameter }>(
      `${MAIN_PARAMETER_ENDPOINTS.GET_DETAIL}/${id}`,
      finalPayload
    );
  }

  getQuickCodesByIds(ids: string[]): Observable<any> {
    return this.apiClient.post(QUICK_CODE_ENDPOINTS.GET_ALL, {
      filters: { id: { in: ids } },
      limit: ids.length
    });
  }

  getCountry(payload: any = {}): Observable<any> {
    return this.apiClient.post(COUNTRY_ENDPOINTS.GET_ALL, payload);
  }

  getState(payload: any = {}): Observable<any> {
    return this.apiClient.post(STATE_ENDPOINTS.GET_ALL, payload);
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
