import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, tap } from 'rxjs';
import {
  CITY_ENDPOINTS,
  COMPANY_ENDPOINTS,
  CUSTOMER_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  DRIVER_ENDPOINTS,
  EMPLOYEE_ENDPOINTS,
  LOCATION_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  ROLE_ENDPOINTS,
  STATE_ENDPOINTS,
  USER_ENDPOINTS,
  VENDOR_ENDPOINTS,
  VENDOR_TEAM_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  BranchLookupItem,
  CityLookupItem,
  CompanyLookupItem,
  CreateUserPayload,
  DepartmentLookupItem,
  PartyLookupItem,
  PostalCodeLookupItem,
  RoleLookupItem,
  SelectOption,
  StateLookupItem,
  UpdateUserPayload,
  UserItem,
  UserListResponse,
  UserQueryFilter,
  UserType,
} from './users.models';

/**
 * Feature Domain Service for User Management.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component → Feature Service → ApiClientService).
 * Implements:
 * - Full CRUD & status change
 * - Admin password reset
 * - Debounced/focused userId availability search
 * - Relational lookups (companies, branches, roles, departments, locations, parties)
 */
@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly apiClient = inject(ApiClientService);

  private cachedRoles: RoleLookupItem[] | null = null;
  private cachedBranches: BranchLookupItem[] | null = null;
  private cachedCompanies: CompanyLookupItem[] | null = null;
  private cachedDepartments: DepartmentLookupItem[] | null = null;

  getUsers(filter?: UserQueryFilter): Observable<UserListResponse> {
    const payload: Record<string, any> = {
      page: filter?.page ?? 1,
      limit: filter?.pageSize ?? 25,
      ...(filter?.search && typeof filter.search === 'string' && filter.search.trim()
        ? { search: { name: filter.search.trim() } }
        : typeof filter?.search === 'object' && filter.search
          ? { search: filter.search }
          : {}),
      sortBy: filter?.sortBy || 'createdAt',
      sortOrder: filter?.sortOrder || 'desc',
      filters: {
        ...(filter?.isActive !== undefined ? { isActive: filter.isActive } : {}),
        ...(typeof filter?.filters === 'object' && filter?.filters ? filter.filters : {}),
        ...(filter?.roleId ? { roleId: filter.roleId } : {}),
        ...(filter?.branchId ? { branchId: filter.branchId } : {}),
      },
      include: {
        vendorTeam: { select: { id: true, nameCode: true } },
        company: { select: { nameCode: true } },
        postalCode: { select: { code: true } },
        state: { select: { nameCode: true } },
        city: { select: { name: true } },
        department: { select: { nameCode: true } },
        country: true,
        employee: { select: { id: true, employeeCode: true, nameCode: true, fullName: true } },
        vendor: { select: { id: true, nameCode: true } },
        driver: { select: { id: true, nameCode: true, name: true } },
        customer: { select: { id: true, nameCode: true } },
      },
    };

    return this.apiClient
      .post<any>(USER_ENDPOINTS.GET_ALL, payload)
      .pipe(
        catchError((err) => {
          console.warn('[UsersService] Search with default payload failed, retrying minimal payload:', err);
          return this.apiClient.post<any>(USER_ENDPOINTS.GET_ALL, {
            page: payload['page'],
            limit: payload['limit'],
          });
        }),
        map((res) => {
          const body = res?.data ?? res;
          const items: UserItem[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body)
            ? body
            : [];
          items.forEach((item: any) => {
            const empCode =
              item.employee?.employeeCode ||
              item.employeeCode ||
              item.employee?.code ||
              '';
            if (empCode) {
              item.employeeCode = empCode;
              if (item.employee && typeof item.employee === 'object') {
                item.employee.employeeCode = empCode;
              }
            }
          });
          const totalRecords = body?.total ?? body?.totalRecords ?? items.length;
          return { items, totalRecords, page: payload['page'], pageSize: payload['limit'] };
        }),
      );
  }

  getUserById(id: string): Observable<{ status: string; data: UserItem }> {
    const payload = {
      include: {
        vendorTeam: { select: { id: true, nameCode: true } },
        company: { select: { id: true, nameCode: true } },
        postalCode: { select: { id: true, code: true } },
        state: { select: { id: true, nameCode: true, stateCode: true } },
        city: { select: { id: true, name: true, nameCode: true } },
        department: { select: { id: true, nameCode: true } },
        country: true,
        employee: { select: { id: true, employeeCode: true, nameCode: true, fullName: true } },
        vendor: { select: { id: true, nameCode: true } },
        driver: { select: { id: true, nameCode: true, name: true } },
        customer: { select: { id: true, nameCode: true } },
        userVendor: { select: { vendorId: true, vendor: { select: { id: true, nameCode: true } } } },
        userCustomer: { select: { customerId: true, customer: { select: { id: true, nameCode: true } } } },
        userCompany: {
          select: {
            companyId: true,
            company: { select: { id: true, nameCode: true, name: true } },
            userBranch: { select: { branchId: true, branch: { select: { id: true, nameCode: true, branchName: true } } } },
            userRole: { select: { roleId: true, role: { select: { id: true, nameCode: true, roleName: true } } } },
          },
        },
      },
    };

    return this.apiClient
      .post<{ status: string; data: UserItem }>(`${USER_ENDPOINTS.GET_DETAIL}/${id}`, payload)
      .pipe(
        map((res) => {
          const item = res?.data as any;
          if (item) {
            const empCode =
              item.employee?.employeeCode ||
              item.employeeCode ||
              item.employee?.code ||
              '';
            if (empCode) {
              item.employeeCode = empCode;
              if (item.employee && typeof item.employee === 'object') {
                item.employee.employeeCode = empCode;
              }
            }
          }
          return res;
        }),
        catchError(() => {
          return this.apiClient.post<{ status: string; data: UserItem }>(
            `${USER_ENDPOINTS.GET_DETAIL}/${id}`,
            {},
          );
        }),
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
    // Sends raw ID array per TMS AdminService contract
    return this.apiClient.delete<{ status: string; message: string }>(
      USER_ENDPOINTS.DELETE,
      'api',
      { body: ids },
    );
  }

  updateStatus(id: string, data: { isActive: boolean; reason: string; remark?: string }): Observable<any> {
    return this.apiClient.put(`${USER_ENDPOINTS.UPDATE_STATUS}/${id}`, data);
  }

  adminChangePassword(payload: { id: string; newPassword: string; iv: string }): Observable<any> {
    return this.apiClient.post(USER_ENDPOINTS.ADMIN_CHANGE_PASSWORD, payload);
  }

  /**
   * Checks userId availability against user/search-user endpoint.
   * Sends { page: 1, limit: 10, filters: { userId: { equals: candidate } } }
   * Returns true if items.length === 0 (available).
   * Propagates API errors so caller does not falsely assume an unverified ID is available.
   */
  checkUserIdAvailability(candidate: string): Observable<boolean> {
    if (!candidate || !candidate.trim()) {
      return of(false);
    }

    const payload = {
      page: 1,
      limit: 10,
      filters: { userId: { equals: candidate.trim() } },
    };

    return this.apiClient.post<any>(USER_ENDPOINTS.GET_ALL, payload).pipe(
      map((res) => {
        const body = res?.data ?? res;
        const items = Array.isArray(body?.data)
          ? body.data
          : Array.isArray(body)
          ? body
          : [];
        return items.length === 0;
      }),
    );
  }

  // ── Lookup APIs ────────────────────────────────────────────────────────────

  getCompanies(searchTerm = ''): Observable<(CompanyLookupItem & SelectOption)[]> {
    const payload: Record<string, any> = {
      page: 1,
      limit: 150,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {
        isActive: true,
        ...(searchTerm && searchTerm.length >= 2 ? { nameCode: { contains: searchTerm } } : {}),
      },
    };

    return this.apiClient
      .post<any>(COMPANY_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          return (list as any[]).map((c) => ({
            id: c.id,
            name: c.nameCode || c.name || c.companyName || '',
            companyName: c.name || c.companyName || c.nameCode || '',
            companyCode: c.companyCode || c.nameCode || '',
            label: c.nameCode || c.name || c.companyName || '',
            value: c.id,
            data: c,
          }));
        }),
        catchError(() => of([])),
      );
  }

  getBranches(companyId?: string, searchTerm = ''): Observable<(BranchLookupItem & SelectOption)[]> {
    const headers = companyId ? { company: companyId } : undefined;
    const payload: Record<string, any> = {
      page: 1,
      limit: 200,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {
        ...(companyId ? { companyId: { equals: companyId } } : {}),
        ...(searchTerm && searchTerm.length >= 2 ? { nameCode: { contains: searchTerm } } : {}),
      },
    };

    return this.apiClient
      .post<any>(LOCATION_ENDPOINTS.GET_ALL, payload, 'api', headers ? { headers } : undefined)
      .pipe(
        map((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          return (list as any[]).map((b) => ({
            id: b.id,
            branchName: b.branchName || b.nameCode || b.name || '',
            branchCode: b.branchCode || '',
            label: b.nameCode || b.branchName || b.name || '',
            value: b.id,
            data: b,
          }));
        }),
        catchError(() => of([])),
      );
  }

  getRoles(companyId?: string, searchTerm = ''): Observable<(RoleLookupItem & SelectOption)[]> {
    const headers = companyId ? { company: companyId } : undefined;
    const payload: Record<string, any> = {
      page: 1,
      limit: 150,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {
        isActive: true,
        ...(companyId ? { companyId: { equals: companyId } } : {}),
        ...(searchTerm && searchTerm.length >= 2 ? { nameCode: { contains: searchTerm } } : {}),
      },
    };

    return this.apiClient
      .post<any>(ROLE_ENDPOINTS.GET_ALL, payload, 'api', headers ? { headers } : undefined)
      .pipe(
        map((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          return (list as any[]).map((r) => ({
            id: r.id,
            roleName: r.roleName || r.nameCode || r.name || '',
            roleCode: r.roleCode || '',
            label: r.nameCode || r.roleName || r.name || '',
            value: r.id,
            data: r,
          }));
        }),
        catchError(() => of([])),
      );
  }

  getDepartments(): Observable<DepartmentLookupItem[]> {
    if (this.cachedDepartments) return of(this.cachedDepartments);
    return this.apiClient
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
        tap((depts) => (this.cachedDepartments = depts)),
        catchError(() => of([])),
      );
  }

  getStates(): Observable<StateLookupItem[]> {
    return this.apiClient
      .post<any>(STATE_ENDPOINTS.GET_ALL, {
        page: 1,
        limit: 150,
        sortBy: 'nameCode',
        sortOrder: 'asc',
      })
      .pipe(
        map((res) => {
          const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
          return (list as any[]).map((s) => ({
            id: s.id,
            name: s.nameCode || s.name || '',
            stateCode: s.stateCode || '',
          }));
        }),
        catchError(() => of([])),
      );
  }

  getCities(stateId?: string): Observable<CityLookupItem[]> {
    const payload: Record<string, any> = {
      page: 1,
      limit: 200,
      sortBy: 'name',
      sortOrder: 'asc',
      filters: stateId ? { stateId } : {},
    };

    return this.apiClient.post<any>(CITY_ENDPOINTS.GET_ALL, payload).pipe(
      map((res) => {
        const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
        return (list as any[]).map((c) => ({
          id: c.id,
          name: c.name || '',
          nameCode: c.nameCode || c.name || '',
        }));
      }),
      catchError(() => of([])),
    );
  }

  getPostalCodes(cityId?: string): Observable<PostalCodeLookupItem[]> {
    const payload: Record<string, any> = {
      page: 1,
      limit: 300,
      sortBy: 'code',
      sortOrder: 'asc',
      filters: cityId ? { cityId } : {},
      include: { area: true },
    };

    return this.apiClient.post<any>(POSTALCODE_ENDPOINTS.GET_ALL, payload).pipe(
      map((res) => {
        const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
        if (!Array.isArray(list)) return [];
        const flattenedAreas: PostalCodeLookupItem[] = [];
        list.forEach((pc: any) => {
          if (Array.isArray(pc?.area) && pc.area.length > 0) {
            pc.area.forEach((a: any) => {
              flattenedAreas.push({
                id: a.id || pc.id,
                code: a.code || pc.code || '',
                name: a.name ? `${pc.code || a.code} - ${a.name}` : (pc.code || a.code || ''),
                cityId: pc.cityId,
              });
            });
          } else {
            flattenedAreas.push({
              id: pc.id,
              code: pc.code || '',
              name: pc.areaName || pc.name || pc.code || '',
              cityId: pc.cityId,
            });
          }
        });
        return flattenedAreas;
      }),
      catchError(() => of([])),
    );
  }

  getParties(userType: UserType, vendorId?: string): Observable<PartyLookupItem[]> {
    let endpoint = '';
    const payload: Record<string, any> = {
      page: 1,
      limit: 150,
      sortBy: 'name',
      sortOrder: 'asc',
      filters: { isActive: true },
    };

    switch (userType) {
      case 'EMPLOYEE':
        endpoint = EMPLOYEE_ENDPOINTS.GET_ALL;
        payload['sortBy'] = 'firstName';
        break;
      case 'VENDOR':
        endpoint = VENDOR_ENDPOINTS.GET_ALL;
        break;
      case 'VENDORTEAM':
        endpoint = VENDOR_TEAM_ENDPOINTS.GET_ALL;
        if (vendorId) {
          payload['filters']['vendorId'] = vendorId;
        }
        break;
      case 'DRIVER':
        endpoint = DRIVER_ENDPOINTS.GET_ALL;
        break;
      case 'CUSTOMER':
        endpoint = CUSTOMER_ENDPOINTS.GET_ALL;
        break;
    }

    if (!endpoint) return of([]);

    return this.apiClient.post<any>(endpoint, payload).pipe(
      map((res) => {
        const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
        return (list as any[]).map((item) => ({
          id: item.id,
          name:
            item.nameCode ||
            (item.employeeCode && (item.fullName || item.name)
              ? `${item.fullName || item.name} (${item.employeeCode})`
              : item.fullName ||
                item.name ||
                `${item.firstName || ''} ${item.lastName || ''}`.trim() ||
                item.vendorName ||
                item.customerName ||
                item.driverName ||
                item.employeeCode ||
                item.code ||
                ''),
          code: item.employeeCode || item.code || item.nameCode || '',
          employeeCode: item.employeeCode || item.code || '',
          email: item.email,
          phone: item.phoneNumber || item.phone || item.mobile,
          mobile: item.phoneNumber || item.phone || item.mobile,
          dob: item.dob,
          departmentId: item.departmentId,
          stateId: item.stateId,
          cityId: item.cityId,
          postalCodeId: item.postalCodeId,
          ...item,
        }));
      }),
      catchError(() => of([])),
    );
  }

  getPartyDetail(userType: UserType, partyId: string): Observable<PartyLookupItem | null> {
    let endpoint = '';
    switch (userType) {
      case 'EMPLOYEE':
        endpoint = `${EMPLOYEE_ENDPOINTS.GET_DETAIL}/${partyId}`;
        break;
      case 'VENDOR':
        endpoint = `${VENDOR_ENDPOINTS.GET_DETAIL}/${partyId}`;
        break;
      case 'VENDORTEAM':
        endpoint = `${VENDOR_TEAM_ENDPOINTS.GET_DETAIL}/${partyId}`;
        break;
      case 'DRIVER':
        endpoint = `${DRIVER_ENDPOINTS.GET_DETAIL}/${partyId}`;
        break;
      case 'CUSTOMER':
        endpoint = `${CUSTOMER_ENDPOINTS.GET_DETAIL}/${partyId}`;
        break;
    }

    if (!endpoint) return of(null);

    return this.apiClient.post<any>(endpoint, {}).pipe(
      map((res) => {
        const item = res?.data?.data || res?.data || res;
        if (!item) return null;
        return {
          id: item.id || partyId,
          name:
            item.fullName ||
            item.name ||
            `${item.firstName || ''} ${item.lastName || ''}`.trim() ||
            item.vendorName ||
            item.customerName ||
            item.driverName ||
            '',
          email: item.email,
          phone: item.phoneNumber || item.phone || item.mobile,
          mobile: item.phoneNumber || item.phone || item.mobile,
          dob: item.dob,
          departmentId: item.departmentId || item.department?.id,
          stateId: item.stateId || item.state?.id,
          cityId: item.cityId || item.city?.id,
          postalCodeId: item.postalCodeId || item.postalCode?.id,
          ...item,
        };
      }),
      catchError(() => of(null)),
    );
  }
}
