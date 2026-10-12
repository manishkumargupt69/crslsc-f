import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { EVENT_ENDPOINTS, SUB_EVENT_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class EventService {
    private readonly apiClient = inject(ApiClientService);

    addEvent(payload: any): Observable<any> {
        return this.apiClient.post(EVENT_ENDPOINTS.ADD, payload);
    }

    updateEvent(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${EVENT_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailEvent(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${EVENT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    addSubEvent(payload: any): Observable<any> {
        return this.apiClient.post(SUB_EVENT_ENDPOINTS.ADD, payload);
    }

    updateSubEvent(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${SUB_EVENT_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailSubEvent(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${SUB_EVENT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

}
