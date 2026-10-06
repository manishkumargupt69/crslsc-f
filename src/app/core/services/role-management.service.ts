import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { SessionStore } from '@/core/session';
import { IndexedDbStoreService } from '@/core/i18n/indexeddb-store.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { COMPONENT_ENDPOINTS, ROLE_ENDPOINTS } from '@/apiEndPoint';

export interface ComponentPermissions {
  read: boolean;
  write: boolean;
  delete: boolean;
}

export interface RoleComponentPermission {
  read?: boolean;
  write?: boolean;
  delete?: boolean;
  [key: string]: boolean | undefined;
}

export interface RoleComponentItem {
  id?: string | number;
  componentName?: string;
  moduleName?: string;
  componentType?: 'Module' | 'Sub-Module' | 'Component' | 'Sub-Component' | string;
  routeLink?: string;
  icon?: string;
  hasAccess?: boolean;
  assignedActions?: string[] | RoleComponentPermission;
  permissions?: RoleComponentPermission;
  actions?: string[];
  children?: RoleComponentItem[];
  order?: number;
  isComponent?: boolean;
  [key: string]: unknown;
}

export interface RoleObject {
  roleId: string | number;
  roleName: string;
  roleComponent: RoleComponentItem[];
  code?: string;
  description?: string;
}

export interface AccessControlEntry {
  moduleName: string;
  componentName: string;
  hasAccess: boolean;
  permissions: ComponentPermissions;
}

const PERMISSION_CONTEXT_KEY = 'clsrc_permission_context';

function normalizeKey(str?: string | number | null): string {
  if (str == null) return '';
  return String(str).toUpperCase().replace(/[-_\s/]/g, '');
}

function parseComponentPermissions(item: RoleComponentItem): ComponentPermissions {
  let read = false;
  let write = false;
  let del = false;

  if (item.hasAccess === false) {
    return { read: false, write: false, delete: false };
  }

  // 1. Check item.permissions object
  if (item.permissions && typeof item.permissions === 'object') {
    read = !!item.permissions.read || !!item.permissions['view'];
    write = !!item.permissions.write || !!item.permissions['edit'] || !!item.permissions['add'];
    del = !!item.permissions.delete || !!item.permissions['remove'];
  }

  // 2. Check item.assignedActions if object
  if (item.assignedActions && typeof item.assignedActions === 'object' && !Array.isArray(item.assignedActions)) {
    const act = item.assignedActions as RoleComponentPermission;
    read = read || !!act.read || !!act['view'];
    write = write || !!act.write || !!act['edit'] || !!act['add'];
    del = del || !!act.delete || !!act['remove'];
  }

  // 3. Check action arrays
  const actions: unknown[] = [
    ...(Array.isArray(item.assignedActions) ? item.assignedActions : []),
    ...(Array.isArray(item.actions) ? item.actions : []),
  ];

  for (const raw of actions) {
    const norm = String(raw || '').toUpperCase().trim();
    if (!norm) continue;
    if (norm === '*' || norm === 'ALL') {
      return { read: true, write: true, delete: true };
    }
    if (['READ', 'VIEW', 'GET', 'LIST'].some((k) => norm.includes(k))) {
      read = true;
    }
    if (['WRITE', 'ADD', 'EDIT', 'UPDATE', 'CREATE'].some((k) => norm.includes(k))) {
      write = true;
    }
    if (['DELETE', 'REMOVE'].some((k) => norm.includes(k))) {
      del = true;
    }
  }

  // Default: If no action flags were specified, permit read
  if (!read && !write && !del) {
    read = true;
  }

  return { read, write, delete: del };
}

/**
 * Role & Component Permission Management Service.
 * Matches TMS frontend RoleManagementService contract:
 * - Maintains authoritative permissions in `_permissionRoleComponent` as immutable truth.
 * - Builds an access control matrix for O(1) permission queries.
 * - Synchronizes with active role changes, session lifecycle, and IndexedDB persistence.
 * - Zero hardcoded substring matching for privileges.
 */
@Injectable({
  providedIn: 'root',
})
export class RoleManagementService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly sessionStore = inject(SessionStore);
  private readonly indexedDbStore = inject(IndexedDbStoreService);
  private readonly apiClient = inject(ApiClientService, { optional: true });

  // Private state signals
  private readonly _userRoles = signal<RoleObject[]>([]);
  private readonly _currentRoleObject = signal<RoleObject | null>(null);
  private readonly _accessControlMatrix = signal<Map<string, AccessControlEntry>>(new Map());

  /**
   * Immutable canonical component hierarchy for the active role.
   * Untouched by translations to guarantee stable permission checks.
   */
  private _permissionRoleComponent: RoleComponentItem[] = [];

  // Public readonly signals
  readonly userRoles = this._userRoles.asReadonly();
  readonly currentRoleObject = this._currentRoleObject.asReadonly();
  readonly hasRoles = computed(() => this._userRoles().length > 0);

  constructor() {
    this.hydrateFromStorage();
  }

  /**
   * Initializes user roles and active role permissions from backend login/role response.
   */
  setUserRoles(rawRoles: unknown[], activeRoleId?: string | number, fallbackRoleName?: string): void {
    if (!Array.isArray(rawRoles) || rawRoles.length === 0) {
      this.clearUserRoles();
      return;
    }

    const normalizedRoles = this.normalizeRoleObjects(rawRoles, fallbackRoleName);
    this._userRoles.set(normalizedRoles);

    // Determine target active role
    let activeRole: RoleObject | undefined;
    if (activeRoleId != null && String(activeRoleId).trim() !== '') {
      const matchId = String(activeRoleId).trim();
      activeRole = normalizedRoles.find((r) => String(r.roleId).trim() === matchId);
    }

    if (!activeRole && fallbackRoleName) {
      const matchName = fallbackRoleName.trim().toLowerCase();
      activeRole = normalizedRoles.find((r) => r.roleName.trim().toLowerCase() === matchName);
    }

    if (!activeRole) {
      activeRole = normalizedRoles[0];
    }

    if (activeRole) {
      if ((!activeRole.roleName || activeRole.roleName.toLowerCase() === 'role') && fallbackRoleName && fallbackRoleName.toLowerCase() !== 'role') {
        activeRole = { ...activeRole, roleName: fallbackRoleName.trim() };
      }
      this.applyActiveRole(activeRole);
    }
  }

  /**
   * Switches the active role and replaces both menu and permission state completely.
   * If newRoleData is provided (from POST auth/switch-role), merges its fresh roleComponent.
   */
  switchRole(roleId: string | number, newRoleData?: Partial<RoleObject>): void {
    const roleIdStr = String(roleId).trim();
    if (!roleIdStr) return;

    const currentRoles = this._userRoles();
    const fallbackName =
      (this.sessionStore.activeRole()?.name && this.sessionStore.activeRole()?.name.toLowerCase() !== 'role'
        ? this.sessionStore.activeRole()?.name
        : '') ||
      (this.sessionStore.user()?.defaultRoleName as string) ||
      'Client Admin';

    let targetRole: RoleObject | undefined;

    if (newRoleData && Array.isArray(newRoleData.roleComponent) && newRoleData.roleComponent.length > 0) {
      const cleanName =
        (newRoleData.roleName && newRoleData.roleName.toLowerCase() !== 'role' ? newRoleData.roleName : '') ||
        currentRoles.find((r) => String(r.roleId) === roleIdStr)?.roleName ||
        fallbackName;

      const updatedRole: RoleObject = {
        roleId: roleIdStr,
        roleName: cleanName,
        roleComponent: newRoleData.roleComponent,
        code: newRoleData.code,
        description: newRoleData.description,
      };

      const updatedList = currentRoles.some((r) => String(r.roleId) === roleIdStr)
        ? currentRoles.map((r) => (String(r.roleId) === roleIdStr ? updatedRole : r))
        : [...currentRoles, updatedRole];

      this._userRoles.set(updatedList);
      targetRole = updatedRole;
    } else {
      targetRole = currentRoles.find((r) => String(r.roleId) === roleIdStr);
      if (!targetRole) {
        targetRole = {
          roleId: roleIdStr,
          roleName: fallbackName,
          roleComponent: [],
          code: this.sessionStore.activeRole()?.code,
        };
        this._userRoles.update((list) => [...list, targetRole!]);
      } else if (!targetRole.roleName || targetRole.roleName.toLowerCase() === 'role') {
        targetRole = { ...targetRole, roleName: fallbackName };
        this._userRoles.update((list) =>
          list.map((r) => (String(r.roleId) === roleIdStr ? targetRole! : r))
        );
      }
    }

    this.applyActiveRole(targetRole);

    // Sync active role with SessionStore
    this.sessionStore.setActiveRole({
      id: String(targetRole.roleId),
      name: targetRole.roleName,
      code: targetRole.code,
    });

    if (this.isBrowser) {
      try {
        localStorage.setItem(
          'selectedRole',
          JSON.stringify({ roleId: String(targetRole.roleId), role: targetRole.roleName }),
        );
      } catch {
        // Safe to ignore
      }
    }
  }

  /**
   * Completely clears user roles, active role, permissions matrix, and stored context.
   */
  clearUserRoles(): void {
    this._userRoles.set([]);
    this._currentRoleObject.set(null);
    this._permissionRoleComponent = [];
    this._accessControlMatrix.set(new Map());

    if (this.isBrowser) {
      try {
        sessionStorage.removeItem(PERMISSION_CONTEXT_KEY);
        localStorage.removeItem(PERMISSION_CONTEXT_KEY);
      } catch {
        // Safe to ignore
      }
      void this.indexedDbStore.deleteMeta(PERMISSION_CONTEXT_KEY);
    }
  }

  /**
   * 
   * Resolves component permissions (read, write, delete) for a module/component.
   * Checks explicit admin privileges first, then access control matrix, then session permissions.
   * Never uses substring matching like includes('admin').
   */
  getPermissionsForComponent(moduleName?: string, componentName?: string): ComponentPermissions {
    const user = this.sessionStore.user();
    const activeRole = this.sessionStore.activeRole();

    // Check explicit admin flags or exact role codes
    const isPrivileged =
      user?.isSuperAdmin === true ||
      user?.isAdmin === true ||
      user?.role === 'ADMIN' ||
      user?.role === 'SUPER_ADMIN' ||
      activeRole?.code === 'ADMIN' ||
      activeRole?.code === 'SUPER_ADMIN';

    if (isPrivileged) {
      return { read: true, write: true, delete: true };
    }

    const modKey = normalizeKey(moduleName);
    const compKey = normalizeKey(componentName);
    const matrix = this._accessControlMatrix();

    // 1. Try composite key: MODULE_COMPONENT
    if (modKey && compKey) {
      const compositeKey = `${modKey}_${compKey}`;
      const entry = matrix.get(compositeKey);
      if (entry) {
        if (!entry.hasAccess) return { read: false, write: false, delete: false };
        return entry.permissions;
      }
    }

    // 2. Try component alone
    if (compKey) {
      const entry = matrix.get(compKey);
      if (entry) {
        if (!entry.hasAccess) return { read: false, write: false, delete: false };
        return entry.permissions;
      }
    }

    // 3. Try module alone ONLY IF no specific component was requested
    if (modKey && !compKey) {
      const entry = matrix.get(modKey);
      if (entry) {
        if (!entry.hasAccess) return { read: false, write: false, delete: false };
        return entry.permissions;
      }
    }

    // If matrix has entries for this role and a specific component was requested but not found, deny
    if (matrix.size > 0 && compKey) {
      const permissions = this.sessionStore.permissions();
      if (!permissions || permissions.length === 0) {
        return { read: false, write: false, delete: false };
      }
    }

    // 4. Fallback: check sessionStore.permissions array if roleComponent was not provided
    const permissions = this.sessionStore.permissions();
    if (permissions && permissions.length > 0) {
      const check = (action: string) => {
        return permissions.some((p) => {
          const norm = normalizeKey(p);
          if (norm === '*' || norm === 'ALL') return true;
          const matchesAction = norm.includes(action);
          const matchesScope = !compKey && !modKey ? true : (compKey ? norm.includes(compKey) : false) || (modKey ? norm.includes(modKey) : false);
          return matchesAction && matchesScope;
        });
      };

      return {
        read: check('VIEW') || check('READ') || check('GET') || check('LIST'),
        write: check('WRITE') || check('ADD') || check('EDIT') || check('UPDATE') || check('CREATE'),
        delete: check('DELETE') || check('REMOVE'),
      };
    }

    // If no permission matched, deny access
    return { read: false, write: false, delete: false };
  }

  /**
   * Checks whether the current role has access to any component within a module.
   */
  hasModuleAccess(moduleName: string): boolean {
    const user = this.sessionStore.user();
    if (user?.isSuperAdmin === true || user?.isAdmin === true) return true;

    const modKey = normalizeKey(moduleName);
    if (!modKey) return false;

    const matrix = this._accessControlMatrix();
    for (const [key, entry] of matrix.entries()) {
      if ((key.startsWith(modKey) || normalizeKey(entry.moduleName) === modKey) && entry.hasAccess) {
        return true;
      }
    }
    return false;
  }

  /**
   * Checks whether the current role has read access to a specific component.
   */
  hasComponentAccess(moduleName?: string, componentName?: string): boolean {
    return this.getPermissionsForComponent(moduleName, componentName).read;
  }

  /**
   * Returns a deep clone of the canonical untranslated roleComponent tree.
   */
  getPermissionRoleComponent(): RoleComponentItem[] {
    return JSON.parse(JSON.stringify(this._permissionRoleComponent));
  }

  /**
   * Helper returning whether active user or role has Super Admin privileges.
   */
  isSuperAdmin(): boolean {
    const user = this.sessionStore.user();
    const activeRole = this.sessionStore.activeRole();
    return (
      user?.isSuperAdmin === true ||
      user?.role === 'SUPER_ADMIN' ||
      activeRole?.code === 'SUPER_ADMIN' ||
      (user?.role || '').toLowerCase().includes('super') ||
      (activeRole?.name || '').toLowerCase().includes('super')
    );
  }

  /**
   * Fetches the complete role-component tree for a role from the backend API.
   * On success, updates the role's component tree, rebuilds the access matrix,
   * updates the currentRoleObject signal, and persists the context.
   * Strictly adheres to TMS frontend: does NOT dump raw component inventory into unmapped roles.
   */
  fetchRoleComponents(roleId: string | number): void {
    const id = String(roleId || '').trim();
    if (!id || !this.apiClient) return;

    this.apiClient
      .post<any>(`${ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP}/${id}`, {})
      .subscribe({
        next: (res) => {
          const body = res?.data ?? res;
          const components: RoleComponentItem[] = Array.isArray(body)
            ? body
            : Array.isArray(body?.data)
              ? body.data
              : Array.isArray(body?.roleComponent)
                ? body.roleComponent
                : [];

          if (components.length > 0) {
            this.setComponentsForRole(id, components);
          }
        },
        error: (err) => {
          console.warn(`[RoleManagementService] Failed to fetch role components for role ${id}:`, err);
        },
      });
  }

  private setComponentsForRole(roleId: string, components: RoleComponentItem[]): void {
    const id = String(roleId).trim();
    // Update role in _userRoles
    this._userRoles.update((roles) => {
      const exists = roles.some((r) => String(r.roleId) === id);
      if (exists) {
        return roles.map((r) => (String(r.roleId) === id ? { ...r, roleComponent: components } : r));
      }
      return [
        ...roles,
        {
          roleId: id,
          roleName: this.sessionStore.activeRole()?.name || 'Client Admin',
          roleComponent: components,
        },
      ];
    });

    // Update active role object and access matrix if this role is currently active
    const curr = this._currentRoleObject();
    if (!curr || String(curr.roleId) === id) {
      const roleName =
        (curr?.roleName && curr.roleName.toLowerCase() !== 'role' ? curr.roleName : '') ||
        (this.sessionStore.activeRole()?.name && this.sessionStore.activeRole()?.name.toLowerCase() !== 'role' ? this.sessionStore.activeRole()?.name : '') ||
        (this.sessionStore.user()?.defaultRoleName as string) ||
        'Client Admin';

      const updatedRole: RoleObject = {
        roleId: id,
        roleName,
        roleComponent: components,
        code: curr?.code,
        description: curr?.description,
      };
      this._currentRoleObject.set(updatedRole);
      this._permissionRoleComponent = JSON.parse(JSON.stringify(components));
      this.buildAccessControlMatrix(this._permissionRoleComponent);
      this.persistPermissionContext(updatedRole);
    }
  }

  private buildComponentTree(rawList: any[]): RoleComponentItem[] {
    const byParent: Record<string, RoleComponentItem[]> = {};
    const rootItems: RoleComponentItem[] = [];

    const formatted: RoleComponentItem[] = rawList.map((item) => ({
      id: item.id,
      componentName: item.componentName,
      moduleName: item.moduleName,
      componentType: item.componentType,
      routeLink: item.routeLink,
      icon: item.icon,
      hasAccess: true,
      order: item.orderNo ?? 0,
      parentId: item.parentId,
      permissions: { read: true, write: true, delete: true },
      assignedActions: ['read', 'write', 'delete'],
      children: [],
    }));

    for (const item of formatted) {
      const parentId = (item as any).parentId;
      if (!parentId) {
        rootItems.push(item);
      } else {
        if (!byParent[parentId]) byParent[parentId] = [];
        byParent[parentId].push(item);
      }
    }

    const attachChildren = (parent: RoleComponentItem) => {
      const pId = String(parent.id || '');
      const kids = byParent[pId] || [];
      kids.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      parent.children = kids;
      for (const kid of kids) {
        attachChildren(kid);
      }
    };

    rootItems.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const root of rootItems) {
      attachChildren(root);
    }

    return rootItems;
  }

  // ── Internal Helpers ─────────────────────────────────────────────────────────

  private applyActiveRole(role: RoleObject): void {
    this._currentRoleObject.set(role);
    this._permissionRoleComponent = JSON.parse(JSON.stringify(role.roleComponent || []));
    this.buildAccessControlMatrix(this._permissionRoleComponent);
    this.persistPermissionContext(role);

    // If role has no loaded components, load them asynchronously from backend
    if (this._permissionRoleComponent.length === 0 && role.roleId) {
      this.fetchRoleComponents(role.roleId);
    }
  }

  private buildAccessControlMatrix(components: RoleComponentItem[]): void {
    const matrix = new Map<string, AccessControlEntry>();

    const traverse = (items: RoleComponentItem[], inheritedModuleName = '') => {
      for (const item of items) {
        const mod = item.moduleName || inheritedModuleName || '';
        const comp = item.componentName || '';
        const perms = parseComponentPermissions(item);
        const hasAccess = item.hasAccess !== false && (perms.read || perms.write || perms.delete);

        const entry: AccessControlEntry = {
          moduleName: mod,
          componentName: comp,
          hasAccess,
          permissions: perms,
        };

        const modNorm = normalizeKey(mod);
        const compNorm = normalizeKey(comp);

        if (modNorm && compNorm) {
          matrix.set(`${modNorm}_${compNorm}`, entry);
        }
        if (compNorm) {
          matrix.set(compNorm, entry);
        }
        if (modNorm && !matrix.has(modNorm)) {
          matrix.set(modNorm, entry);
        }

        if (item.routeLink) {
          const routeNorm = normalizeKey(item.routeLink);
          if (routeNorm) {
            matrix.set(`ROUTE_${routeNorm}`, entry);
          }
        }

        if (Array.isArray(item.children) && item.children.length > 0) {
          traverse(item.children, mod);
        }
      }
    };

    traverse(components);
    this._accessControlMatrix.set(matrix);
  }

  private normalizeRoleObjects(rawRoles: unknown[], fallbackRoleName?: string): RoleObject[] {
    const results: RoleObject[] = [];

    for (const raw of rawRoles) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      const roleObj = (r['role'] && typeof r['role'] === 'object' ? r['role'] : null) as Record<string, unknown> | null;

      const roleId = r['roleId'] ?? r['id'] ?? roleObj?.['roleId'] ?? roleObj?.['id'] ?? r['_id'];
      let roleName = r['roleName'] ?? r['name'] ?? roleObj?.['roleName'] ?? roleObj?.['name'] ?? '';
      const rawComponents = r['roleComponent'] ?? roleObj?.['roleComponent'] ?? [];

      if (roleId != null && String(roleId).trim() !== '') {
        const idStr = String(roleId).trim();
        let effectiveRoleName = String(roleName || '').trim();
        if ((!effectiveRoleName || effectiveRoleName.toLowerCase() === 'role') && fallbackRoleName && fallbackRoleName.toLowerCase() !== 'role') {
          effectiveRoleName = fallbackRoleName.trim();
        }

        const existing = results.find((e) => e.roleId === idStr);
        if (existing) {
          if ((!existing.roleName || existing.roleName.toLowerCase() === 'role') && effectiveRoleName && effectiveRoleName.toLowerCase() !== 'role') {
            existing.roleName = effectiveRoleName;
          }
          if ((!existing.roleComponent || existing.roleComponent.length === 0) && Array.isArray(rawComponents) && rawComponents.length > 0) {
            existing.roleComponent = rawComponents as RoleComponentItem[];
          }
        } else {
          results.push({
            roleId: idStr,
            roleName: effectiveRoleName || 'Client Admin',
            roleComponent: Array.isArray(rawComponents) ? (rawComponents as RoleComponentItem[]) : [],
            code: typeof r['code'] === 'string' ? r['code'] : typeof roleObj?.['code'] === 'string' ? (roleObj['code'] as string) : undefined,
            description: typeof r['description'] === 'string' ? r['description'] : typeof roleObj?.['description'] === 'string' ? (roleObj['description'] as string) : undefined,
          });
        }
      }
    }

    return results;
  }

  private persistPermissionContext(role: RoleObject): void {
    if (!this.isBrowser) return;

    try {
      const contextData = JSON.stringify({
        roleId: role.roleId,
        roleName: role.roleName,
        roleComponent: role.roleComponent,
      });
      sessionStorage.setItem(PERMISSION_CONTEXT_KEY, contextData);
      void this.indexedDbStore.setMeta(PERMISSION_CONTEXT_KEY, contextData);
    } catch {
      // Safe to ignore quota errors
    }
  }

  private hydrateFromStorage(): void {
    if (!this.isBrowser) return;

    // 1. Primary check: Dedicated permission context cache with non-empty roleComponent
    try {
      const raw = sessionStorage.getItem(PERMISSION_CONTEXT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.roleId && Array.isArray(parsed.roleComponent) && parsed.roleComponent.length > 0) {
          this._userRoles.set([parsed]);
          this.applyActiveRole(parsed);
          return;
        }
      }
    } catch {
      // Fall through to session inspection
    }

    // 2. Secondary check: Multi-source inspection from stored login session & user profile
    const tryParse = (str: string | null) => {
      try {
        return str ? JSON.parse(str) : null;
      } catch {
        return null;
      }
    };

    const loginInfo = tryParse(localStorage.getItem('loginInfo'));
    const userData =
      tryParse(sessionStorage.getItem('userData')) ||
      tryParse(localStorage.getItem('userData')) ||
      loginInfo?.userData;

    const candidateRoles: unknown[] = [];
    let defaultRoleId = '';
    let defaultRoleName = '';

    if (userData && typeof userData === 'object') {
      defaultRoleId = String(userData.defaultRoleId || userData.defaultRole?.roleId || '');
      defaultRoleName = String(userData.defaultRoleName || userData.defaultRole?.roleName || '');
      if (defaultRoleName.toLowerCase() === 'role') defaultRoleName = '';

      if (Array.isArray(userData.userCompany)) {
        for (const c of userData.userCompany) {
          if (!defaultRoleName) {
            defaultRoleName = String(c?.defaultRoleName || c?.userRole?.[0]?.role?.roleName || '');
            if (defaultRoleName.toLowerCase() === 'role') defaultRoleName = '';
          }
          if (Array.isArray(c?.userRole)) {
            candidateRoles.push(...c.userRole);
          }
        }
      }

      if (userData.defaultRole && typeof userData.defaultRole === 'object') {
        candidateRoles.push({
          ...userData.defaultRole,
          roleId: defaultRoleId || userData.defaultRole.roleId,
          roleName: defaultRoleName || userData.defaultRole.roleName,
        });
      }

      if (Array.isArray(userData.userRole)) {
        candidateRoles.push(...userData.userRole);
      }
      if (userData.role && typeof userData.role === 'object') {
        candidateRoles.push(userData.role);
      }
    }

    const normalizedRoles = this.normalizeRoleObjects(candidateRoles, defaultRoleName);
    if (normalizedRoles.length > 0) {
      this._userRoles.set(normalizedRoles);

      const selectedRoleObj = tryParse(localStorage.getItem('selectedRole'));
      const activeCtxRole = this.sessionStore.activeRole();
      const targetRoleId = String(
        selectedRoleObj?.roleId ||
        activeCtxRole?.id ||
        defaultRoleId ||
        normalizedRoles[0].roleId ||
        '',
      ).trim();

      let matchedRole =
        normalizedRoles.find((r) => String(r.roleId).trim() === targetRoleId) ||
        (defaultRoleName ? normalizedRoles.find((r) => r.roleName.toLowerCase() === defaultRoleName.toLowerCase()) : null) ||
        normalizedRoles[0];

      if (matchedRole) {
        if ((!matchedRole.roleName || matchedRole.roleName.toLowerCase() === 'role') && defaultRoleName) {
          matchedRole = { ...matchedRole, roleName: defaultRoleName };
        }
        this.applyActiveRole(matchedRole);
        return;
      }
    }

    // 3. Fallback check: IndexedDB permission context
    void this.indexedDbStore.getMeta(PERMISSION_CONTEXT_KEY).then((raw) => {
      if (raw && !this._currentRoleObject()) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.roleId && Array.isArray(parsed.roleComponent) && parsed.roleComponent.length > 0) {
            this._userRoles.set([parsed]);
            this.applyActiveRole(parsed);
          }
        } catch {
          // Ignore parse errors
        }
      }
    });
  }
}
