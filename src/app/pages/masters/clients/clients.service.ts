import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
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
   * Matches TMS GlobalService.getClient payload structure with relation inclusions.
   */
  getClients(filter: ClientQueryFilter = {}): Observable<ClientListResponse> {
    const payload: Record<string, any> = {
      page: filter.page ?? 1,
      limit: filter.pageSize ?? 25,
      ...(filter.search && typeof filter.search === 'string' && filter.search.trim()
        ? { search: { name: filter.search.trim() } }
        : typeof filter.search === 'object' && filter.search
          ? { search: filter.search }
          : {}),
      sortBy: filter.sortBy || 'createdAt',
      sortOrder: filter.sortOrder || 'desc',
      filters: filter.isActive !== undefined ? { isActive: filter.isActive } : {},
      include: {
        state: true,
        city: true,
        postalCode: true,
        activeInactiveHistory: true,
        apiAssignments: { include: { api: true } },
      },
    };

    return this.apiClient
      .post<any>(CLIENT_ENDPOINTS.GET_ALL, payload)
      .pipe(
        catchError(() => {
          // Retry with minimal payload if relations schema query fails
          return this.apiClient.post<any>(CLIENT_ENDPOINTS.GET_ALL, {
            page: payload['page'],
            limit: payload['limit'],
            search: payload['search'],
            sortBy: payload['sortBy'],
            sortOrder: payload['sortOrder'],
            filters: payload['filters'],
          });
        }),
        map((res) => {
          const body = res?.data ?? res;
          const items: ClientItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body)
            ? body
            : [];
          const totalRecords = body?.total ?? body?.totalRecords ?? items.length;

          return {
            items,
            totalRecords,
            page: payload['page'],
            pageSize: payload['limit'],
          };
        }),
      );
  }

  /**
   * Fetches client details by ID with relations.
   * Includes fallback retry on minimal payload if backend relations fail.
   */
  getClientById(id: string): Observable<ClientItem> {
    const payload = {
      include: {
        state: true,
        city: true,
        postalCode: true,
        activeInactiveHistory: true,
        apiAssignments: { include: { api: true } },
      },
    };
    return this.apiClient
      .post<any>(`${CLIENT_ENDPOINTS.GET_DETAIL}/${id}`, payload)
      .pipe(
        catchError(() => this.apiClient.post<any>(`${CLIENT_ENDPOINTS.GET_DETAIL}/${id}`, {})),
        map((res) => res?.data?.data ?? res?.data ?? res),
      );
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
