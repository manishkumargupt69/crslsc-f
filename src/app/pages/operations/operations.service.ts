import { CFR_EVENT_ENDPOINTS, VEHICLE_TOOLS, TRIP_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root'
})

export class OperationsService {
    constructor(private apiClient: ApiClientService) { }

    getCfrEvent(payload: any): Observable<any> {
        return this.apiClient.post(CFR_EVENT_ENDPOINTS.GET_ALL, payload);
    }

    getToolsByVehicleNumber(payload: { vehicleNumber: string }): Observable<any> {
        return this.apiClient.post(VEHICLE_TOOLS.TOOLS_BY_VEHICLE_NUMBER, payload);
    }

    fetchTripJobs(payload: any): Observable<any> {
        return this.apiClient.post(TRIP_ENDPOINTS.FETCH_TRIP_JOBS, payload);
    }

    addCnsToTrip(payload: { tripId: string; cnIds: string[] }): Observable<any> {
        return this.apiClient.post(TRIP_ENDPOINTS.ADD_CNS_TO_TRIP, payload);
    }
}
