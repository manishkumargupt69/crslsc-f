
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
    TRIP_ENDPOINTS,
    TRIPSHEET_ENDPOINTS,
} from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class TripService {
    private readonly apiClient = inject(ApiClientService);

    detailTrip(id: string, payload: any): Observable<any> {
        return this.apiClient.post(`${TRIP_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    cancelTrip(id: string, payload: { reason: string }): Observable<any> {
        return this.apiClient.put(`${TRIP_ENDPOINTS.CANCEL_TRIP}/${id}`, payload);
    }

    startTrip(id: string, payload: { startDate: string; remark?: string }): Observable<any> {
        return this.apiClient.put(`${TRIP_ENDPOINTS.START_TRIP}/${id}`, payload);
    }

    endTrip(id: string, payload: { endDate: string; remark?: string }): Observable<any> {
        return this.apiClient.put(`${TRIP_ENDPOINTS.END_TRIP}/${id}`, payload);
    }

    cancelEmptyTrip(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${TRIP_ENDPOINTS['CANCEL_TRIP']}/${id}`, payload);
    }

    release(id: any): Observable<any> {
        const endpoint = `${TRIPSHEET_ENDPOINTS.RELEASE_TRIP}/${id}`;
        return this.apiClient.put(endpoint, {});
    }

    allocateResources(payload: any): Observable<any> {
        const endpoint = `${TRIPSHEET_ENDPOINTS.ALLOCATE_TRIP}/${payload.tripId}`;
        return this.apiClient.put(endpoint, payload);
    }

}
