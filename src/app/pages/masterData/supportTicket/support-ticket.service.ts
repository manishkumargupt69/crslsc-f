import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { APPLICATION_ENDPOINTS, PROBLEM_TYPE_ENDPOINTS, SUB_PROCESS_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class SupportTicketService {
  private readonly apiClient = inject(ApiClientService);

  getApplication(payload: any): Observable<any> {
    return this.apiClient.post(APPLICATION_ENDPOINTS.GET_ALL, payload);
  }

  deleteApplication(ids: string[]): Observable<any> {
    return this.apiClient.delete(APPLICATION_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getProblemType(payload: any): Observable<any> {
    return this.apiClient.post(PROBLEM_TYPE_ENDPOINTS.GET_ALL, payload);
  }

  deleteProblemType(ids: string[]): Observable<any> {
    return this.apiClient.delete(PROBLEM_TYPE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // support ticket setup form
  getSubProcess(payload: any): Observable<any> {
    return this.apiClient.post(SUB_PROCESS_ENDPOINTS.GET_ALL, payload);
  }

  deleteSubProcess(ids: string[]): Observable<any> {
    return this.apiClient.delete(SUB_PROCESS_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

}
