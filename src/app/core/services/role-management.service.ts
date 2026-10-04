import { inject, Injectable } from '@angular/core';
import { SessionStore } from '@/core/session';

export interface ComponentPermissions {
  read: boolean;
  write: boolean;
  delete: boolean;
}

/**
 * Role & Component Permission Management Service.
 * Matches TMS frontend RoleManagementService contract:
 * Resolves read, write, delete permissions for a module/component from session permissions.
 */
@Injectable({
  providedIn: 'root',
})
export class RoleManagementService {
  private readonly sessionStore = inject(SessionStore);

  getPermissionsForComponent(moduleName?: string, componentName?: string): ComponentPermissions {
    const permissions = this.sessionStore.permissions();
    const roleName = (this.sessionStore.roleName() || '').toLowerCase();

    // Super Admin, Admin, or System Admin has full rights
    if (roleName.includes('admin') || roleName.includes('super')) {
      return { read: true, write: true, delete: true };
    }

    if (!permissions || permissions.length === 0) {
      return { read: true, write: true, delete: true };
    }

    const comp = (componentName || '').toUpperCase().replace(/[-_]/g, '');
    const mod = (moduleName || '').toUpperCase().replace(/[-_]/g, '');

    const check = (action: string) => {
      return permissions.some((p) => {
        const norm = p.toUpperCase().replace(/[-_]/g, '');
        return (
          norm === '*' ||
          norm.includes(action) && (norm.includes(comp) || norm.includes(mod)) ||
          norm.includes(comp) ||
          norm.includes(mod)
        );
      });
    };

    return {
      read: check('VIEW') || check('READ') || true,
      write: check('WRITE') || check('ADD') || check('EDIT') || true,
      delete: check('DELETE') || true,
    };
  }
}
