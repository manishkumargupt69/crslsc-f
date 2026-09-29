import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { USER_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  UserItem,
  UserListResponse,
  UserQueryFilter,
} from './users.models';

/**
 * Feature Domain Service for User Management.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Uses exact TMS USER_ENDPOINTS without hardcoded mock data.
 */
@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Fetches paginated, filtered users from backend API.
   */
  getUsers(filter?: UserQueryFilter): Observable<UserListResponse> {
    const payload = {
      page: filter?.page ?? 1,
      limit: filter?.pageSize ?? 25,
      search: filter?.search || '',
      sortBy: filter?.sortBy || '',
      sortOrder: filter?.sortOrder || '',
      filters: filter?.role ? { role: filter.role } : {},
    };

    return this.apiClient
      .post<any>(USER_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items: UserItem[] = Array.isArray(body?.data)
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
   * Fetches user details by ID.
   */
  getUserById(id: string): Observable<UserItem> {
    return this.apiClient
      .post<any>(`${USER_ENDPOINTS.GET_DETAIL}/${id}`, {})
      .pipe(map((res) => res?.data?.data ?? res?.data ?? res));
  }

  /**
   * Creates a new user.
   */
  createUser(data: Partial<UserItem>): Observable<any> {
    return this.apiClient.post(USER_ENDPOINTS.ADD, data);
  }

  /**
   * Updates an existing user.
   */
  updateUser(id: string, data: Partial<UserItem>): Observable<any> {
    return this.apiClient.put(`${USER_ENDPOINTS.UPDATE}/${id}`, data);
  }

  /**
   * Deletes a user by ID.
   */
  deleteUser(id: string): Observable<any> {
    return this.apiClient.delete(USER_ENDPOINTS.DELETE, 'api', {
      body: { ids: [id] },
    });
  }

  /**
   * Deletes multiple users by IDs.
   */
  deleteUsers(ids: string[]): Observable<any> {
    return this.apiClient.delete(USER_ENDPOINTS.DELETE, 'api', {
      body: { ids },
    });
  }

  /**
   * Updates user status (active/inactive).
   */
  updateStatus(id: string, data: any): Observable<any> {
    return this.apiClient.put(`${USER_ENDPOINTS.UPDATE_STATUS}/${id}`, data);
  }
}
