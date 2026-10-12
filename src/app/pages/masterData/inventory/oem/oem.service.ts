import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
    GHU_ENDPOINTS,
    ITEM_ENDPOINTS,
    ITEM_GROUP_ENDPOINTS,
    ITEM_SUB_GROUP_ENDPOINTS,
    OEM_ENDPOINTS,
    OEM_PRODUCT_ENDPOINTS,
    STORE_ENDPOINTS
} from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class OemService {
    private readonly apiClient = inject(ApiClientService);

    // OEM
    addOem(payload: any): Observable<any> {
        return this.apiClient.post(OEM_ENDPOINTS.ADD, payload);
    }

    updateOem(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${OEM_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailOem(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${OEM_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    // OEM product
    addOemProduct(payload: any): Observable<any> {
        return this.apiClient.post(OEM_PRODUCT_ENDPOINTS.ADD, payload);
    }

    updateOemProduct(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${OEM_PRODUCT_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailOemProduct(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${OEM_PRODUCT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    getOemProduct(payload: any): Observable<any> {
        return this.apiClient.post(OEM_PRODUCT_ENDPOINTS.GET_ALL, payload);
    }

    deleteOemProduct(ids: string[]): Observable<any> {
        return this.apiClient.delete(OEM_PRODUCT_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

}
