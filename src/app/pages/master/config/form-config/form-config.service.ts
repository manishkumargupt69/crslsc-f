import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, switchMap, of } from 'rxjs';
import { FORM_CONFIG_ENDPOINTS } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';
import { DynamicFormConfig, FormConfigSearchResponse } from './form-config.model';

@Injectable({
  providedIn: 'root'
})
export class FormConfigService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.baseUrls.api;

  search(payload: object): Observable<FormConfigSearchResponse> {
    return this.http.post<FormConfigSearchResponse>(
      `${this.baseUrl}${FORM_CONFIG_ENDPOINTS.GET_ALL}`,
      payload
    );
  }

  add(payload: DynamicFormConfig): Observable<unknown> {
    return this.http.post(`${this.baseUrl}${FORM_CONFIG_ENDPOINTS.ADD}`, payload);
  }

  update(id: string, payload: DynamicFormConfig): Observable<unknown> {
    return this.http.put(`${this.baseUrl}${FORM_CONFIG_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  delete(ids: string[]): Observable<unknown> {
    return this.http.request('delete', `${this.baseUrl}${FORM_CONFIG_ENDPOINTS.DELETE}`, {
      body: { ids }
    });
  }


  launch(id: string, payload: any): Observable<unknown> {
    return this.http.put(`${this.baseUrl}${FORM_CONFIG_ENDPOINTS.LAUNCH}/${id}`, payload);
  }

  getById(id: string): Observable<DynamicFormConfig | null> {
    return this.search({ filters: { id } }).pipe(
      map((response) => response?.data?.data?.[0] ?? null)
    );
  }

  getByIdOrFormId(id: string): Observable<DynamicFormConfig | null> {
    return this.search({ filters: { id } }).pipe(
      map((response) => response?.data?.data?.[0] ?? null),
      switchMap((config) => config ? of(config) : this.search({ filters: { formId: id } }).pipe(
        map((response) => response?.data?.data?.[0] ?? null)
      ))
    );
  }
}
