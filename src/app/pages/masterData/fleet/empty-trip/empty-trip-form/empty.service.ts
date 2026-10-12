
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
    EMPTY_TRIP_ENDPOINTS,
} from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class EmptyTripService {
    private readonly apiClient = inject(ApiClientService);

    updateEmptyTrip(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${EMPTY_TRIP_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    addEmptyTrip(payload: any): Observable<any> {
        return this.apiClient.post(EMPTY_TRIP_ENDPOINTS.ADD, payload);
    }


}
