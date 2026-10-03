import { inject, Injectable } from '@angular/core';
import { map, Observable, of, tap } from 'rxjs';
import {
  BRANCH_ENDPOINTS,
  CITY_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  STATE_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  BranchItem,
  BranchListResponse,
  BranchQueryFilter,
  CreateBranchPayload,
  UpdateBranchPayload,
} from './branches.models';

export interface StateLookupItem {
  id: string;
  name: string;
  nameCode?: string;
}

export interface CityLookupItem {
  id: string;
  name: string;
  stateId?: string;
}

export interface PostalCodeLookupItem {
  id: string;
  code: string;
  cityId?: string;
}

/**
 * Feature Domain Service for Branch Master.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component → Feature Service → ApiClientService).
 * Uses exact TMS BRANCH_ENDPOINTS with client-side lookup caching.
 */
@Injectable({
  providedIn: 'root',
})
export class BranchService {
  private readonly apiClient = inject(ApiClientService);

  private cachedStates: StateLookupItem[] | null = null;
  private readonly cachedCities = new Map<string, CityLookupItem[]>();
  private readonly cachedPostalCodes = new Map<string, PostalCodeLookupItem[]>();

  /**
   * Fetches paginated, filtered branches from backend API.
   */
  getBranches(filter?: BranchQueryFilter): Observable<BranchListResponse> {
    const payload = {
      page: filter?.page ?? 1,
      limit: filter?.pageSize ?? 25,
      sortBy: filter?.sortBy || 'createdAt',
      sortOrder: filter?.sortOrder || 'desc',
      ...(filter?.search ? { search: { branchName: filter.search } } : {}),
      filters: filter?.branchType ? { branchType: filter.branchType } : {},
      include: {
        state: { select: { name: true } },
        city: { select: { name: true } },
      },
    };

    return this.apiClient
      .post<any>(BRANCH_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items: BranchItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body)
            ? body
            : [];
          const totalRecords = body?.total ?? body?.totalRecords ?? items.length;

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
  getBranchById(id: string): Observable<{ status: string; data: BranchItem }> {
    return this.apiClient.post<{ status: string; data: BranchItem }>(
      `${BRANCH_ENDPOINTS.GET_DETAIL}/${id}`,
      {
        include: {
          state: { select: { id: true, name: true } },
          city: { select: { id: true, name: true } },
          postalCode: { select: { id: true, code: true } },
          gstDetail: {
            include: { state: { select: { id: true, nameCode: true } } },
          },
        },
      },
    );
  }

  /**
   * Creates a new branch.
   */
  createBranch(data: CreateBranchPayload): Observable<{ status: string; message: string; data: BranchItem }> {
    return this.apiClient.post<{ status: string; message: string; data: BranchItem }>(
      BRANCH_ENDPOINTS.ADD,
      data,
    );
  }

  /**
   * Updates an existing branch.
   */
  updateBranch(
    id: string,
    data: UpdateBranchPayload,
  ): Observable<{ status: string; message: string; data: BranchItem }> {
    return this.apiClient.put<{ status: string; message: string; data: BranchItem }>(
      `${BRANCH_ENDPOINTS.UPDATE}/${id}`,
      data,
    );
  }

  /**
   * Soft-deletes branches by ID list.
   */
  deleteBranches(ids: string[]): Observable<{ status: string; message: string }> {
    return this.apiClient.delete<{ status: string; message: string }>(
      BRANCH_ENDPOINTS.DELETE,
      'api',
      { body: { ids } },
    );
  }

  // ── Lookup Services with Client-Side Caching (AGENTS.md Rule 4) ────────────

  getStates(): Observable<StateLookupItem[]> {
    if (this.cachedStates) {
      return of(this.cachedStates);
    }
    return this.apiClient
      .post<{ status: string; data: { data: StateLookupItem[] } }>(STATE_ENDPOINTS.GET_ALL, {
        page: 1,
        limit: 100,
        sortBy: 'nameCode',
        sortOrder: 'asc',
      })
      .pipe(
        tap((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? (res.data as any) : []);
          this.cachedStates = (list as any[]).map((s: any) => ({
            id: s.id,
            name: s.name,
            nameCode: s.nameCode || s.name,
          }));
        }),
      ) as unknown as Observable<StateLookupItem[]>;
  }

  getCities(stateId?: string): Observable<CityLookupItem[]> {
    const key = stateId || '__all__';
    if (this.cachedCities.has(key)) {
      return of(this.cachedCities.get(key)!);
    }
    const payload = {
      page: 1,
      limit: 150,
      sortBy: 'name',
      sortOrder: 'asc',
      ...(stateId ? { filters: { stateId } } : {}),
    };
    return this.apiClient
      .post<{ status: string; data: { data: CityLookupItem[] } }>(CITY_ENDPOINTS.GET_ALL, payload)
      .pipe(
        tap((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? (res.data as any) : []);
          const mapped = (list as any[]).map((c: any) => ({
            id: c.id,
            name: c.name,
            stateId: c.stateId,
          }));
          this.cachedCities.set(key, mapped);
        }),
      ) as unknown as Observable<CityLookupItem[]>;
  }

  getPostalCodes(cityId?: string): Observable<PostalCodeLookupItem[]> {
    const key = cityId || '__all__';
    if (this.cachedPostalCodes.has(key)) {
      return of(this.cachedPostalCodes.get(key)!);
    }
    const payload = {
      page: 1,
      limit: 150,
      sortBy: 'code',
      sortOrder: 'asc',
      ...(cityId ? { filters: { cityId } } : {}),
    };
    return this.apiClient
      .post<{ status: string; data: { data: PostalCodeLookupItem[] } }>(
        POSTALCODE_ENDPOINTS.GET_ALL,
        payload,
      )
      .pipe(
        tap((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? (res.data as any) : []);
          const mapped: PostalCodeLookupItem[] = [];
          (list as any[]).forEach((p: any) => {
            if (Array.isArray(p.area) && p.area.length > 0) {
              p.area.forEach((a: any) => {
                mapped.push({
                  id: a.id,
                  code: a.code ? `${a.code}${a.name ? ' - ' + String(a.name).trim() : ''}` : String(a.id),
                  cityId: p.cityId,
                });
              });
            } else {
              mapped.push({
                id: p.id,
                code: p.code || String(p.id),
                cityId: p.cityId,
              });
            }
          });
          this.cachedPostalCodes.set(key, mapped);
        }),
      ) as unknown as Observable<PostalCodeLookupItem[]>;
  }
}
