import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { USER_ENDPOINTS, ROLE_ENDPOINTS, LOGIN_ENDPOINTS, MY_TICKETS_ENDPOINTS, SUPPORT_TICKET_ENDPOINTS } from '@/apiEndPoint';
import { HttpHeaders } from '@angular/common/http';

@Injectable({
    providedIn: 'root'
})
export class TicketService {
    private readonly apiClient = inject(ApiClientService);


    getMyTickets(payload: any): Observable<any> {
        return this.apiClient.post(`${MY_TICKETS_ENDPOINTS['GET_ALL']}`, payload);
    }

    getTicketChat(id: string): Observable<{ status: string; data: any }> {
        return this.apiClient.get<{ status: string; data: any }>(
            `${MY_TICKETS_ENDPOINTS['CHAT']}/${id}`
        );
    }
    addSupportTicket(payload: any): Observable<any> {
        return this.apiClient.post(SUPPORT_TICKET_ENDPOINTS.ADD, payload);
    }

    updateSupportTicket(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${SUPPORT_TICKET_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailSupportTicket(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${SUPPORT_TICKET_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    getSupportTicket(payload: any): Observable<any> {
        return this.apiClient.post(`${SUPPORT_TICKET_ENDPOINTS.GET_ALL}`, payload);
    }

    deleteSupportTicket(ids: string[]): Observable<{ status: string; data: any }> {
        return this.apiClient.delete(SUPPORT_TICKET_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

}
