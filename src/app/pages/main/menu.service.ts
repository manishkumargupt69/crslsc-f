import { Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { NavigationMenuGroup, NavigationMenuItem } from './layout.models';

/**
 * Authoritative Canonical Navigation Menu Groups for CSRLSC.
 * Strictly adheres to docs/architecture-and-folder-structure.md and AGENTS.md:
 * - 16 Global & Admin Master Forms
 * - 8 Geo Master Forms
 * - Dashboard
 * - Zero hardcoded route strings (all reference ROUTE_ENDPOINTS)
 */
export const DEFAULT_NAVIGATION_MENU_GROUPS: NavigationMenuGroup[] = [
  {
    groupKey: 'main',
    items: [
      {
        id: 'face',
        labelKey: 'navbar.face',
        icon: 'pi pi-cog',
        items: [],
      },
      {
        id: 'ai-module',
        labelKey: 'navbar.aiModule',
        icon: 'pi pi-bolt',
        items: [],
      },
      {
        id: 'my-actionable',
        labelKey: 'navbar.myActionable',
        icon: 'pi pi-bolt',
        items: [],
      },
      {
        id: 'dashboard',
        labelKey: 'navbar.dashboard',
        icon: 'pi pi-cog',
        routerLink: ROUTE_ENDPOINTS.MAIN.DASHBOARD,
      },
      {
        id: 'master-data',
        labelKey: 'navbar.masterData',
        icon: 'pi pi-database',
        expanded: true,
        items: [
          {
            id: 'global-master',
            labelKey: 'navbar.global',
            icon: 'pi pi-key',
            expanded: true,
            items: [
              {
                id: 'quick-codes',
                labelKey: 'navbar.quickCodes',
                icon: 'pi pi-code',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.LIST,
              },
              {
                id: 'clients',
                labelKey: 'navbar.clientMaster',
                icon: 'pi pi-code',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
              },
              {
                id: 'users',
                labelKey: 'navbar.userMaster',
                icon: 'pi pi-id-card',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.USERS.LIST,
              },
              {
                id: 'employee',
                labelKey: 'navbar.employeeMaster',
                icon: 'pi pi-users',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
              },
              {
                id: 'roles',
                labelKey: 'navbar.roleMaster',
                icon: 'pi pi-lock',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.LIST,
              },
              {
                id: 'menu-master',
                labelKey: 'navbar.menuMaster',
                icon: 'pi pi-bars',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.LIST,
              },
              {
                id: 'role-menu-mapping',
                labelKey: 'navbar.roleMenuMapping',
                icon: 'pi pi-link',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLE_MENU_MAPPING.LIST,
              },
              {
                id: 'stock-status',
                labelKey: 'navbar.stockStatus',
                icon: 'pi pi-box',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.STOCK_STATUSES.LIST,
              },
              {
                id: 'inventory-status',
                labelKey: 'navbar.inventoryStatus',
                icon: 'pi pi-box',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.INVENTORY_STATUSES.LIST,
              },
              {
                id: 'api-module-sub',
                labelKey: 'navbar.apiModule',
                icon: 'pi pi-list',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.API_MODULE.LIST,
              },
              {
                id: 'company',
                labelKey: 'navbar.companyMaster',
                icon: 'pi pi-building',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
              },
              {
                id: 'branches',
                labelKey: 'navbar.branches',
                icon: 'pi pi-sitemap',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
              },
              {
                id: 'department',
                labelKey: 'navbar.departmentMaster',
                icon: 'pi pi-briefcase',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.LIST,
              },
              {
                id: 'cost-center',
                labelKey: 'navbar.costCenter',
                icon: 'pi pi-dollar',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COST_CENTERS.LIST,
              },
              {
                id: 'movement-type',
                labelKey: 'navbar.movementType',
                icon: 'pi pi-arrows-alt',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.MOVEMENT_TYPES.LIST,
              },
              {
                id: 'financial-year',
                labelKey: 'navbar.financialYear',
                icon: 'pi pi-calendar',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.FINANCIAL_YEARS.LIST,
              },
              {
                id: 'reasons',
                labelKey: 'navbar.reasons',
                icon: 'pi pi-question-circle',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.REASONS.LIST,
              },
              {
                id: 'doc-types',
                labelKey: 'navbar.docTypeCategory',
                icon: 'pi pi-file',
                routerLink: ROUTE_ENDPOINTS.MASTERS.GLOBAL.DOCTYPE_CATEGORY.LIST,
              },
            ],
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
                    icon: 'pi pi-globe',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.COUNTRY.LIST,
                  },
                  {
                    id: 'state',
                    labelKey: 'navbar.state',
                    icon: 'pi pi-map-marker',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.STATE.LIST,
                  },
                  {
                    id: 'city',
                    labelKey: 'navbar.city',
                    icon: 'pi pi-building',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.CITY.LIST,
                  },
                  {
                    id: 'postal-code',
                    labelKey: 'navbar.postalCode',
                    icon: 'pi pi-envelope',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.POSTAL_CODE.LIST,
                  },
                  {
                    id: 'suburb',
                    labelKey: 'navbar.suburb',
                    icon: 'pi pi-home',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.LIST,
                  },
                  {
                    id: 'region',
                    labelKey: 'navbar.region',
                    icon: 'pi pi-globe',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.REGION.LIST,
                  },
                  {
                    id: 'zone',
                    labelKey: 'navbar.zone',
                    icon: 'pi pi-compass',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.LIST,
                  },
                  {
                    id: 'sub-zone',
                    labelKey: 'navbar.subZone',
                    icon: 'pi pi-compass',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.SUB_ZONE.LIST,
                  },
                  {
                    id: 'port',
                    labelKey: 'navbar.port',
                    icon: 'pi pi-flag',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.PORT.LIST,
                  },
                  {
                    id: 'terminal',
                    labelKey: 'navbar.terminal',
                    icon: 'pi pi-server',
                    routerLink: ROUTE_ENDPOINTS.MASTERS.GEO.TERMINAL.LIST,
                  },
                ],
              },
          {
            id: 'admin',
            labelKey: 'navbar.admin',
            icon: 'pi pi-user',
            expanded: false,
            items: [],
          },
          {
            id: 'ticket',
            labelKey: 'navbar.ticket',
            icon: 'pi pi-list',
            items: [],
          },
          {
            id: 'fleet',
            labelKey: 'navbar.fleet',
            icon: 'pi pi-truck',
            items: [],
          },
          {
            id: 'master-operations',
            labelKey: 'navbar.operations',
            icon: 'pi pi-cog',
            items: [],
          },
          {
            id: 'finance',
            labelKey: 'navbar.finance',
            icon: 'pi pi-wallet',
            items: [],
          },
          {
            id: 'credit-control',
            labelKey: 'navbar.creditControl',
            icon: 'pi pi-credit-card',
            items: [],
          },
          {
            id: 'master-fleet-maintenance',
            labelKey: 'navbar.fleetMaintenance',
            icon: 'pi pi-cog',
            items: [],
          },
          {
            id: 'inventory',
            labelKey: 'navbar.inventory',
            icon: 'pi pi-box',
            items: [],
          },
          {
            id: 'master-hub',
            labelKey: 'navbar.hub',
            icon: 'pi pi-sitemap',
            items: [],
          },
          {
            id: 'accounts',
            labelKey: 'navbar.accounts',
            icon: 'pi pi-wallet',
            items: [],
          },
        ],
      },
      {
        id: 'operations-root',
        labelKey: 'navbar.operations',
        icon: 'pi pi-user',
        items: [],
      },
      {
        id: 'procurement',
        labelKey: 'navbar.procurement',
        icon: 'pi pi-user',
        items: [],
      },
      {
        id: 'fleet-operations',
        labelKey: 'navbar.fleetOperations',
        icon: 'pi pi-list',
        items: [],
      },
      {
        id: 'order-management',
        labelKey: 'navbar.orderManagement',
        icon: 'pi pi-id-card',
        items: [],
      },
      {
        id: 'hub-root',
        labelKey: 'navbar.hub',
        icon: 'pi pi-truck',
        items: [],
      },
      {
        id: 'questionnaire',
        labelKey: 'navbar.questionnaire',
        icon: 'pi pi-question-circle',
        items: [],
      },
      {
        id: 'visibility',
        labelKey: 'navbar.visibility',
        icon: 'pi pi-eye',
        items: [],
      },
      {
        id: 'contract-billing',
        labelKey: 'navbar.contractBilling',
        icon: 'pi pi-list',
        items: [],
      },
      {
        id: 'fleet-maintenance-root',
        labelKey: 'navbar.fleetMaintenance',
        icon: 'pi pi-list',
        items: [],
      },
      {
        id: 'system-utilities',
        labelKey: 'navbar.systemUtilities',
        icon: 'pi pi-wrench',
        expanded: true,
        items: [
          {
            id: 'config-master-util',
            labelKey: 'navbar.configMaster',
            icon: 'pi pi-sliders-h',
            routerLink: ROUTE_ENDPOINTS.MASTERS.CONFIG.MASTER_CONFIGS,
          },
        ],
      },
    ],
  },
];

@Injectable({
  providedIn: 'root',
})
export class MenuService {
  private readonly _menuGroups = signal<NavigationMenuGroup[]>(
    DEFAULT_NAVIGATION_MENU_GROUPS
  );
  readonly menuGroups = this._menuGroups.asReadonly();

  private readonly _loading = signal<boolean>(false);
  readonly loading = this._loading.asReadonly();

  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();

  constructor() {
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem('clsrc_sidebar_menus');
      } catch {
        // Safe to ignore
      }
    }
  }

  loadMenus(_forceRefresh = false): Observable<NavigationMenuGroup[]> {
    return of(this._menuGroups());
  }

  refreshMenus(): void {
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem('clsrc_sidebar_menus');
      } catch {
        // Safe to ignore
      }
    }
    this._menuGroups.set(DEFAULT_NAVIGATION_MENU_GROUPS);
  }

  /**
   * Toggles the submenu expansion state for an item in the menu groups signal.
   */
  toggleSubmenu(itemId: string): void {
    this._menuGroups.update((groups) =>
      groups.map((g) => ({
        ...g,
        items: this.toggleItemInList(g.items, itemId),
      })),
    );
  }

  private toggleItemInList(items: NavigationMenuItem[], targetId: string): NavigationMenuItem[] {
    return items.map((item) => {
      if (item.id === targetId) {
        return { ...item, expanded: !item.expanded };
      }
      if (item.items && item.items.length > 0) {
        return {
          ...item,
          items: this.toggleItemInList(item.items, targetId),
        };
      }
      return item;
    });
  }

  getNavigationMenu(): Observable<NavigationMenuGroup[]> {
    return of(this._menuGroups());
  }

  setMenuGroups(groups: NavigationMenuGroup[]): void {
    this._menuGroups.set(groups);
  }

  resetToDefaultMenu(): void {
    this._menuGroups.set(DEFAULT_NAVIGATION_MENU_GROUPS);
  }

  /**
   * Applies backend-translated menu items returned from auth/change-language,
   * matching reference TMS frontend architecture.
   */
  applyTranslatedMenu(translatedMenu: any[]): void {
    if (!Array.isArray(translatedMenu) || translatedMenu.length === 0) return;

    const translationMap = new Map<string, string>();
    const indexItems = (list: any[]) => {
      for (const item of list) {
        const title = item.componentName || item.title || item.name;
        if (title) {
          if (item.moduleName) {
            translationMap.set(String(item.moduleName).trim().toLowerCase(), title);
          }
          if (item.routeLink) {
            const cleanRoute = String(item.routeLink).replace(/^\/+/, '').trim().toLowerCase();
            translationMap.set(cleanRoute, title);
            translationMap.set('/' + cleanRoute, title);
          }
          if (item.id) {
            translationMap.set(String(item.id).trim().toLowerCase(), title);
          }
        }
        if (item.children && Array.isArray(item.children)) {
          indexItems(item.children);
        }
      }
    };
    indexItems(translatedMenu);

    const updateGroupItems = (items: NavigationMenuItem[]): NavigationMenuItem[] => {
      return items.map((item) => {
        let label = item.label;
        const routerStr = Array.isArray(item.routerLink) ? item.routerLink.join('/') : (item.routerLink || '');
        const routerKey = routerStr ? routerStr.replace(/^\/+/, '').toLowerCase() : '';
        if (routerKey && translationMap.has(routerKey)) {
          label = translationMap.get(routerKey);
        } else if (routerStr && translationMap.has(routerStr.toLowerCase())) {
          label = translationMap.get(routerStr.toLowerCase());
        } else if (item.id && translationMap.has(item.id.toLowerCase())) {
          label = translationMap.get(item.id.toLowerCase());
        }

        return {
          ...item,
          label,
          items: item.items ? updateGroupItems(item.items) : undefined,
        };
      });
    };

    this._menuGroups.update((groups) =>
      groups.map((g) => ({
        ...g,
        items: updateGroupItems(g.items),
      })),
    );
  }
}

