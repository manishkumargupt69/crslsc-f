import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { TRIP_ADVANCE_MASTER_ENDPOINTS, SUB_ADVANCE_TYPE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class TripAdvanceService {
    private readonly apiClient = inject(ApiClientService);

    addSubAdvanceType(payload: any): Observable<any> {
        return this.apiClient.post(SUB_ADVANCE_TYPE_ENDPOINTS.ADD, payload);
    }

    updateSubAdvanceType(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${SUB_ADVANCE_TYPE_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailSubAdvanceType(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${TRIP_ADVANCE_MASTER_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    addTripAdvance(payload: any): Observable<any> {
        return this.apiClient.post(TRIP_ADVANCE_MASTER_ENDPOINTS.ADD, payload);
    }

    updateTripAdvance(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${TRIP_ADVANCE_MASTER_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailTripAdvance(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${TRIP_ADVANCE_MASTER_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

}
