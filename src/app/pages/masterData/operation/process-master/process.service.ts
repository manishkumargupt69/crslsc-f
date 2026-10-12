import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { PROCESS_MASTER_ENDPOINTS, SUB_PROCESS_FORM_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class ProcessService {
    private readonly apiClient = inject(ApiClientService);

    addProcess(payload: any): Observable<any> {
        return this.apiClient.post(PROCESS_MASTER_ENDPOINTS.ADD, payload);
    }

    updateProcess(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${PROCESS_MASTER_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailProcess(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${PROCESS_MASTER_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    getSubProcessForm(payload: any): Observable<any> {
        return this.apiClient.post(SUB_PROCESS_FORM_ENDPOINTS.GET_ALL, payload);
    }

    deleteSubProcessForm(ids: string[]): Observable<{ status: string; data: any }> {
        return this.apiClient.delete<{ status: string; data: any }>(
            `${SUB_PROCESS_FORM_ENDPOINTS.DELETE}`, 'api',
            { body: { ids } }
        );
    }

    updateSubProcessForm(id: string, data: any): Observable<{ status: string; data: any }> {
        return this.apiClient.put<{ status: string; data: any }>(
            `${SUB_PROCESS_FORM_ENDPOINTS.UPDATE}/${id}`, data
        );
    }

    addSubProcessForm(data: any): Observable<{ status: string; data: any }> {
        return this.apiClient.post<{ status: string; data: any }>(
            `${SUB_PROCESS_FORM_ENDPOINTS.ADD}`, data
        );
    }

    detailSubProcessForm(id: string, payload: any): Observable<any> {
        return this.apiClient.post(`${SUB_PROCESS_FORM_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

}
