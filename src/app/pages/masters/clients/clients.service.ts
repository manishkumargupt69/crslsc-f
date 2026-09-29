import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { CLIENT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  ClientItem,
  ClientListResponse,
  ClientQueryFilter,
} from './clients.models';

/**
 * Feature Domain Service for Clients Master.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Uses exact TMS CLIENT_ENDPOINTS without hardcoded mock data.
 */
@Injectable({
  providedIn: 'root',
})
export class ClientService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Fetches paginated, filtered clients from backend API.
   */
  getClients(filter: ClientQueryFilter = {}): Observable<ClientListResponse> {
    const payload = {
      page: filter.page ?? 1,
      limit: filter.pageSize ?? 25,
      search: filter.search || '',
      sortBy: '',
      sortOrder: '',
      filters: filter.isActive !== undefined ? { isActive: filter.isActive } : {},
    };

    return this.apiClient
      .post<any>(CLIENT_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items: ClientItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body)
            ? body
            : [];
          const totalRecords = body?.total ?? items.length;

          return {
            items,
            totalRecords,
            page: payload.page,
            pageSize: payload.limit,
          };
        }),
      );
  }

  /**
   * Fetches client details by ID.
   */
  getClientById(id: string): Observable<ClientItem> {
    return this.apiClient
      .post<any>(`${CLIENT_ENDPOINTS.GET_DETAIL}/${id}`, {})
      .pipe(map((res) => res?.data?.data ?? res?.data ?? res));
  }

  /**
   * Creates a new client.
   */
  createClient(data: Partial<ClientItem>): Observable<any> {
    return this.apiClient.post(CLIENT_ENDPOINTS.ADD, data);
  }

  /**
   * Updates an existing client.
   */
  updateClient(id: string, data: Partial<ClientItem>): Observable<any> {
    return this.apiClient.put(`${CLIENT_ENDPOINTS.UPDATE}/${id}`, data);
  }

  /**
   * Deletes a client by ID.
   */
  deleteClient(id: string): Observable<any> {
    return this.apiClient.delete(CLIENT_ENDPOINTS.DELETE, 'api', {
      body: { ids: [id] },
    });
  }

  /**
   * Deletes multiple clients by IDs.
   */
  deleteClients(ids: string[]): Observable<any> {
    return this.apiClient.delete(CLIENT_ENDPOINTS.DELETE, 'api', {
      body: { ids },
    });
  }

  /**
   * Toggles client active/inactive status.
   */
  updateStatus(id: string, data: any): Observable<any> {
    return this.apiClient.put(`${CLIENT_ENDPOINTS.STATUS}/${id}`, data);
  }

  /**
   * Uploads client logo.
   */
  uploadLogo(id: string, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.apiClient.put(`${CLIENT_ENDPOINTS.UPLOAD_LOGO}/${id}`, formData);
  }

  /**
   * Gets client logo signed URL.
   */
  getLogoSignedUrl(path: string): Observable<any> {
    return this.apiClient.get(CLIENT_ENDPOINTS.LOGO_SIGNED_URL, 'api', {
      params: { path },
    });
  }
}
