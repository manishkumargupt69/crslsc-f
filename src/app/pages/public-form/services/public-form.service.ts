import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';

@Injectable({
  providedIn: 'root'
})
export class PublicFormService {
  private readonly apiClient = inject(ApiClientService);

  getQuestionnaire(id: string, payload: any = {}): Observable<any> {
    const headers = new HttpHeaders().set('X-Skip-Interceptor', 'true');
    return this.apiClient.post<any>(`public/questionnaire/${id}`, payload, 'api', { headers });
  }

  submitResponse(id: string, payload: any): Observable<any> {
    const headers = new HttpHeaders().set('X-Skip-Interceptor', 'true');
    return this.apiClient.post<any>(`public/submitQuestionaryResponse/${id}`, payload, 'api', { headers });
  }
}
