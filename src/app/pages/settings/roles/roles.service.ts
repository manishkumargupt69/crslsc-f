import { inject, Injectable } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import { ROLE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  PermissionMatrixGroup,
  RoleItem,
  RoleListResponse,
  RoleQueryFilter,
} from './roles.models';

/**
 * Feature Domain Service for Roles & Permissions Management.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Uses exact TMS ROLE_ENDPOINTS without hardcoded mock data.
 */
@Injectable({
  providedIn: 'root',
})
export class RolesService {
  private readonly apiClient = inject(ApiClientService);

  private readonly permissionGroups: PermissionMatrixGroup[] = [
    {
      module: 'Dashboard',
      permissions: [
        {
          id: 'perm-dash-view',
          code: 'DASHBOARD_VIEW',
          name: 'View Operational Dashboard',
          module: 'Dashboard',
          description: 'Access KPI metrics, activity feeds, and quick actions',
        },
      ],
    },
    {
      module: 'Quick Codes Master',
      permissions: [
        {
          id: 'perm-qc-view',
          code: 'QUICK_CODE_VIEW',
          name: 'View Quick Codes',
          module: 'Quick Codes Master',
          description: 'Access master list and details of system quick codes',
        },
        {
          id: 'perm-qc-add',
          code: 'QUICK_CODE_ADD',
          name: 'Create Quick Code',
          module: 'Quick Codes Master',
          description: 'Add new lookup parameters and codes',
        },
        {
          id: 'perm-qc-edit',
          code: 'QUICK_CODE_EDIT',
          name: 'Edit Quick Code',
          module: 'Quick Codes Master',
          description: 'Modify existing code values and translations',
        },
        {
          id: 'perm-qc-del',
          code: 'QUICK_CODE_DELETE',
          name: 'Delete Quick Code',
          module: 'Quick Codes Master',
          description: 'Remove codes from active lookup registries',
        },
      ],
    },
    {
      module: 'Clients Master',
      permissions: [
        {
          id: 'perm-cli-view',
          code: 'CLIENT_VIEW',
          name: 'View Clients',
          module: 'Clients Master',
          description: 'Browse client accounts, agreements, and shipping records',
        },
        {
          id: 'perm-cli-add',
          code: 'CLIENT_ADD',
          name: 'Create Client',
          module: 'Clients Master',
          description: 'Onboard new enterprise relocation client accounts',
        },
        {
          id: 'perm-cli-edit',
          code: 'CLIENT_EDIT',
          name: 'Edit Client',
          module: 'Clients Master',
          description: 'Update contract terms, contact info, and addresses',
        },
        {
          id: 'perm-cli-del',
          code: 'CLIENT_DELETE',
          name: 'Delete Client',
          module: 'Clients Master',
          description: 'Deactivate or delete client accounts',
        },
      ],
    },
    {
      module: 'Branches Master',
      permissions: [
        {
          id: 'perm-br-view',
          code: 'BRANCH_VIEW',
          name: 'View Branches',
          module: 'Branches Master',
          description: 'Inspect hub facilities, regional offices, and depots',
        },
        {
          id: 'perm-br-add',
          code: 'BRANCH_ADD',
          name: 'Create Branch',
          module: 'Branches Master',
          description: 'Register new logistics hubs or spokes',
        },
        {
          id: 'perm-br-edit',
          code: 'BRANCH_EDIT',
          name: 'Edit Branch',
          module: 'Branches Master',
          description: 'Modify branch coordinates, addresses, and contacts',
        },
        {
          id: 'perm-br-del',
          code: 'BRANCH_DELETE',
          name: 'Delete Branch',
          module: 'Branches Master',
          description: 'Decommission branch nodes from network routing',
        },
      ],
    },
    {
      module: 'Security & Settings',
      permissions: [
        {
          id: 'perm-user-mgmt',
          code: 'USER_MANAGE',
          name: 'Manage Users',
          module: 'Security & Settings',
          description: 'Create, update, lock, and assign users to branches',
        },
        {
          id: 'perm-role-mgmt',
          code: 'ROLE_MANAGE',
          name: 'Manage Roles & Permissions',
          module: 'Security & Settings',
          description: 'Configure RBAC matrices and role profiles',
        },
      ],
    },
  ];

  /**
   * Fetches paginated, filtered roles from backend API.
   */
  getRoles(filter?: RoleQueryFilter): Observable<RoleListResponse> {
    const payload = {
      page: filter?.page ?? 1,
      limit: filter?.pageSize ?? 25,
      search: filter?.search || '',
      sortBy: '',
      sortOrder: '',
      filters: filter?.isActive !== undefined ? { isActive: filter.isActive } : {},
    };

    return this.apiClient
      .post<any>(ROLE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items: RoleItem[] = Array.isArray(body?.data)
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
   * Fetches role details by ID.
   */
  getRoleById(id: string): Observable<RoleItem> {
    return this.apiClient
      .post<any>(`${ROLE_ENDPOINTS.GET_DETAIL}/${id}`, {})
      .pipe(map((res) => res?.data?.data ?? res?.data ?? res));
  }

  /**
   * Creates a new role.
   */
  createRole(data: Partial<RoleItem>): Observable<any> {
    return this.apiClient.post(ROLE_ENDPOINTS.ADD, data);
  }

  /**
   * Updates an existing role.
   */
  updateRole(id: string, data: Partial<RoleItem>): Observable<any> {
    return this.apiClient.put(`${ROLE_ENDPOINTS.UPDATE}/${id}`, data);
  }

  /**
   * Deletes a role by ID.
   */
  deleteRole(id: string): Observable<any> {
    return this.apiClient.delete(ROLE_ENDPOINTS.DELETE, 'api', {
      body: { ids: [id] },
    });
  }

  /**
   * Deletes multiple roles by IDs.
   */
  deleteRoles(ids: string[]): Observable<any> {
    return this.apiClient.delete(ROLE_ENDPOINTS.DELETE, 'api', {
      body: { ids },
    });
  }

  /**
   * Fetches role component mapping for a specific role.
   */
  getRoleComponentMap(id: string): Observable<any> {
    return this.apiClient.post(`${ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP}/${id}`, {});
  }

  /**
   * Saves role component mapping.
   */
  saveRoleComponentMap(payload: any): Observable<any> {
    return this.apiClient.post(ROLE_ENDPOINTS.SAVE_ROLE_COMPONENT_MAP, payload);
  }

  /**
   * Returns permission metadata dictionary as Observable.
   */
  getAvailablePermissions(): Observable<PermissionMatrixGroup[]> {
    return of(this.permissionGroups);
  }

  /**
   * Returns permission metadata dictionary.
   */
  getPermissions(): PermissionMatrixGroup[] {
    return this.permissionGroups;
  }
}
