import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { TRANSPORT_ROUTE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class TransportService {
    private readonly apiClient = inject(ApiClientService);

    addTransportRoute(payload: any): Observable<any> {
        return this.apiClient.post(TRANSPORT_ROUTE_ENDPOINTS.ADD, payload);
    }

    updateTransportRoute(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${TRANSPORT_ROUTE_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    getNetworkLeg(payload: any): Observable<any> {
        return this.apiClient.post(TRANSPORT_ROUTE_ENDPOINTS.GET_ALL, payload);
    }


}
