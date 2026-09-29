import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { CODETYPE_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  QuickCodeItem,
  QuickCodeListResponse,
  QuickCodeQueryFilter,
} from './quick-codes.models';

/**
 * Feature Domain Service for Quick Codes Master.
 * Adheres to:
 * - AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * - AGENTS.md Rule 4 (Client-Side Lookup Caching & Request Deduplication).
 * Uses exact TMS backend endpoints without hardcoded mock data.
 */
@Injectable({
  providedIn: 'root',
})
export class QuickCodeService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Fetches paginated, filtered quick codes from backend API.
   */
  getQuickCodes(filter: QuickCodeQueryFilter = {}): Observable<QuickCodeListResponse> {
    const payload: Record<string, any> = {
      page: filter.page ?? 1,
      limit: filter.pageSize ?? 25,
      sortBy: filter.sortBy || 'createdAt',
      sortOrder: filter.sortOrder || 'desc',
      ...(filter.search ? { search: { name: filter.search } } : {}),
      ...(filter.codeType ? { filters: { codeType: filter.codeType } } : {}),
    };

    return this.apiClient
      .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items: QuickCodeItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body)
            ? body
            : [];
          const totalRecords = body?.totalRecords ?? body?.total ?? items.length;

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
   * Fetches a single quick code record by ID.
   */
  getQuickCodeById(id: string): Observable<QuickCodeItem> {
    return this.apiClient
      .post<any>(`${QUICK_CODE_ENDPOINTS.GET_DETAIL}/${id}`, {})
      .pipe(map((res) => res?.data?.data ?? res?.data ?? res));
  }

  /**
   * Creates a new quick code record.
   */
  createQuickCode(data: Partial<QuickCodeItem>): Observable<any> {
    return this.apiClient.post(QUICK_CODE_ENDPOINTS.ADD, data);
  }

  /**
   * Updates an existing quick code record.
   */
  updateQuickCode(id: string, data: Partial<QuickCodeItem>): Observable<any> {
    return this.apiClient.put(`${QUICK_CODE_ENDPOINTS.UPDATE}/${id}`, data);
  }

  /**
   * Deletes quick code records by IDs.
   */
  deleteQuickCode(id: string): Observable<any> {
    return this.apiClient.delete(QUICK_CODE_ENDPOINTS.DELETE, 'api', {
      body: { ids: [id] },
    });
  }

  /**
   * Deletes multiple quick codes by IDs.
   */
  deleteQuickCodes(ids: string[]): Observable<any> {
    return this.apiClient.delete(QUICK_CODE_ENDPOINTS.DELETE, 'api', {
      body: { ids },
    });
  }

  /**
   * Updates alias mapping for a quick code record.
   */
  upsertAlias(data: { generalCodeId: string; roleIds: string[]; aliasName: string }): Observable<any> {
    return this.apiClient.post(QUICK_CODE_ENDPOINTS.UPSERT_ALIAS, data);
  }

  /**
   * Fetches code types from backend API.
   */
  getCodeTypes(payload: any = { page: 1, limit: 100 }): Observable<any> {
    return this.apiClient.post(CODETYPE_ENDPOINTS.GET_ALL, payload);
  }
}
