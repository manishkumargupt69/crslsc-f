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
      groupKey: 'masters',
      titleKey: 'navbar.masters',
      items: [
        {
          id: 'quick-codes',
          labelKey: 'navbar.quickCodes',
          icon: 'pi pi-tags',
          routerLink: '/masters/quick-codes',
          permission: 'QUICK_CODE_VIEW',
        },
        {
          id: 'clients',
          labelKey: 'navbar.clients',
          icon: 'pi pi-users',
          routerLink: '/masters/clients',
          permission: 'CLIENT_VIEW',
        },
        {
          id: 'branches',
          labelKey: 'navbar.branches',
          icon: 'pi pi-building',
          routerLink: '/masters/branches',
          permission: 'BRANCH_VIEW',
        },
      ],
    },
    {
      groupKey: 'settings',
      titleKey: 'navbar.settings',
      items: [
        {
          id: 'users',
          labelKey: 'navbar.users',
          icon: 'pi pi-user-plus',
          routerLink: '/settings/users',
          permission: 'USER_MANAGE',
        },
        {
          id: 'roles',
          labelKey: 'navbar.roles',
          icon: 'pi pi-shield',
          routerLink: '/settings/roles',
          permission: 'ROLE_MANAGE',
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
  }

  onItemClick(item: NavigationMenuItem): void {
    this.layoutService.closeMobileSidebar();
  }

  onBackdropClick(): void {
    this.layoutService.closeMobileSidebar();
  }
}
