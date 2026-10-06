import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DEPARTMENT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  DepartmentItem,
  DepartmentListResponse,
  DepartmentQueryPayload,
} from './departments.models';

/**
 * Enterprise Feature Service for Department Master.
 * Adheres strictly to AGENTS.md Rules 1 & 4:
 * - Direct ApiClientService usage with strongly-typed payloads.
 * - Endpoint routing via DEPARTMENT_ENDPOINTS.
 */
@Injectable({
  providedIn: 'root',
})
export class DepartmentsService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Retrieves paginated department records with search and relational inclusions.
   */
  getDepartments(payload: DepartmentQueryPayload): Observable<DepartmentListResponse> {
    return this.apiClient
      .post<any>(DEPARTMENT_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((response: any) => {
          const body = response?.data ?? response;
          const items: DepartmentItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.items)
              ? body.items
              : Array.isArray(body)
                ? body
                : [];
          const totalRecords =
            body?.totalRecords ?? body?.total ?? body?.count ?? items.length;

          return {
            data: items,
            totalRecords: Number(totalRecords) || 0,
          };
        }),
      );
  }

  /**
   * Retrieves department details by ID.
   */
  getDepartmentById(id: string): Observable<DepartmentItem> {
    const payload = {
      include: {
        hod: {
          select: {
            nameCode: true,
          },
        },
      },
    };
    return this.apiClient
      .post<any>(`${DEPARTMENT_ENDPOINTS.GET_DETAIL}/${id}`, payload)
      .pipe(
        map((response: any) => {
          const body = response?.data?.data ?? response?.data ?? response;
          return body as DepartmentItem;
        }),
      );
  }

  /**
   * Creates a new department record.
   */
  createDepartment(data: Partial<DepartmentItem> & Record<string, any>): Observable<any> {
    return this.apiClient.post<any>(DEPARTMENT_ENDPOINTS.ADD, data);
  }

  /**
   * Updates an existing department record.
   */
  updateDepartment(id: string, data: Partial<DepartmentItem> & Record<string, any>): Observable<any> {
    return this.apiClient.put<any>(`${DEPARTMENT_ENDPOINTS.UPDATE}/${id}`, data);
  }

  /**
   * Deletes one or multiple departments by IDs.
   */
  deleteDepartments(ids: string[]): Observable<any> {
    return this.apiClient.delete<any>(DEPARTMENT_ENDPOINTS.DELETE, 'api', {
      body: { ids },
    });
  }
}
