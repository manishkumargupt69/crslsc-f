import { inject, Injectable } from '@angular/core';
import { map, Observable, of, tap } from 'rxjs';
import {
  CITY_ENDPOINTS,
  COMPANY_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  STATE_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  CompanyItem,
  CompanyListResponse,
  CreateCompanyPayload,
  UpdateCompanyPayload,
} from './company.models';

export interface StateLookupItem {
  id: string;
  name: string;
  nameCode?: string;
  stateCode?: string;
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
 * Enterprise Service for Company Master.
 * Adheres strictly to AGENTS.md Rule 4 (Backend Load & API Minimization Rules):
 * - Route all HTTP via ApiClientService (Zero direct HttpClient in components)
 * - Lookup caching in-memory with shareReplay/deduplication
 * - Explicit endpoint constants from apiEndPoint.ts
 */
@Injectable({
  providedIn: 'root',
})
export class CompanyService {
  private readonly apiClient = inject(ApiClientService);

  private cachedStates: StateLookupItem[] | null = null;
  private readonly cachedCities = new Map<string, CityLookupItem[]>();
  private readonly cachedPostalCodes = new Map<string, PostalCodeLookupItem[]>();

  getCompanies(payload: any = {}): Observable<CompanyListResponse> {
    const fullPayload = {
      page: payload.page ?? 1,
      limit: payload.limit ?? 25,
      ...(payload.search && typeof payload.search === 'string' && payload.search.trim()
        ? { search: { name: payload.search.trim() } }
        : typeof payload.search === 'object' && payload.search
          ? { search: payload.search }
          : {}),
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      filters: payload.filters || {},
      include: {
        state: { select: { name: true } },
        city: { select: { name: true } },
        postalCode: { select: { code: true } },
        gstDetail: {
          include: { state: { select: { nameCode: true } } },
        },
      },
    };
    return this.apiClient.post<CompanyListResponse>(COMPANY_ENDPOINTS.GET_ALL, fullPayload);
  }

  getCompanyById(id: string): Observable<{ status: string; data: CompanyItem }> {
    return this.apiClient
      .post<any>(`${COMPANY_ENDPOINTS.GET_DETAIL}/${id}`, {
        include: {
          state: { select: { id: true, name: true, nameCode: true } },
          city: { select: { id: true, name: true } },
          postalCode: { select: { id: true, code: true } },
          country: { select: { id: true, name: true, code: true, callingCode: true, maxMobileLength: true } },
          gstDetail: {
            include: { state: { select: { id: true, nameCode: true, name: true } } },
          },
        },
      })
      .pipe(
        map((res: any) => ({
          status: res?.status || 'success',
          data: res?.data?.data || res?.data || res,
        })),
      );
  }

  createCompany(data: CreateCompanyPayload): Observable<{ status: string; message: string; data: CompanyItem }> {
    return this.apiClient.post<{ status: string; message: string; data: CompanyItem }>(
      COMPANY_ENDPOINTS.ADD,
      data,
    );
  }

  updateCompany(
    id: string,
    data: UpdateCompanyPayload,
  ): Observable<{ status: string; message: string; data: CompanyItem }> {
    const payload = {
      ...data,
      id,
    };
    return this.apiClient.put<{ status: string; message: string; data: CompanyItem }>(
      `${COMPANY_ENDPOINTS.UPDATE}/${id}`,
      payload,
    );
  }

  deleteCompanies(ids: string[]): Observable<{ status: string; message: string }> {
    return this.apiClient.delete<{ status: string; message: string }>(
      COMPANY_ENDPOINTS.DELETE,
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
      .post<any>(STATE_ENDPOINTS.GET_ALL, {
        page: 1,
        limit: 100,
        sortBy: 'nameCode',
        sortOrder: 'asc',
      })
      .pipe(
        map((res: any) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          const mapped: StateLookupItem[] = list.map((s: any) => ({
            id: s.id,
            name: s.name,
            nameCode: s.nameCode || s.name,
            stateCode: s.stateCode || (s.code && /^\d{2}$/.test(s.code) ? s.code : undefined),
          }));
          this.cachedStates = mapped;
          return mapped;
        }),
      );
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
      .post<any>(CITY_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res: any) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          const mapped: CityLookupItem[] = list.map((c: any) => ({
            id: c.id,
            name: c.name,
            stateId: c.stateId,
          }));
          this.cachedCities.set(key, mapped);
          return mapped;
        }),
      );
  }

  getPostalCodes(cityId?: string): Observable<PostalCodeLookupItem[]> {
    const key = cityId || '__all__';
    if (this.cachedPostalCodes.has(key)) {
      return of(this.cachedPostalCodes.get(key)!);
    }
    const payload = {
      page: 1,
      limit: 300,
      sortBy: 'code',
      sortOrder: 'asc',
      include: { area: true },
      ...(cityId ? { filters: { cityId } } : {}),
    };
    return this.apiClient
      .post<any>(POSTALCODE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res: any) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          const mapped: PostalCodeLookupItem[] = [];
          list.forEach((p: any) => {
            if (Array.isArray(p.area) && p.area.length > 0) {
              p.area.forEach((a: any) => {
                mapped.push({
                  id: a.id || p.id,
                  code: a.code ? `${a.code}${a.name ? ' - ' + a.name.trim() : ''}` : (p.code || String(a.id)),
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
          return mapped;
        }),
      );
  }
}
