import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DOCUMENT_TYPE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class DocTypeService {
    private readonly apiClient = inject(ApiClientService);

    addDocType(payload: any): Observable<any> {
        return this.apiClient.post(DOCUMENT_TYPE_ENDPOINTS.ADD, payload);
    }

    updateDocType(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${DOCUMENT_TYPE_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailDocType(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${DOCUMENT_TYPE_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

}
