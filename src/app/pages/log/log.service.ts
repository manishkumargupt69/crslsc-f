import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { API_LOG_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class LogService {
    private readonly apiClient = inject(ApiClientService);

    getApiLog(payload: any): Observable<any> {
        return this.apiClient.post(API_LOG_ENDPOINTS.GET_ALL, payload);
    }

    detailApiLog(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${API_LOG_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }
}
