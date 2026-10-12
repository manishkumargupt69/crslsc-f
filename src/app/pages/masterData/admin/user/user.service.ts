import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { USER_ENDPOINTS, ROLE_ENDPOINTS, LOGIN_ENDPOINTS } from '@/apiEndPoint';
import { HttpHeaders } from '@angular/common/http';

@Injectable({
    providedIn: 'root'
})
export class UserService {
    private readonly apiClient = inject(ApiClientService);

    addUser(payload: any): Observable<any> {
        return this.apiClient.post(USER_ENDPOINTS.ADD, payload);
    }

    updateUser(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${USER_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    detailUser(id: string, payload?: any): Observable<any> {
        return this.apiClient.post(`${USER_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    getRoleWithCompany(payload: any, headers?: HttpHeaders): Observable<any> {
        return this.apiClient.post(ROLE_ENDPOINTS.GET_ALL, payload, 'api', { headers });
    }

    adminResetUserPassword(payload: { id: string; newPassword: string; iv: string }): Observable<any> {
        return this.apiClient.post(LOGIN_ENDPOINTS.ADMIN_CHANGE_PASSWORD, payload);
    }

    updateUserStatus(id: string, data: any): Observable<{ status: string; data: any }> {
        return this.apiClient.put<{ status: string; data: any }>(
            `${USER_ENDPOINTS.UPDATE_STATUS}/${id}`, data
        );
    }

}
