import { inject, Injectable } from '@angular/core';
import { map, Observable, of, tap } from 'rxjs';
import {
  CITY_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  ITEM_ENDPOINTS,
  LOCATION_ENDPOINTS,
  LONGITUDE_LATITUDE_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  STATE_ENDPOINTS,
  USER_ENDPOINTS,
  ZONE_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  BranchItem,
  BranchListResponse,
  BranchQueryFilter,
  BranchStatusLookupItem,
  BranchTypeLookupItem,
  CountryLookupItem,
  CreateBranchPayload,
  OfferedServiceLookupItem,
  UpdateBranchPayload,
  UserManagerLookupItem,
  ZoneLookupItem,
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
  areaId?: string;
  name?: string;
}

/**
 * Feature Domain Service for Branch Master (Location API).
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component → Feature Service → ApiClientService).
 * Uses backend LOCATION_ENDPOINTS mirroring TMS frontend with client-side caching.
 */
@Injectable({
  providedIn: 'root',
})
export class BranchService {
  private readonly apiClient = inject(ApiClientService);

  private cachedStates: StateLookupItem[] | null = null;
  private readonly cachedCities = new Map<string, CityLookupItem[]>();
  private readonly cachedPostalCodes = new Map<string, PostalCodeLookupItem[]>();
  private cachedBranchStatuses: BranchStatusLookupItem[] | null = null;
  private cachedBranchTypes: BranchTypeLookupItem[] | null = null;
  private cachedManagers: UserManagerLookupItem[] | null = null;
  private cachedServices: OfferedServiceLookupItem[] | null = null;
  private cachedZones: ZoneLookupItem[] | null = null;
  private cachedCountries: CountryLookupItem[] | null = null;

  /**
   * Fetches paginated, filtered branches from backend API.
   * Matches TMS AdminService.getLocation payload.
   */
  getBranches(filter?: BranchQueryFilter): Observable<BranchListResponse> {
    const payload: Record<string, any> = {
      page: filter?.page ?? 1,
      limit: filter?.pageSize ?? 25,
      sortBy: filter?.sortBy || 'createdAt',
      sortOrder: filter?.sortOrder || 'desc',
      ...(filter?.search && typeof filter.search === 'string' && filter.search.trim()
        ? { search: { name: filter.search.trim() } }
        : typeof filter?.search === 'object' && filter.search
          ? { search: filter.search }
          : {}),
      filters: {
        ...(filter?.branchType ? { branchType: filter.branchType } : {}),
        ...((filter as any)?.filters || {}),
      },
      include: {
        branchStatus: { select: { codeValue: true } },
        branchTypes: { include: { type: { select: { codeValue: true } } } },
        postalCode: { select: { code: true } },
        state: { select: { nameCode: true } },
        city: { select: { name: true } },
        branchManager: { select: { nameCode: true } },
        zone: { select: { nameCode: true } },
      },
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
   * Fetches full branch details by ID matching TMS LOCATION_ENDPOINTS.GET_DETAIL.
   */
  getBranchById(id: string): Observable<{ status: string; data: BranchItem }> {
    const payload = {
      include: {
        branchStatus: { select: { id: true, codeValue: true } },
        branchTypes: { include: { type: { select: { id: true, codeValue: true } } } },
        offeredService: { include: { service: { select: { id: true, nameCode: true } } } },
        postalCode: { select: { id: true, code: true } },
        state: { select: { id: true, nameCode: true } },
        city: { select: { id: true, name: true } },
        branchManager: { select: { id: true, nameCode: true } },
        zone: { select: { id: true, nameCode: true } },
        country: { select: { id: true, nameCode: true } },
      },
    };

    return this.apiClient
      .post<any>(`${LOCATION_ENDPOINTS.GET_DETAIL}/${id}`, payload)
      .pipe(
        map((res: any) => ({
          status: res?.status || 'success',
          data: res?.data?.data || res?.data || res,
        })),
      );
  }

  /**
   * Creates a new branch record.
   */
  createBranch(data: CreateBranchPayload): Observable<{ status: string; message: string; data: BranchItem }> {
    return this.apiClient.post<{ status: string; message: string; data: BranchItem }>(
      LOCATION_ENDPOINTS.ADD,
      data,
    );
  }

  /**
   * Updates an existing branch record.
   */
  updateBranch(
    id: string,
    data: UpdateBranchPayload,
  ): Observable<{ status: string; message: string; data: BranchItem }> {
    return this.apiClient.put<{ status: string; message: string; data: BranchItem }>(
      `${LOCATION_ENDPOINTS.UPDATE}/${id}`,
      data,
    );
  }

  /**
   * Deletes branch records by ID array.
   */
  deleteBranches(ids: string[]): Observable<{ status: string; message: string }> {
    return this.apiClient.delete<{ status: string; message: string }>(
      LOCATION_ENDPOINTS.DELETE,
      'api',
      { body: { ids } },
    );
  }

  /**
   * Geolocation coordinate lookup from address string matching TMS DynamicOptionsService.getGeoFromLocationName.
   * Calls LONGITUDE_LATITUDE_ENDPOINTS.LOCATION (public/getLocation) with { address }.
   */
  getLocationCoordinates(address: string): Observable<{ latitude: number; longitude: number } | null> {
    const trimmed = (address || '').trim();
    if (!trimmed) {
      return of(null);
    }
    return this.apiClient
      .post<any>(LONGITUDE_LATITUDE_ENDPOINTS.LOCATION, { address: trimmed })
      .pipe(
        map((res) => {
          const data = res?.data ?? res;
          const lat = data?.latitude ?? data?.lat;
          const lng = data?.longitude ?? data?.lng ?? data?.long;
          if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
            const numLat = Number(lat);
            const numLng = Number(lng);
            if (!isNaN(numLat) && !isNaN(numLng)) {
              return { latitude: numLat, longitude: numLng };
            }
          }
          return null;
        }),
      );
  }

  // ── Lookups ────────────────────────────────────────────────────────────────

  getBranchStatuses(): Observable<BranchStatusLookupItem[]> {
    if (this.cachedBranchStatuses) {
      return of(this.cachedBranchStatuses);
    }
    const payload = {
      filters: { codeType: 'BranchStatus', codeValue: { not: 'Close' } },
      sortBy: 'codeValue',
      sortOrder: 'asc',
      page: 1,
      limit: 100,
    };
    return this.apiClient
      .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            codeValue: item.codeValue,
          }));
        }),
        tap((items) => (this.cachedBranchStatuses = items)),
      );
  }

  getBranchTypes(): Observable<BranchTypeLookupItem[]> {
    if (this.cachedBranchTypes) {
      return of(this.cachedBranchTypes);
    }
    const payload = {
      filters: { codeType: 'BranchType' },
      sortBy: 'codeValue',
      sortOrder: 'asc',
      page: 1,
      limit: 100,
    };
    return this.apiClient
      .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            codeValue: item.codeValue,
          }));
        }),
        tap((items) => (this.cachedBranchTypes = items)),
      );
  }

  getBranchManagers(): Observable<UserManagerLookupItem[]> {
    if (this.cachedManagers) {
      return of(this.cachedManagers);
    }
    const payload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      page: 1,
      limit: 200,
    };
    return this.apiClient
      .post<any>(USER_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            nameCode: item.nameCode || item.name || item.username,
            name: item.name || item.username,
          }));
        }),
        tap((items) => (this.cachedManagers = items)),
      );
  }

  getOfferedServices(): Observable<OfferedServiceLookupItem[]> {
    if (this.cachedServices) {
      return of(this.cachedServices);
    }
    const payload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: { goodsService: { codeValue: 'Services' } },
      include: { goodsService: { select: { codeValue: true } } },
      page: 1,
      limit: 200,
    };
    return this.apiClient
      .post<any>(ITEM_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            nameCode: item.nameCode || item.name,
            name: item.name || item.nameCode,
          }));
        }),
        tap((items) => (this.cachedServices = items)),
      );
  }

  getStates(): Observable<StateLookupItem[]> {
    if (this.cachedStates) {
      return of(this.cachedStates);
    }
    const payload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      page: 1,
      limit: 200,
    };
    return this.apiClient
      .post<any>(STATE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            name: item.name || item.nameCode,
            nameCode: item.nameCode || item.name,
          }));
        }),
        tap((items) => (this.cachedStates = items)),
      );
  }

  getCities(stateId: string): Observable<CityLookupItem[]> {
    if (this.cachedCities.has(stateId)) {
      return of(this.cachedCities.get(stateId)!);
    }
    const payload = {
      filters: stateId ? { stateId } : {},
      sortBy: 'name',
      sortOrder: 'asc',
      page: 1,
      limit: 300,
    };
    return this.apiClient
      .post<any>(CITY_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            name: item.name,
            stateId: item.stateId,
          }));
        }),
        tap((items) => this.cachedCities.set(stateId, items)),
      );
  }

  getPostalCodes(cityId: string): Observable<PostalCodeLookupItem[]> {
    if (this.cachedPostalCodes.has(cityId)) {
      return of(this.cachedPostalCodes.get(cityId)!);
    }
    const payload = {
      filters: cityId ? { cityId } : {},
      include: { area: true },
      page: 1,
      limit: 300,
    };
    return this.apiClient
      .post<any>(POSTALCODE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const postalCodes = res?.data?.data || res?.data || [];
          if (!Array.isArray(postalCodes)) return [];

          const flattenedAreas: PostalCodeLookupItem[] = [];
          postalCodes.forEach((pc: any) => {
            if (Array.isArray(pc?.area) && pc.area.length > 0) {
              pc.area.forEach((a: any) => {
                flattenedAreas.push({
                  id: a.id || pc.id,
                  areaId: a.id,
                  code: a.code || pc.code,
                  name: a.name,
                  cityId: pc.cityId,
                });
              });
            } else {
              flattenedAreas.push({
                id: pc.id,
                code: pc.code,
                name: pc.name || pc.code,
                cityId: pc.cityId,
              });
            }
          });

          return flattenedAreas.sort((a, b) =>
            String(a.code || '').localeCompare(String(b.code || ''), undefined, { numeric: true }),
          );
        }),
        tap((items) => this.cachedPostalCodes.set(cityId, items)),
      );
  }

  getZones(): Observable<ZoneLookupItem[]> {
    if (this.cachedZones) {
      return of(this.cachedZones);
    }
    const payload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      page: 1,
      limit: 100,
    };
    return this.apiClient
      .post<any>(ZONE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            nameCode: item.nameCode || item.name,
            name: item.name || item.nameCode,
          }));
        }),
        tap((items) => (this.cachedZones = items)),
      );
  }

  getCountries(): Observable<CountryLookupItem[]> {
    if (this.cachedCountries) {
      return of(this.cachedCountries);
    }
    const payload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      page: 1,
      limit: 100,
    };
    return this.apiClient
      .post<any>(COUNTRY_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || res?.data || [];
          return list.map((item: any) => ({
            id: item.id,
            nameCode: item.nameCode || item.name,
            name: item.name || item.nameCode,
          }));
        }),
        tap((items) => (this.cachedCountries = items)),
      );
  }
}
