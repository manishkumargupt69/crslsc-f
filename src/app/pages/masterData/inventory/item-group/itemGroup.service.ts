import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
    GHU_ENDPOINTS,
    ITEM_ENDPOINTS,
    ITEM_GROUP_ENDPOINTS,
    ITEM_SUB_GROUP_ENDPOINTS,
    OEM_ENDPOINTS,
    STORE_ENDPOINTS
} from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class ItemGroupService {
    private readonly apiClient = inject(ApiClientService);

    // item group
    addItemGroup(payload: any): Observable<any> {
        return this.apiClient.post(ITEM_GROUP_ENDPOINTS.ADD, payload);
    }

    updateItemGroup(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${ITEM_GROUP_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailItemGroup(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${ITEM_GROUP_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    // item sub group
    addItemSubGroup(payload: any): Observable<any> {
        return this.apiClient.post(ITEM_SUB_GROUP_ENDPOINTS.ADD, payload);
    }

    updateItemSubGroup(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${ITEM_SUB_GROUP_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailItemSubGroup(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${ITEM_SUB_GROUP_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    deleteItemSubGroup(ids: string[]): Observable<any> {
        return this.apiClient.delete(ITEM_SUB_GROUP_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

}
