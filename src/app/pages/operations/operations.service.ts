import { CFR_EVENT_ENDPOINTS, VEHICLE_TOOLS } from '@/apiEndPoint';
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
}
