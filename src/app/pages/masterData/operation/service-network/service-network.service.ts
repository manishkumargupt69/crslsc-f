import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { SERVICE_NETWORK_ENDPOINTS, TRANSPORT_ROUTE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class ServiceNetworkService {
    private readonly apiClient = inject(ApiClientService);

    addServiceNetwork(payload: any): Observable<any> {
        return this.apiClient.post(SERVICE_NETWORK_ENDPOINTS.ADD, payload);
    }

    updateServiceNetwork(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${SERVICE_NETWORK_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailServiceNetwork(id: string, payload: any): Observable<any> {
        return this.apiClient.post(`${SERVICE_NETWORK_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

}
