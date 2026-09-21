import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { SETTINGS_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService, HttpOptions } from '@/core/api/api-client.service';
import {
  UserItem,
  UserListResponse,
  UserQueryFilter,
} from './users.models';

/**
 * Feature Domain Service for User Management.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 */
@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly apiClient = inject(ApiClientService);

  // In-memory fallback mock dataset
  private mockUsers: UserItem[] = [
    {
      id: 'usr-1',
      username: 'admin',
      fullName: 'Alex Taylor',
      email: 'admin@clsrc.com',
      phone: '+91 98765 43210',
      role: 'Administrator',
      branch: 'Delhi Central Hub',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'usr-2',
      username: 'vikram.singh',
      fullName: 'Vikram Singh',
      email: 'vikram.singh@clsrc.com',
      phone: '+91 98111 22334',
      role: 'Branch Logistics Manager',
      branch: 'Mumbai Port Operations',
      isActive: true,
      createdAt: '2026-01-08T10:00:00Z',
    },
    {
      id: 'usr-3',
      username: 'priya.nair',
      fullName: 'Priya Nair',
      email: 'priya.nair@clsrc.com',
      phone: '+91 98222 33445',
      role: 'Operations Specialist',
      branch: 'Bangalore Tech Zone Hub',
      isActive: true,
      createdAt: '2026-01-12T11:30:00Z',
    },
    {
      id: 'usr-4',
      username: 'karthik.rajan',
      fullName: 'Karthik Rajan',
      email: 'karthik.rajan@clsrc.com',
      phone: '+91 98333 44556',
      role: 'Operations Specialist',
      branch: 'Chennai Freight Depot',
      isActive: true,
      createdAt: '2026-01-15T14:15:00Z',
    },
    {
      id: 'usr-5',
      username: 'ananya.roy',
      fullName: 'Ananya Roy',
      email: 'ananya.roy@clsrc.com',
      phone: '+91 98444 55667',
      role: 'Compliance Auditor',
      branch: 'Kolkata Eastern Spoke',
      isActive: false,
      createdAt: '2026-01-20T16:00:00Z',
    },
  ];

  getUsers(filter?: UserQueryFilter): Observable<UserListResponse> {
    const params: Record<string, string | number | boolean> = {};
    if (filter?.page !== undefined) params['page'] = filter.page;
    if (filter?.pageSize !== undefined) params['pageSize'] = filter.pageSize;
    if (filter?.search) params['search'] = filter.search;
    if (filter?.role) params['role'] = filter.role;
    if (filter?.branch) params['branch'] = filter.branch;
    if (filter?.isActive !== undefined) params['isActive'] = filter.isActive;
    if (filter?.sortBy) params['sortBy'] = filter.sortBy;
    if (filter?.sortOrder) params['sortOrder'] = filter.sortOrder;

    const options: HttpOptions = { params };

    return this.apiClient
      .get<UserListResponse>(SETTINGS_ENDPOINTS.USERS, 'api', options)
      .pipe(
        catchError(() => {
          let items = [...this.mockUsers];

          if (filter?.search) {
            const query = filter.search.toLowerCase();
            items = items.filter(
              (u) =>
                u.username.toLowerCase().includes(query) ||
                u.fullName.toLowerCase().includes(query) ||
                u.email.toLowerCase().includes(query) ||
                u.phone.toLowerCase().includes(query),
            );
          }

          if (filter?.role) {
            items = items.filter((u) => u.role === filter.role);
          }

          if (filter?.branch) {
            items = items.filter((u) => u.branch === filter.branch);
          }

          if (filter?.isActive !== undefined) {
            items = items.filter((u) => u.isActive === filter.isActive);
          }

          const page = filter?.page ?? 1;
          const pageSize = filter?.pageSize ?? 10;
          const totalRecords = items.length;
          const start = (page - 1) * pageSize;
          const pagedItems = items.slice(start, start + pageSize);

          return of({
            items: pagedItems,
            totalRecords,
            page,
            pageSize,
          });
        }),
      );
  }

  getUserById(id: string): Observable<UserItem | null> {
    return this.apiClient
      .get<UserItem>(`${SETTINGS_ENDPOINTS.USERS}/${id}`, 'api')
      .pipe(
        catchError(() => {
          const found = this.mockUsers.find((u) => u.id === id);
          return of(found ? { ...found } : null);
        }),
      );
  }

  createUser(data: Partial<UserItem>): Observable<UserItem> {
    return this.apiClient
      .post<UserItem>(SETTINGS_ENDPOINTS.USERS, data, 'api')
      .pipe(
        catchError(() => {
          const newUser: UserItem = {
            id: `usr-${Date.now()}`,
            username: data.username || `user_${Date.now().toString().slice(-4)}`,
            fullName: data.fullName || 'New User',
            email: data.email || '',
            phone: data.phone || '',
            role: data.role || 'Operations Specialist',
            branch: data.branch || 'Delhi Central Hub',
            isActive: data.isActive ?? true,
            createdAt: new Date().toISOString(),
          };
          this.mockUsers.unshift(newUser);
          return of(newUser);
        }),
      );
  }

  updateUser(id: string, data: Partial<UserItem>): Observable<UserItem> {
    return this.apiClient
      .put<UserItem>(`${SETTINGS_ENDPOINTS.USERS}/${id}`, data, 'api')
      .pipe(
        catchError(() => {
          const index = this.mockUsers.findIndex((u) => u.id === id);
          if (index !== -1) {
            this.mockUsers[index] = {
              ...this.mockUsers[index],
              ...data,
              updatedAt: new Date().toISOString(),
            };
            return of(this.mockUsers[index]);
          }
          return of({ ...data, id } as UserItem);
        }),
      );
  }

  deleteUser(id: string): Observable<boolean> {
    return this.apiClient
      .delete<boolean>(`${SETTINGS_ENDPOINTS.USERS}/${id}`, 'api')
      .pipe(
        map(() => true),
        catchError(() => {
          const user = this.mockUsers.find((u) => u.id === id);
          if (user?.username === 'admin') {
            throw new Error('Primary administrator account cannot be deleted');
          }
          this.mockUsers = this.mockUsers.filter((u) => u.id !== id);
          return of(true);
        }),
      );
  }
}
