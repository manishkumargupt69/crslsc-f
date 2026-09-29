import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { LOCATION_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  BranchItem,
  BranchListResponse,
  BranchQueryFilter,
} from './branches.models';

/**
 * Feature Domain Service for Branch Master.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Uses exact TMS LOCATION_ENDPOINTS for branches without hardcoded mock data.
 */
@Injectable({
  providedIn: 'root',
})
export class BranchService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Fetches paginated, filtered branches from backend API.
   */
  getBranches(filter?: BranchQueryFilter): Observable<BranchListResponse> {
    const payload = {
      page: filter?.page ?? 1,
      limit: filter?.pageSize ?? 25,
      search: filter?.search || '',
      sortBy: '',
      sortOrder: '',
      filters: filter?.branchType ? { branchType: filter.branchType } : {},
    };

    return this.apiClient
      .post<any>(LOCATION_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items: BranchItem[] = Array.isArray(body?.data)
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
   * Fetches branch details by ID.
   */
  getBranchById(id: string): Observable<BranchItem> {
    return this.apiClient
      .post<any>(`${LOCATION_ENDPOINTS.GET_DETAIL}/${id}`, {})
      .pipe(map((res) => res?.data?.data ?? res?.data ?? res));
  }

  /**
   * Creates a new branch.
   */
  createBranch(data: Partial<BranchItem>): Observable<any> {
    return this.apiClient.post(LOCATION_ENDPOINTS.ADD, data);
  }

  /**
   * Updates an existing branch.
   */
  updateBranch(id: string, data: Partial<BranchItem>): Observable<any> {
    return this.apiClient.put(`${LOCATION_ENDPOINTS.UPDATE}/${id}`, data);
  }

  /**
   * Deletes a branch by ID.
   */
  deleteBranch(id: string): Observable<any> {
    return this.apiClient.delete(LOCATION_ENDPOINTS.DELETE, 'api', {
      body: { ids: [id] },
    });
  }

  /**
   * Deletes multiple branches by IDs.
   */
  deleteBranches(ids: string[]): Observable<any> {
    return this.apiClient.delete(LOCATION_ENDPOINTS.DELETE, 'api', {
      body: { ids },
    });
  }
}
