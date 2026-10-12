import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { RoleManagementService } from '../services/role-management.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { IndexedDbStoreService } from '@/core/i18n/indexeddb-store.service';


@Injectable({
  providedIn: 'root'
})
export class AccessControlGuard implements CanActivate {
  languageMenus: any[] = [];

  constructor(
    private roleManagementService: RoleManagementService,
    private router: Router,
    private translationService: TranslationService,
    private indexedDbStoreService: IndexedDbStoreService
  ) {}

  private isRouteInMenus(menus: any[], path: string): boolean {
    const normalize = (p: string) => (p || '').trim().replace(/^\//, '').toLowerCase();
    const normalizedPath = normalize(path);
    for (const item of menus) {
      if (item.routeLink && normalize(item.routeLink) === normalizedPath) {
        return true;
      }
      if (Array.isArray(item.children) && item.children.length > 0) {
        if (this.isRouteInMenus(item.children, path)) {
          return true;
        }
      }
    }
    return false;
  }

  async canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Promise<boolean> {
    const languageCode = this.translationService.languageCode();
    const menus = await this.indexedDbStoreService.getMenu(languageCode);
    this.languageMenus = menus ?? [];
    const path = state.url.split('?')[0];

    if (this.languageMenus.length > 0 && this.isRouteInMenus(this.languageMenus, path)) {
      return true;
    }

    const queryString = state?.url?.split("?")[1];
    const params = Object.fromEntries(
      new URLSearchParams(queryString)
    );
    const moduleName = route?.data?.['moduleName']|| params?.['moduleName'];
    const componentName = route?.data?.['componentName']|| params?.['componentName'];
    const requiredPermission = route?.data?.['permission']|| params?.['permission'];

    if (!moduleName) {
      this.router.navigate(['/no-access']);
      return false; // Deny if no module specified
    }

    if (componentName && requiredPermission) {
      // Check specific component permission
      const hasAccess = this.roleManagementService.hasPermission(
        moduleName,
        componentName,
        requiredPermission
      );

      if (!hasAccess) {
        this.router.navigate(['/no-access']);
        return false;
      }
    } else if (componentName) {
      // Check component access
      const hasAccess = this.roleManagementService.hasComponentAccess(
        moduleName,
        componentName
      );

      if (!hasAccess) {
        this.router.navigate(['/no-access']);
        return false;
      }
    } else {
      // Check module access
      const hasAccess = this.roleManagementService.hasModuleAccess(moduleName);

      if (!hasAccess) {
        this.router.navigate(['/no-access']);
        return false;
      }
    }

    return true;
  }
}
