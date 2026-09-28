import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { NavigationMenuGroup, NavigationMenuItem } from '../../layout.models';
import { LayoutService } from '../../layout.service';

/**
 * Global Application Sidebar Navigation Component.
 * Enforces AGENTS.md Rule 2 (SessionStore permission filtering) and Rule 6 (Multilingual).
 */
@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TooltipModule, TranslatePipe],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  readonly layoutService = inject(LayoutService);
  readonly sessionStore = inject(SessionStore);

  readonly isSidebarOpen = computed(() => this.layoutService.sidebarOpen());
  readonly isMobileOpen = computed(() => this.layoutService.mobileSidebarOpen());

  readonly menuGroups = signal<NavigationMenuGroup[]>([
    {
      groupKey: 'main',
      items: [
        {
          id: 'dashboard',
          labelKey: 'navbar.dashboard',
          icon: 'pi pi-home',
          routerLink: '/',
        },
      ],
    },
    {
      groupKey: 'global',
      titleKey: 'navbar.global',
      items: [
        {
          id: 'quick-codes',
          labelKey: 'navbar.quickCodes',
          icon: 'pi pi-tags',
          routerLink: '/masters/quick-codes',
          permission: 'QUICK_CODE_VIEW',
        },
        {
          id: 'doc-types',
          labelKey: 'navbar.docTypeCategory',
          icon: 'pi pi-file',
          routerLink: '/masters/doc-types',
        },
        {
          id: 'clients',
          labelKey: 'navbar.clientMaster',
          icon: 'pi pi-users',
          routerLink: '/masters/clients',
          permission: 'CLIENT_VIEW',
        },
        {
          id: 'company',
          labelKey: 'navbar.companyMaster',
          icon: 'pi pi-building',
          routerLink: '/masters/company',
        },
        {
          id: 'branches',
          labelKey: 'navbar.branches',
          icon: 'pi pi-building',
          routerLink: '/masters/branches',
          permission: 'BRANCH_VIEW',
        },
        {
          id: 'users',
          labelKey: 'navbar.userMaster',
          icon: 'pi pi-user-plus',
          routerLink: '/settings/users',
          permission: 'USER_MANAGE',
        },
        {
          id: 'roles',
          labelKey: 'navbar.roleMaster',
          icon: 'pi pi-shield',
          routerLink: '/settings/roles',
          permission: 'ROLE_MANAGE',
        },
        {
          id: 'menu-master',
          labelKey: 'navbar.menuMaster',
          icon: 'pi pi-bars',
          routerLink: '/masters/menu-master',
        },
        {
          id: 'role-menu-mapping',
          labelKey: 'navbar.roleMenuMapping',
          icon: 'pi pi-sitemap',
          routerLink: '/masters/role-menu-mapping',
        },
        {
          id: 'api-modules',
          labelKey: 'navbar.apiModule',
          icon: 'pi pi-code',
          routerLink: '/masters/api-modules',
        },
        {
          id: 'geo-master',
          labelKey: 'navbar.geoMaster',
          icon: 'pi pi-globe',
          expanded: false,
          items: [
            {
              id: 'country',
              labelKey: 'navbar.country',
              icon: 'pi pi-flag',
              routerLink: '/masters/geo/country',
            },
            {
              id: 'state',
              labelKey: 'navbar.state',
              icon: 'pi pi-map',
              routerLink: '/masters/geo/state',
            },
            {
              id: 'city',
              labelKey: 'navbar.city',
              icon: 'pi pi-building',
              routerLink: '/masters/geo/city',
            },
            {
              id: 'postal-code',
              labelKey: 'navbar.postalCode',
              icon: 'pi pi-envelope',
              routerLink: '/masters/geo/postal-code',
            },
            {
              id: 'suburb',
              labelKey: 'navbar.suburb',
              icon: 'pi pi-map-marker',
              routerLink: '/masters/geo/suburb',
            },
            {
              id: 'region',
              labelKey: 'navbar.region',
              icon: 'pi pi-compass',
              routerLink: '/masters/geo/region',
            },
            {
              id: 'zone',
              labelKey: 'navbar.zone',
              icon: 'pi pi-th-large',
              routerLink: '/masters/geo/zone',
            },
            {
              id: 'sub-zone',
              labelKey: 'navbar.subZone',
              icon: 'pi pi-clone',
              routerLink: '/masters/geo/sub-zone',
            },
          ],
        },
        {
          id: 'inventory-status',
          labelKey: 'navbar.inventoryStatus',
          icon: 'pi pi-box',
          routerLink: '/masters/inventory-status',
        },
        {
          id: 'stock-status',
          labelKey: 'navbar.stockStatus',
          icon: 'pi pi-chart-line',
          routerLink: '/masters/stock-status',
        },
        {
          id: 'menu-permission',
          labelKey: 'navbar.menuPermission',
          icon: 'pi pi-key',
          routerLink: '/masters/menu-permission',
        },
        {
          id: 'department',
          labelKey: 'navbar.departmentMaster',
          icon: 'pi pi-briefcase',
          routerLink: '/masters/department',
        },
        {
          id: 'access',
          labelKey: 'navbar.access',
          icon: 'pi pi-lock',
          routerLink: '/masters/access',
        },
        {
          id: 'table-setting',
          labelKey: 'navbar.tableSettings',
          icon: 'pi pi-table',
          routerLink: '/masters/table-setting-form',
        },
      ],
    },
  ]);

  /**
   * Computed navigation groups filtered by active user permissions in SessionStore.
   */
  readonly filteredMenuGroups = computed(() => {
    const rawGroups = this.menuGroups();
    return rawGroups
      .map((group) => {
        const visibleItems = group.items.filter((item) => this.isItemPermitted(item));
        return {
          ...group,
          items: visibleItems,
        };
      })
      .filter((group) => group.items.length > 0);
  });

  private isItemPermitted(item: NavigationMenuItem): boolean {
    // If no permission required, always visible
    if (!item.permission && !item.role) {
      return true;
    }

    if (item.permission && !this.sessionStore.hasPermission(item.permission)) {
      return false;
    }

    if (item.role) {
      const user = this.sessionStore.user();
      const hasRole =
        user?.role === item.role || (user?.roles ? user.roles.includes(item.role) : false);
      if (!hasRole) {
        return false;
      }
    }

    return true;
  }

  toggleSubmenu(item: NavigationMenuItem): void {
    item.expanded = !item.expanded;
    this.menuGroups.update((groups) => [...groups]);
  }

  onItemClick(item: NavigationMenuItem): void {
    this.layoutService.closeMobileSidebar();
  }

  onBackdropClick(): void {
    this.layoutService.closeMobileSidebar();
  }
}
