import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe, TranslationService, SessionStore } from '@core';
import { RoleManagementService } from '@/core/services/role-management.service';
import { NavigationMenuGroup, NavigationMenuItem } from '@/pages/main/layout.models';
import { LayoutService } from '@/pages/main/layout.service';
import { MenuService } from '@/pages/main/menu.service';

/**
 * Global Application Sidebar Navigation Component with Multi-Level Collapsible Tree & Real-Time Search.
 * Enforces:
 * - AGENTS.md Rule 1: Signal-first reactive component.
 * - AGENTS.md Rule 2: SessionStore integration.
 * - Role- and backend-driven navigation following reference TMS.
 * - AGENTS.md Rule 6: Multilingual localization.
 */
@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TooltipModule, TranslatePipe, CommonModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  readonly layoutService = inject(LayoutService);
  readonly sessionStore = inject(SessionStore);
  readonly menuService = inject(MenuService);
  readonly roleManagementService = inject(RoleManagementService);
  private readonly router = inject(Router);
  private readonly translationService = inject(TranslationService);

  readonly isSidebarOpen = computed(() => this.layoutService.sidebarOpen());
  readonly isMobileOpen = computed(() => this.layoutService.mobileSidebarOpen());

  // Search query signal
  readonly searchQuery = signal<string>('');

  // Canonical menu groups signal from MenuService
  readonly menuGroups = this.menuService.menuGroups;

  // Loading state from MenuService
  readonly loading = this.menuService.loading;

  /**
   * Filtered navigation groups based on real-time search query and user permissions.
   * Recursively filters through any level of nested menu trees.
   */
  readonly filteredMenuGroups = computed(() => {
    const rawGroups = this.menuGroups();
    const query = this.searchQuery().trim().toLowerCase();

    return rawGroups
      .map((group) => {
        const visibleItems = group.items
          .map((item) => this.filterMenuItem(item, query))
          .filter((item): item is NavigationMenuItem => item !== null);

        return {
          ...group,
          items: visibleItems,
        };
      })
      .filter((group) => group.items.length > 0);
  });

  private filterMenuItem(item: NavigationMenuItem, query: string): NavigationMenuItem | null {
    if (!this.isItemPermitted(item)) return null;

    if (item.items && item.items.length > 0) {
      const filteredChildren = item.items
        .map((child) => this.filterMenuItem(child, query))
        .filter((child): child is NavigationMenuItem => child !== null);

      if (filteredChildren.length > 0) {
        return {
          ...item,
          expanded: query ? true : item.expanded,
          items: filteredChildren,
        };
      }

      if (query) {
        const label = this.translationService.translate(item.labelKey).toLowerCase();
        const key = item.labelKey.toLowerCase();
        const id = item.id.toLowerCase();
        if (label.includes(query) || key.includes(query) || id.includes(query)) {
          return {
            ...item,
            expanded: true,
          };
        }
      }

      return null;
    }

    // Leaf node: TMS rule: Must have a valid routerLink to be rendered
    if (!item.routerLink) {
      return null;
    }

    if (!query) return item;

    const label = this.translationService.translate(item.labelKey).toLowerCase();
    const key = item.labelKey.toLowerCase();
    const id = item.id.toLowerCase();
    return label.includes(query) || key.includes(query) || id.includes(query) ? item : null;
  }

  /**
   * Determines whether an item or any of its descendants matches the current active route.
   */
  isItemActive(item: NavigationMenuItem): boolean {
    if (item.routerLink) {
      const targetUrl = Array.isArray(item.routerLink) ? item.routerLink.join('/') : item.routerLink;
      if (this.router.url === targetUrl) {
        return true;
      }
      if (targetUrl !== '/dashboard' && targetUrl !== '/' && this.router.url.startsWith(targetUrl)) {
        return true;
      }
    }
    if (item.items && item.items.length > 0) {
      return item.items.some((child) => this.isItemActive(child));
    }
    return false;
  }

  private isItemPermitted(item: NavigationMenuItem): boolean {
    if (!item.permission && !item.role) {
      return true;
    }

    const user = this.sessionStore.user();
    const activeRole = this.sessionStore.activeRole();

    // Explicit boolean privileges (never substring checks)
    const isPrivileged =
      user?.isSuperAdmin === true ||
      user?.isAdmin === true ||
      user?.role === 'ADMIN' ||
      user?.role === 'SUPER_ADMIN' ||
      activeRole?.code === 'ADMIN' ||
      activeRole?.code === 'SUPER_ADMIN';

    if (isPrivileged) {
      return true;
    }

    if (item.permission) {
      // Check component access in RoleManagementService first
      if (this.roleManagementService.hasComponentAccess(undefined, item.permission)) {
        return true;
      }
      // Check SessionStore permissions
      if (this.sessionStore.hasPermission(item.permission)) {
        return true;
      }
      return false;
    }

    if (item.role) {
      const hasRole =
        user?.role === item.role || (Array.isArray(user?.roles) ? user.roles.includes(item.role) : false);
      if (!hasRole) {
        return false;
      }
    }

    return true;
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  onSearchIconClick(): void {
    if (!this.isSidebarOpen()) {
      this.layoutService.openSidebar();
    }
  }

  toggleSubmenu(item: NavigationMenuItem): void {
    this.menuService.toggleSubmenu(item.id);
  }

  onItemClick(_item: NavigationMenuItem): void {
    this.layoutService.closeMobileSidebar();
  }

  onBackdropClick(): void {
    this.layoutService.closeMobileSidebar();
  }
}
