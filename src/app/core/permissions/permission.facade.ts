import { Injectable, inject } from '@angular/core';
import { RoleManagementService } from '@/shared/services/role-management.service';

@Injectable({
  providedIn: 'root'
})
export class PermissionFacade {
  private readonly roleManagementService = inject(RoleManagementService);

  getComponentPermissions(moduleName: string, componentName: string): string[] {
    return this.roleManagementService.getPermissionsForComponent(moduleName, componentName);
  }

  canRead(moduleName: string, componentName: string): boolean {
    return this.getComponentPermissions(moduleName, componentName).includes('read');
  }

  canWrite(moduleName: string, componentName: string): boolean {
    return this.getComponentPermissions(moduleName, componentName).includes('write');
  }

  canDelete(moduleName: string, componentName: string): boolean {
    return this.getComponentPermissions(moduleName, componentName).includes('delete');
  }
}
