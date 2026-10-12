import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { INSPECTION_FORM_ENDPOINTS } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';
import { InspectionFormSearchResponse } from './questionnaire-form.model';

@Injectable({
  providedIn: 'root'
})
export class QuestionnaireFormService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.baseUrls.api;

  search(payload: object): Observable<InspectionFormSearchResponse> {
    return this.http.post<InspectionFormSearchResponse>(
      `${this.baseUrl}${INSPECTION_FORM_ENDPOINTS.GET_ALL}`,
      payload
    );
  }

  getDetail(id: string): Observable<unknown> {
    return this.http.get(`${this.baseUrl}${INSPECTION_FORM_ENDPOINTS.GET_DETAIL}/${id}`);
  }

  delete(ids: string[]): Observable<unknown> {
    return this.http.request('delete', `${this.baseUrl}${INSPECTION_FORM_ENDPOINTS.DELETE}`, {
      body: { ids }
    });
  }
}
