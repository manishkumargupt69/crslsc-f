import { BOOKING_ENDPOINTS, GN, VISIBILITY_ENDPOINTS, HUB_INVENTORY_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class VisibilityService {
    private readonly apiClient = inject(ApiClientService);

    searchBooking(payload: any): Observable<any> {
        return this.apiClient.post(BOOKING_ENDPOINTS.GET_ALL, payload);
    }

    getBookingDetails(id: string, payload: any): Observable<any> {
        return this.apiClient.post(`${BOOKING_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    getGcDetails(id: string, payload: any): Observable<any> {
        return this.apiClient.post(`${GN.GET_DETAIL}/${id}`, payload);
    }

    searchGc(payload: any): Observable<any> {
        return this.apiClient.post(GN.GET_ALL, payload);
    }

    getCnTrackingInfo(payload: any): Observable<any> {
        return this.apiClient.post(VISIBILITY_ENDPOINTS.CN_TRACKING, payload);
    }

    getPackageTrackingInfo(payload: any): Observable<any> {
        return this.apiClient.post(VISIBILITY_ENDPOINTS.PACKAGE_TRACKING, payload);
    }

    getTripTrackingInfo(payload: any): Observable<any> {
        return this.apiClient.post(VISIBILITY_ENDPOINTS.TRIP_TRACKING, payload);
    }

    getOrderTrackingInfo(payload: any): Observable<any> {
        return this.apiClient.post(VISIBILITY_ENDPOINTS.ORDER_TRACKING, payload);
    }

    getGhuDepsHistory(cnId: string, payload: any = {}): Observable<any> {
        return this.apiClient.post(`${HUB_INVENTORY_ENDPOINTS.DEPS_HISTORY}/${cnId}`, payload);
    }
}
