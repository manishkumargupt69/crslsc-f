import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import {
  DEPARTMENT_ENDPOINTS,
  EMPLOYEE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ROLE_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  DepartmentOption,
  DesignationOption,
  EmployeeItem,
  EmployeeListResponse,
  EmployeeQueryFilter,
  RoleOption,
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

  private cachedDepartments$?: Observable<DepartmentOption[]>;
  private cachedRoles$?: Observable<RoleOption[]>;
  private cachedDesignations$?: Observable<DesignationOption[]>;

  /**
   * Fetches paginated, filtered employees from backend API.
   * Follows TMS EmployeeComponent.buildPayload() with relation inclusions (department, role, designation).
   */
  getEmployees(filter: EmployeeQueryFilter = {}): Observable<EmployeeListResponse> {
    const payload: Record<string, any> = {
      page: filter.page ?? 1,
      limit: filter.pageSize ?? 25,
      ...(filter.search?.trim() ? { search: { name: filter.search.trim() } } : {}),
      sortBy: filter.sortBy || 'createdAt',
      sortOrder: filter.sortOrder || 'desc',
      include: {
        designation: { select: { codeValue: true } },
        department: { select: { nameCode: true } },
        role: { select: { nameCode: true } },
      },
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
            include: payload['include'],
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
   * Fetches employee details by ID with department, role, and designation relations.
   */
  getEmployeeById(id: string): Observable<EmployeeItem> {
    const payload = {
      include: {
        department: { select: { id: true, nameCode: true } },
        role: { select: { id: true, nameCode: true } },
        designation: { select: { id: true, codeValue: true } },
      },
    };
    return this.apiClient
      .post<any>(`${EMPLOYEE_ENDPOINTS.GET_DETAIL}/${id}`, payload)
      .pipe(
        catchError(() => this.apiClient.post<any>(`${EMPLOYEE_ENDPOINTS.GET_DETAIL}/${id}`, {})),
        map((res) => res?.data?.data ?? res?.data ?? res),
      );
  }

  /**
   * Retrieves department options with client-side caching (AGENTS.md Rule 4).
   */
  getDepartments(forceRefresh = false): Observable<DepartmentOption[]> {
    if (!this.cachedDepartments$ || forceRefresh) {
      this.cachedDepartments$ = this.apiClient
        .post<any>(DEPARTMENT_ENDPOINTS.GET_ALL, {
          page: 1,
          limit: 150,
          sortBy: 'nameCode',
          sortOrder: 'asc',
          filters: { isActive: true },
        })
        .pipe(
          map((res) => {
            const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
            return (list as any[]).map((d) => ({
              id: d.id,
              name: d.nameCode || d.name || '',
            }));
          }),
          catchError(() => of([])),
          shareReplay(1),
        );
    }
    return this.cachedDepartments$;
  }

  /**
   * Retrieves role options with client-side caching (AGENTS.md Rule 4).
   */
  getRoles(forceRefresh = false): Observable<RoleOption[]> {
    if (!this.cachedRoles$ || forceRefresh) {
      this.cachedRoles$ = this.apiClient
        .post<any>(ROLE_ENDPOINTS.GET_ALL, {
          page: 1,
          limit: 150,
          sortBy: 'nameCode',
          sortOrder: 'asc',
          filters: { isActive: true },
        })
        .pipe(
          map((res) => {
            const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
            return (list as any[]).map((r) => ({
              id: r.id,
              name: r.nameCode || r.roleName || r.name || '',
            }));
          }),
          catchError(() => of([])),
          shareReplay(1),
        );
    }
    return this.cachedRoles$;
  }

  /**
   * Retrieves designation options with client-side caching (AGENTS.md Rule 4).
   */
  getDesignations(forceRefresh = false): Observable<DesignationOption[]> {
    if (!this.cachedDesignations$ || forceRefresh) {
      this.cachedDesignations$ = this.apiClient
        .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
          page: 1,
          limit: 150,
          filters: { codeType: 'EMPDesignation' },
          sortBy: 'codeValue',
          sortOrder: 'asc',
        })
        .pipe(
          map((res) => {
            const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
            return (list as any[]).map((q) => ({
              id: q.id,
              name: q.codeValue || q.name || '',
            }));
          }),
          catchError(() => of([])),
          shareReplay(1),
        );
    }
    return this.cachedDesignations$;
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
   * Activates or deactivates an employee with required reason and optional remark.
   * Follows TMS backend contract: PUT employee/active-inactive-employee/:id
   */
  activeInactiveEmployee(
    id: string,
    payload: { isActive: boolean; reason: string; remark?: string },
  ): Observable<any> {
    return this.apiClient.put(
      `${EMPLOYEE_ENDPOINTS.ACTIVE_INACTIVE_EMPLOYEE}/${id}`,
      payload,
    );
  }
}
