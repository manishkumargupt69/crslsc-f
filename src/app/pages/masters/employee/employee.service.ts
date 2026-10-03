import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable } from 'rxjs';
import { EMPLOYEE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  EmployeeItem,
  EmployeeListResponse,
  EmployeeQueryFilter,
} from './employee.models';

/**
 * Feature Domain Service for Employee Master.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Uses exact TMS EMPLOYEE_ENDPOINTS without hardcoded mock data.
 */
@Injectable({
  providedIn: 'root',
})
export class EmployeeService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Fetches paginated, filtered employees from backend API.
   * Matches working search payload pattern: empty sortBy/sortOrder by default
   * with automatic catchError retry on minimal payload.
   */
  getEmployees(filter: EmployeeQueryFilter = {}): Observable<EmployeeListResponse> {
    const payload: Record<string, any> = {
      page: filter.page ?? 1,
      limit: filter.pageSize ?? 25,
      search: filter.search?.trim() || '',
      sortBy: filter.sortBy || '',
      sortOrder: filter.sortOrder || '',
    };

    const filters: Record<string, any> = {};
    if (filter.isActive !== undefined) {
      filters['isActive'] = filter.isActive;
    }
    if (filter.departmentId) {
      filters['departmentId'] = filter.departmentId;
    }
    if (filter.roleId) {
      filters['roleId'] = filter.roleId;
    }
    if (Object.keys(filters).length > 0) {
      payload['filters'] = filters;
    }

    return this.apiClient
      .post<any>(EMPLOYEE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        catchError((err) => {
          console.warn('[EmployeeService] Search with default payload failed, retrying minimal payload:', err);
          return this.apiClient.post<any>(EMPLOYEE_ENDPOINTS.GET_ALL, {
            page: payload['page'],
            limit: payload['limit'],
          });
        }),
        map((res) => {
          const body = res?.data ?? res;
          const items: EmployeeItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.items)
            ? body.items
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
   * Fetches employee details by ID.
   */
  getEmployeeById(id: string): Observable<EmployeeItem> {
    return this.apiClient
      .post<any>(`${EMPLOYEE_ENDPOINTS.GET_DETAIL}/${id}`, {})
      .pipe(map((res) => res?.data?.data ?? res?.data ?? res));
  }

  /**
   * Creates a new employee record.
   */
  createEmployee(data: Partial<EmployeeItem>): Observable<any> {
    return this.apiClient.post(EMPLOYEE_ENDPOINTS.ADD, data);
  }

  /**
   * Updates an existing employee record.
   */
  updateEmployee(id: string, data: Partial<EmployeeItem>): Observable<any> {
    return this.apiClient.put(`${EMPLOYEE_ENDPOINTS.UPDATE}/${id}`, data);
  }

  /**
   * Deletes an employee by ID.
   */
  deleteEmployee(id: string): Observable<any> {
    return this.apiClient.delete(EMPLOYEE_ENDPOINTS.DELETE, 'api', {
      body: { ids: [id] },
    });
  }
}
