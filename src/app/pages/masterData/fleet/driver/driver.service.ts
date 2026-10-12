import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DRIVER_MASTER_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class DriverService {
    private readonly apiClient = inject(ApiClientService);

    addDriver(payload: any): Observable<any> {
        return this.apiClient.post(DRIVER_MASTER_ENDPOINTS.ADD, payload);
    }

    updateDriver(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${DRIVER_MASTER_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailDriver(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${DRIVER_MASTER_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

}
