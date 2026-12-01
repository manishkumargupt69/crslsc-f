import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { ACTIVITY_MASTER_ENDPOINTS, ASSESMENT_REQUEST_ENDPOINTS, CITY_ENDPOINTS, COUNTRY_ENDPOINTS, INSTRUCTION_ENDPOINTS, PROCESS_MASTER_ENDPOINTS, SERVICE_NETWORK_ENDPOINTS, SHIP_POINT_ENDPOINTS, STATE_ENDPOINTS, SUB_SERVICE_ENDPOINTS, TRANSPORT_ROUTE_ENDPOINTS } from '@/apiEndPoint';
import { AssessmentDashboardData, AssessmentDashboardFilterPayload } from '@/pages/dashboard/assessment-dashboard/assessment-dashboard.model';
import { filterMockAssessmentDashboard } from '@/pages/dashboard/assessment-dashboard/assessment-dashboard.mock';

@Injectable({
  providedIn: 'root'
})
export class OperationService {
  private readonly apiClient = inject(ApiClientService);

  getInstruction(payload: any): Observable<any> {
    return this.apiClient.post(INSTRUCTION_ENDPOINTS.GET_ALL, payload);
  }

  deleteInstruction(ids: string[]): Observable<any> {
    return this.apiClient.delete(INSTRUCTION_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getShipPoint(payload: any): Observable<any> {
    return this.apiClient.post(SHIP_POINT_ENDPOINTS.GET_ALL, payload);
  }

  deleteShipPoint(ids: string[]): Observable<any> {
    return this.apiClient.delete(SHIP_POINT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getTransportRoute(payload: any): Observable<any> {
    return this.apiClient.post(TRANSPORT_ROUTE_ENDPOINTS.GET_ALL, payload);
  }

  deleteTransportRoute(ids: string[]): Observable<any> {
    return this.apiClient.delete(TRANSPORT_ROUTE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getServiceNetwork(payload: any): Observable<any> {
    return this.apiClient.post(SERVICE_NETWORK_ENDPOINTS.GET_ALL, payload);
  }

  getSubService(payload: any): Observable<any> {
    return this.apiClient.post(SUB_SERVICE_ENDPOINTS.GET_ALL, payload);
  }

  deleteServiceNetwork(ids: string[]): Observable<any> {
    return this.apiClient.delete(SERVICE_NETWORK_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getCountry(payload: any): Observable<any> {
    return this.apiClient.post(COUNTRY_ENDPOINTS.GET_ALL, payload);
  }

  deleteCountry(ids: string[]): Observable<any> {
    return this.apiClient.delete(COUNTRY_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }
  getState(payload: any): Observable<any> {
    return this.apiClient.post(STATE_ENDPOINTS.GET_ALL, payload);
  }

  deleteState(ids: string[]): Observable<any> {
    return this.apiClient.delete(STATE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getCity(payload: any): Observable<any> {
    return this.apiClient.post(CITY_ENDPOINTS.GET_ALL, payload);
  }

  facilityCity(payload: any): Observable<any> {
    return this.apiClient.post(CITY_ENDPOINTS.FACILITY, payload);
  }

  deleteCity(ids: string[]): Observable<any> {
    return this.apiClient.delete(CITY_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getActivity(payload: any): Observable<any> {
    return this.apiClient.post(ACTIVITY_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  deleteActivity(ids: string[]): Observable<any> {
    return this.apiClient.delete(ACTIVITY_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getProcess(payload: any): Observable<any> {
    return this.apiClient.post(`${PROCESS_MASTER_ENDPOINTS.GET_ALL}`, payload);
  }

  deleteProcess(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete(PROCESS_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // assignment request
  getAssesmentRequest(payload: any): Observable<any> {
    return this.apiClient.post(ASSESMENT_REQUEST_ENDPOINTS.GET_ALL, payload);
  }

  getAssesmentRequestDetail(id: string, payload?: any): Observable<any> {
    return this.apiClient.post(`${ASSESMENT_REQUEST_ENDPOINTS.GET_DETAIL}/${id}`, payload || {});
  }

  addAssesmentRequest(data: any): Observable<any> {
    return this.apiClient.post(ASSESMENT_REQUEST_ENDPOINTS.ADD, data);
  }

  updateAssesmentRequest(id: string, data: any): Observable<any> {
    return this.apiClient.put(`${ASSESMENT_REQUEST_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteAssesmentRequest(ids: string[]): Observable<any> {
    return this.apiClient.delete(ASSESMENT_REQUEST_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  assignAuditor(id: string, payload: {}): Observable<any> {
    return this.apiClient.put(`${ASSESMENT_REQUEST_ENDPOINTS.ASSIGN_AUDITOR}/${id}`, payload);
  }

  auditAssessmentParameters(id: string, payload: FormData | any): Observable<any> {
    return this.apiClient.put(`${ASSESMENT_REQUEST_ENDPOINTS.AUDIT_PARAMETERS}/${id}`, payload);
  }

  getAssignedClients(): Observable<any> {
    return this.apiClient.get(ASSESMENT_REQUEST_ENDPOINTS.ASSIGNED_CLIENTS);
  }

  getAssessmentDashboard(payload: AssessmentDashboardFilterPayload = {}): Observable<{ data: AssessmentDashboardData }> {
    return of({ data: filterMockAssessmentDashboard(payload) });
  }
}
