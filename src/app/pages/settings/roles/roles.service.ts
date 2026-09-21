import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { SETTINGS_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService, HttpOptions } from '@/core/api/api-client.service';
import {
  PermissionMatrixGroup,
  RoleItem,
  RoleListResponse,
  RoleQueryFilter,
} from './roles.models';

/**
 * Feature Domain Service for Roles & Permissions Management.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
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

  // In-memory fallback mock dataset
  private mockRoles: RoleItem[] = [
    {
      id: 'role-admin',
      roleCode: 'ROLE_ADMIN',
      roleName: 'System Administrator',
      description: 'Superuser with unrestricted access across all operational modules.',
      permissions: [
        'DASHBOARD_VIEW',
        'QUICK_CODE_VIEW',
        'QUICK_CODE_ADD',
        'QUICK_CODE_EDIT',
        'QUICK_CODE_DELETE',
        'CLIENT_VIEW',
        'CLIENT_ADD',
        'CLIENT_EDIT',
        'CLIENT_DELETE',
        'BRANCH_VIEW',
        'BRANCH_ADD',
        'BRANCH_EDIT',
        'BRANCH_DELETE',
        'USER_MANAGE',
        'ROLE_MANAGE',
      ],
      isSystemRole: true,
      isActive: true,
      userCount: 3,
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'role-mgr',
      roleCode: 'ROLE_BRANCH_MGR',
      roleName: 'Branch Logistics Manager',
      description: 'Operational manager responsible for local hub shipments and client relations.',
      permissions: [
        'DASHBOARD_VIEW',
        'QUICK_CODE_VIEW',
        'CLIENT_VIEW',
        'CLIENT_ADD',
        'CLIENT_EDIT',
        'BRANCH_VIEW',
        'BRANCH_EDIT',
      ],
      isSystemRole: false,
      isActive: true,
      userCount: 14,
      createdAt: '2026-01-05T10:00:00Z',
    },
    {
      id: 'role-ops',
      roleCode: 'ROLE_OPERATIONS',
      roleName: 'Operations Specialist',
      description: 'Dispatches and coordinates fleet movements and consignments.',
      permissions: [
        'DASHBOARD_VIEW',
        'QUICK_CODE_VIEW',
        'CLIENT_VIEW',
        'BRANCH_VIEW',
      ],
      isSystemRole: false,
      isActive: true,
      userCount: 28,
      createdAt: '2026-01-10T12:00:00Z',
    },
    {
      id: 'role-auditor',
      roleCode: 'ROLE_AUDITOR',
      roleName: 'Compliance Auditor',
      description: 'Read-only access for internal compliance, security, and financial audits.',
      permissions: [
        'DASHBOARD_VIEW',
        'QUICK_CODE_VIEW',
        'CLIENT_VIEW',
        'BRANCH_VIEW',
      ],
      isSystemRole: false,
      isActive: true,
      userCount: 2,
      createdAt: '2026-01-15T15:30:00Z',
    },
  ];

  getAvailablePermissions(): Observable<PermissionMatrixGroup[]> {
    return this.apiClient
      .get<PermissionMatrixGroup[]>(SETTINGS_ENDPOINTS.PERMISSIONS, 'api')
      .pipe(catchError(() => of(this.permissionGroups)));
  }

  getRoles(filter?: RoleQueryFilter): Observable<RoleListResponse> {
    const params: Record<string, string | number | boolean> = {};
    if (filter?.page !== undefined) params['page'] = filter.page;
    if (filter?.pageSize !== undefined) params['pageSize'] = filter.pageSize;
    if (filter?.search) params['search'] = filter.search;
    if (filter?.isActive !== undefined) params['isActive'] = filter.isActive;
    if (filter?.sortBy) params['sortBy'] = filter.sortBy;
    if (filter?.sortOrder) params['sortOrder'] = filter.sortOrder;

    const options: HttpOptions = { params };

    return this.apiClient
      .get<RoleListResponse>(SETTINGS_ENDPOINTS.ROLES, 'api', options)
      .pipe(
        catchError(() => {
          let items = [...this.mockRoles];

          if (filter?.search) {
            const query = filter.search.toLowerCase();
            items = items.filter(
              (r) =>
                r.roleCode.toLowerCase().includes(query) ||
                r.roleName.toLowerCase().includes(query) ||
                r.description.toLowerCase().includes(query),
            );
          }

          if (filter?.isActive !== undefined) {
            items = items.filter((r) => r.isActive === filter.isActive);
          }

          const page = filter?.page ?? 1;
          const pageSize = filter?.pageSize ?? 10;
          const totalRecords = items.length;
          const start = (page - 1) * pageSize;
          const pagedItems = items.slice(start, start + pageSize);

          return of({
            items: pagedItems,
            totalRecords,
            page,
            pageSize,
          });
        }),
      );
  }

  getRoleById(id: string): Observable<RoleItem | null> {
    return this.apiClient
      .get<RoleItem>(`${SETTINGS_ENDPOINTS.ROLES}/${id}`, 'api')
      .pipe(
        catchError(() => {
          const found = this.mockRoles.find((r) => r.id === id);
          return of(found ? { ...found } : null);
        }),
      );
  }

  createRole(data: Partial<RoleItem>): Observable<RoleItem> {
    return this.apiClient
      .post<RoleItem>(SETTINGS_ENDPOINTS.ROLES, data, 'api')
      .pipe(
        catchError(() => {
          const newRole: RoleItem = {
            id: `role-${Date.now()}`,
            roleCode: data.roleCode || `ROLE_${Date.now().toString().slice(-4)}`,
            roleName: data.roleName || 'New Role',
            description: data.description || '',
            permissions: data.permissions || [],
            isSystemRole: false,
            isActive: data.isActive ?? true,
            userCount: 0,
            createdAt: new Date().toISOString(),
          };
          this.mockRoles.unshift(newRole);
          return of(newRole);
        }),
      );
  }

  updateRole(id: string, data: Partial<RoleItem>): Observable<RoleItem> {
    return this.apiClient
      .put<RoleItem>(`${SETTINGS_ENDPOINTS.ROLES}/${id}`, data, 'api')
      .pipe(
        catchError(() => {
          const index = this.mockRoles.findIndex((r) => r.id === id);
          if (index !== -1) {
            this.mockRoles[index] = {
              ...this.mockRoles[index],
              ...data,
              updatedAt: new Date().toISOString(),
            };
            return of(this.mockRoles[index]);
          }
          return of({ ...data, id } as RoleItem);
        }),
      );
  }

  deleteRole(id: string): Observable<boolean> {
    return this.apiClient
      .delete<boolean>(`${SETTINGS_ENDPOINTS.ROLES}/${id}`, 'api')
      .pipe(
        map(() => true),
        catchError(() => {
          const role = this.mockRoles.find((r) => r.id === id);
          if (role?.isSystemRole) {
            throw new Error('System roles cannot be deleted');
          }
          this.mockRoles = this.mockRoles.filter((r) => r.id !== id);
          return of(true);
        }),
      );
  }
}
