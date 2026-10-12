import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { GPS_ENDPOINTS, POSTALCODE_ENDPOINTS, REGION_ENDPOINTS, SUB_ZONE_ENDPOINTS, SUBURB_ENDPOINTS, TRANSPORT_ROUTE_ENDPOINTS, VEHICLE_LAST_STATUS, ZONE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class GpsService {
    private readonly apiClient = inject(ApiClientService);

    getGPS(payload: any): Observable<any> {
        return this.apiClient.post(GPS_ENDPOINTS.GPS_DATA, payload);
    }

    getGpsPov(payload: any): Observable<any> {
        return this.apiClient.post(GPS_ENDPOINTS.GPS_POV, payload);
    }

    getVehicleLastStatus(payload: any): Observable<any> {
        return this.apiClient.post(VEHICLE_LAST_STATUS.GET_ALL, payload);
    }


}
