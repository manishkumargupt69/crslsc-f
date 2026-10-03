import { inject, Injectable } from '@angular/core';
import { map, Observable, of, tap } from 'rxjs';
import { BRANCH_ENDPOINTS, ROLE_ENDPOINTS, USER_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  BranchLookupItem,
  CreateUserPayload,
  RoleLookupItem,
  UpdateUserPayload,
  UserItem,
  UserListResponse,
  UserQueryFilter,
} from './users.models';

/**
 * Feature Domain Service for User Management.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component → Feature Service → ApiClientService).
 * Includes client-side lookup caching for roles and branches.
 */
@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly apiClient = inject(ApiClientService);

  private cachedRoles: RoleLookupItem[] | null = null;
  private cachedBranches: BranchLookupItem[] | null = null;

  getUsers(filter?: UserQueryFilter): Observable<UserListResponse> {
    const payload = {
      page: filter?.page ?? 1,
      limit: filter?.pageSize ?? 25,
      sortBy: filter?.sortBy || 'createdAt',
      sortOrder: filter?.sortOrder || 'desc',
      ...(filter?.search ? { search: { fullName: filter.search } } : {}),
      filters: {
        ...(filter?.roleId ? { roleId: filter.roleId } : {}),
        ...(filter?.branchId ? { branchId: filter.branchId } : {}),
      },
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
          const totalRecords = body?.total ?? body?.totalRecords ?? items.length;
          return { items, totalRecords, page: payload.page, pageSize: payload.limit };
        }),
      );
  }

  getUserById(id: string): Observable<{ status: string; data: UserItem }> {
    return this.apiClient.post<{ status: string; data: UserItem }>(
      `${USER_ENDPOINTS.GET_DETAIL}/${id}`,
      {},
    );
  }

  createUser(data: CreateUserPayload): Observable<{ status: string; message: string; data: UserItem }> {
    return this.apiClient.post<{ status: string; message: string; data: UserItem }>(
      USER_ENDPOINTS.ADD,
      data,
    );
  }

  updateUser(
    id: string,
    data: UpdateUserPayload,
  ): Observable<{ status: string; message: string; data: UserItem }> {
    return this.apiClient.put<{ status: string; message: string; data: UserItem }>(
      `${USER_ENDPOINTS.UPDATE}/${id}`,
      data,
    );
  }

  deleteUsers(ids: string[]): Observable<{ status: string; message: string }> {
    return this.apiClient.delete<{ status: string; message: string }>(
      USER_ENDPOINTS.DELETE,
      'api',
      { body: { ids } },
    );
  }

  updateStatus(id: string, data: { isActive: boolean }): Observable<any> {
    return this.apiClient.put(`${USER_ENDPOINTS.UPDATE_STATUS}/${id}`, data);
  }

  // ── Lookup Caches ──────────────────────────────────────────────────────────

  getRoles(): Observable<RoleLookupItem[]> {
    if (this.cachedRoles) return of(this.cachedRoles);
    return this.apiClient
      .post<any>(ROLE_ENDPOINTS.GET_ALL, {
        page: 1,
        limit: 100,
        sortBy: 'roleName',
        sortOrder: 'asc',
        filters: { isActive: true },
      })
      .pipe(
        tap((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          this.cachedRoles = (list as any[]).map((r: any) => ({
            id: r.id,
            roleName: r.roleName || r.name || '',
            roleCode: r.roleCode || '',
          }));
        }),
      ) as unknown as Observable<RoleLookupItem[]>;
  }

  getBranches(): Observable<BranchLookupItem[]> {
    if (this.cachedBranches) return of(this.cachedBranches);
    return this.apiClient
      .post<any>(BRANCH_ENDPOINTS.GET_ALL, {
        page: 1,
        limit: 200,
        sortBy: 'branchName',
        sortOrder: 'asc',
        filters: { isActive: true },
      })
      .pipe(
        tap((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          this.cachedBranches = (list as any[]).map((b: any) => ({
            id: b.id,
            branchName: b.branchName || b.name || '',
            branchCode: b.branchCode || '',
          }));
        }),
      ) as unknown as Observable<BranchLookupItem[]>;
  }
}
