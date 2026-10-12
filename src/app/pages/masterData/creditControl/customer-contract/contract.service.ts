import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { CUSTOMER_CONTRACT_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class ContractService {
    private readonly apiClient = inject(ApiClientService);

    addContract(payload: any): Observable<any> {
        return this.apiClient.post(CUSTOMER_CONTRACT_ENDPOINTS.ADD, payload);
    }

    updateContract(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${CUSTOMER_CONTRACT_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailContract(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${CUSTOMER_CONTRACT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

}
