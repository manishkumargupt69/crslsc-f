import { effect, inject, Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { RoleComponentItem, RoleManagementService } from '@/core/services/role-management.service';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { NavigationMenuGroup, NavigationMenuItem } from './layout.models';

/**
 * Standard known safe application route prefixes derived from ROUTE_ENDPOINTS.
 * Used to validate backend-provided route links before rendering navigable nodes.
 */
const KNOWN_SAFE_ROUTE_PREFIXES: string[] = [
  '/dashboard',
  '/masters',
  '/masterdata',
  '/master',
  '/settings',
  '/inventory',
  '/fleet',
  '/ticket',
  '/hub',
  '/account',
  '/profile',
  '/auth',
  '/system-utilities',
  '/utilities',
];

/**
 * Mapping table from common backend component/module names to multilingual translation keys.
 */
const COMPONENT_LABEL_KEY_MAP: Record<string, string> = {
  dashboard: 'navbar.dashboard',
  'master data': 'navbar.masterData',
  masterdata: 'navbar.masterData',
  masters: 'navbar.masterData',
  'global master': 'navbar.global',
  'global masters': 'navbar.global',
  global: 'navbar.global',
  'geo master': 'navbar.geo',
  'geo masters': 'navbar.geo',
  geographic: 'navbar.geo',
  geo: 'navbar.geo',
  'quick code': 'navbar.quickCodes',
  'quick codes': 'navbar.quickCodes',
  quickcodes: 'navbar.quickCodes',
  'quick-codes': 'navbar.quickCodes',
  'client master': 'navbar.clientMaster',
  client: 'navbar.clientMaster',
  clients: 'navbar.clientMaster',
  'user master': 'navbar.userMaster',
  user: 'navbar.userMaster',
  users: 'navbar.userMaster',
  'employee master': 'navbar.employeeMaster',
  employee: 'navbar.employeeMaster',
  'role master': 'navbar.roleMaster',
  role: 'navbar.roleMaster',
  roles: 'navbar.roleMaster',
  'menu master': 'navbar.menuMaster',
  'menu-master': 'navbar.menuMaster',
  'role menu mapping': 'navbar.roleMenuMapping',
  'role-menu-mapping': 'navbar.roleMenuMapping',
  'company master': 'navbar.companyMaster',
  company: 'navbar.companyMaster',
  'branch master': 'navbar.branchMaster',
  branch: 'navbar.branchMaster',
  'country master': 'navbar.countryMaster',
  country: 'navbar.countryMaster',
  'state master': 'navbar.stateMaster',
  state: 'navbar.stateMaster',
  'city master': 'navbar.cityMaster',
  city: 'navbar.cityMaster',
  'zone master': 'navbar.zoneMaster',
  zone: 'navbar.zoneMaster',
  'sub zone master': 'navbar.subZoneMaster',
  'sub-zone': 'navbar.subZoneMaster',
  subzone: 'navbar.subZoneMaster',
  'region master': 'navbar.regionMaster',
  region: 'navbar.regionMaster',
  'suburb master': 'navbar.suburbMaster',
  suburb: 'navbar.suburbMaster',
  'postal code master': 'navbar.postalCodeMaster',
  'postal-code': 'navbar.postalCodeMaster',
  postalcode: 'navbar.postalCodeMaster',
  'stock status': 'navbar.stockStatus',
  'stock-status': 'navbar.stockStatus',
  'inventory status': 'navbar.inventoryStatus',
  'inventory-status': 'navbar.inventoryStatus',
  'api module': 'navbar.apiModule',
  'api-module': 'navbar.apiModule',
  'main parameter': 'navbar.mainParameter',
  'main-parameter': 'navbar.mainParameter',
  parameters: 'navbar.mainParameter',
  'doctype category': 'navbar.doctypeCategory',
  'doctype-category': 'navbar.doctypeCategory',
  'document types': 'navbar.documentTypes',
  'document-types': 'navbar.documentTypes',
  department: 'navbar.departmentMaster',
  designation: 'navbar.designationMaster',
  currency: 'navbar.currencyMaster',
  'cost center': 'navbar.costCenter',
  'cost-center': 'navbar.costCenter',
  'system config': 'navbar.systemConfig',
  'system configuration': 'navbar.systemConfig',
};

/**
 * Fallback route mapping for canonical masters to ensure core forms remain navigable
 * if backend component records have omitted or non-prefixed routeLink values.
 */
const CANONICAL_MASTER_ROUTES: Record<string, string> = {
  dashboard: ROUTE_ENDPOINTS.MAIN.DASHBOARD,
  'quick code': ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.LIST,
  'quick codes': ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.LIST,
  quickcodes: ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.LIST,
  'quick-codes': ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.LIST,
  company: ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
  'company master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST,
  branch: ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
  'branch master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST,
  roles: ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.LIST,
  'role master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.LIST,
  'menu master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.LIST,
  'menu-master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.MENU_MASTER.LIST,
  'role menu mapping': ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLE_MENU_MAPPING.LIST,
  'role-menu-mapping': ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLE_MENU_MAPPING.LIST,
  department: ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.LIST,
  departments: ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.LIST,
  clients: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
  'client master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
  employee: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
  'employee master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
  'cost center': ROUTE_ENDPOINTS.MASTERS.GLOBAL.COST_CENTERS.LIST,
  'cost centers': ROUTE_ENDPOINTS.MASTERS.GLOBAL.COST_CENTERS.LIST,
  'financial year': ROUTE_ENDPOINTS.MASTERS.GLOBAL.FINANCIAL_YEARS.LIST,
  'financial years': ROUTE_ENDPOINTS.MASTERS.GLOBAL.FINANCIAL_YEARS.LIST,
  'document type': ROUTE_ENDPOINTS.MASTERS.GLOBAL.DOCUMENT_TYPES.LIST,
  'document types': ROUTE_ENDPOINTS.MASTERS.GLOBAL.DOCUMENT_TYPES.LIST,
  'doctype category': ROUTE_ENDPOINTS.MASTERS.GLOBAL.DOCTYPE_CATEGORY.LIST,
  'doctype-category': ROUTE_ENDPOINTS.MASTERS.GLOBAL.DOCTYPE_CATEGORY.LIST,
  'inventory status': ROUTE_ENDPOINTS.MASTERS.GLOBAL.INVENTORY_STATUSES.LIST,
  'inventory statuses': ROUTE_ENDPOINTS.MASTERS.GLOBAL.INVENTORY_STATUSES.LIST,
  'stock status': ROUTE_ENDPOINTS.MASTERS.GLOBAL.STOCK_STATUSES.LIST,
  'stock statuses': ROUTE_ENDPOINTS.MASTERS.GLOBAL.STOCK_STATUSES.LIST,
  'movement type': ROUTE_ENDPOINTS.MASTERS.GLOBAL.MOVEMENT_TYPES.LIST,
  'movement types': ROUTE_ENDPOINTS.MASTERS.GLOBAL.MOVEMENT_TYPES.LIST,
  reasons: ROUTE_ENDPOINTS.MASTERS.GLOBAL.REASONS.LIST,
  reason: ROUTE_ENDPOINTS.MASTERS.GLOBAL.REASONS.LIST,
  'api module': ROUTE_ENDPOINTS.MASTERS.GLOBAL.API_MODULE.LIST,
  'api-module': ROUTE_ENDPOINTS.MASTERS.GLOBAL.API_MODULE.LIST,
  country: ROUTE_ENDPOINTS.MASTERS.GEO.COUNTRY.LIST,
  'country master': ROUTE_ENDPOINTS.MASTERS.GEO.COUNTRY.LIST,
  state: ROUTE_ENDPOINTS.MASTERS.GEO.STATE.LIST,
  'state master': ROUTE_ENDPOINTS.MASTERS.GEO.STATE.LIST,
  city: ROUTE_ENDPOINTS.MASTERS.GEO.CITY.LIST,
  'city master': ROUTE_ENDPOINTS.MASTERS.GEO.CITY.LIST,
  zone: ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.LIST,
  'zone master': ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.LIST,
  'sub zone': ROUTE_ENDPOINTS.MASTERS.GEO.SUB_ZONE.LIST,
  'sub zone master': ROUTE_ENDPOINTS.MASTERS.GEO.SUB_ZONE.LIST,
  subzone: ROUTE_ENDPOINTS.MASTERS.GEO.SUB_ZONE.LIST,
  region: ROUTE_ENDPOINTS.MASTERS.GEO.REGION.LIST,
  'region master': ROUTE_ENDPOINTS.MASTERS.GEO.REGION.LIST,
  suburb: ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.LIST,
  'suburb master': ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.LIST,
  'postal code': ROUTE_ENDPOINTS.MASTERS.GEO.POSTAL_CODE.LIST,
  'postal code master': ROUTE_ENDPOINTS.MASTERS.GEO.POSTAL_CODE.LIST,
  'postal-code': ROUTE_ENDPOINTS.MASTERS.GEO.POSTAL_CODE.LIST,
  'postal-code master': ROUTE_ENDPOINTS.MASTERS.GEO.POSTAL_CODE.LIST,
  postalcode: ROUTE_ENDPOINTS.MASTERS.GEO.POSTAL_CODE.LIST,
  users: ROUTE_ENDPOINTS.MASTERS.GLOBAL.USERS.LIST,
  'user master': ROUTE_ENDPOINTS.MASTERS.GLOBAL.USERS.LIST,
  'system config': '/masters/config/master-configs',
  'system configuration': '/masters/config/master-configs',
  'main parameter': '/masters/config/master-configs',
  'main-parameter': '/masters/config/master-configs',
};

/**
 * Normalizes and validates routeLink strings against application safe prefixes.
 * Returns the normalized route string (e.g. '/masters/global/quick-codes') if valid, or null if invalid.
 */
export function validateSafeRoute(rawRoute?: string | string[] | null): string | null {
  if (!rawRoute) return null;

  const routeStr = Array.isArray(rawRoute) ? rawRoute.join('/') : String(rawRoute);
  const trimmed = routeStr.trim();
  if (!trimmed) return null;

  // Disallow protocols and suspicious patterns
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('//')
  ) {
    return null;
  }

  // Ensure leading slash
  const normalized = lower.startsWith('/') ? lower : '/' + lower;

  // Check if starts with one of the known safe prefixes
  const isSafe = KNOWN_SAFE_ROUTE_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(prefix + '/'));
  return isSafe ? normalized : null;
}

/**
 * MenuService: Role- and Backend-Driven Navigation Service.
 * Matches TMS frontend architecture:
 * - Authoritative menu is built strictly from the currently selected role's backend data (`roleComponent`).
 * - Shows only menu items permitted for the active role.
 * - Dynamic route validation prevents exposing arbitrary unrouted leaf nodes.
 * - Updates visible labels reactively on language changes without altering permission identities.
 * - Manages loading and empty states cleanly.
 */
@Injectable({
  providedIn: 'root',
})
export class MenuService {
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly translationService = inject(TranslationService);

  private readonly _menuGroups = signal<NavigationMenuGroup[]>([]);
  private readonly _loading = signal<boolean>(false);
  private readonly _translationMap = signal<Map<string, string>>(new Map());

  /** Read-only signal of visible, permitted navigation menu groups. */
  readonly menuGroups = this._menuGroups.asReadonly();

  /** Loading state while role/menu data is being resolved. */
  readonly loading = this._loading.asReadonly();

  constructor() {
    // Automatically rebuild menu whenever active role changes or translations update
    effect(() => {
      const activeRole = this.roleManagementService.currentRoleObject();
      const _appliedVersion = this.translationService.languageAppliedVersion();
      const _currentLang = this.translationService.languageCode();

      this.buildMenuFromActiveRole(activeRole?.roleComponent ?? []);
    });
  }

  /**
   * Builds the navigation tree from the selected role's backend component hierarchy.
   * If roleComponents is empty, resets menuGroups to [] and sets loading to false.
   */
  buildMenuFromActiveRole(components: RoleComponentItem[]): void {
    if (!components || components.length === 0) {
      this._menuGroups.set([]);
      this._loading.set(false);
      return;
    }

    this._loading.set(true);

    try {
      const groups = this.transformRoleComponentsToMenuGroups(components);
      this._menuGroups.set(groups);
    } finally {
      this._loading.set(false);
    }
  }

  /**
   * Clears the menu tree on logout or user session reset.
   */
  clearMenu(): void {
    this._menuGroups.set([]);
    this._translationMap.set(new Map());
    this._loading.set(false);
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

  /**
   * Applies remote translated menu items returned from auth/change-language,
   * updating visible labels without touching permission-authoritative role components.
   */
  applyTranslatedMenu(translatedMenu: unknown[]): void {
    if (!Array.isArray(translatedMenu) || translatedMenu.length === 0) return;

    const map = new Map<string, string>();
    const indexItems = (list: unknown[]) => {
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Record<string, unknown>;
        const title = (item['componentName'] || item['title'] || item['name']) as string;
        if (title) {
          if (item['moduleName']) {
            map.set(String(item['moduleName']).trim().toLowerCase(), title);
          }
          if (item['routeLink']) {
            const cleanRoute = String(item['routeLink']).replace(/^\/+/, '').trim().toLowerCase();
            map.set(cleanRoute, title);
            map.set('/' + cleanRoute, title);
          }
          if (item['id']) {
            map.set(String(item['id']).trim().toLowerCase(), title);
          }
        }
        if (Array.isArray(item['children'])) {
          indexItems(item['children']);
        }
      }
    };
    indexItems(translatedMenu);
    this._translationMap.set(map);

    // Re-apply translated labels to existing menu groups
    this.updateLabelsWithTranslationMap(map);
  }

  /**
   * Sets custom menu groups directly (e.g., in unit tests).
   */
  setMenuGroups(groups: NavigationMenuGroup[]): void {
    this._menuGroups.set(groups);
  }

  /**
   * Resets menu state (used on language reset to English).
   */
  resetToDefaultMenu(): void {
    this._translationMap.set(new Map());
    const activeRole = this.roleManagementService.currentRoleObject();
    this.buildMenuFromActiveRole(activeRole?.roleComponent ?? []);
  }

  /**
   * Backwards-compatibility helper returning an Observable of current menu groups.
   */
  loadMenus(_forceRefresh = false): Observable<NavigationMenuGroup[]> {
    return of(this._menuGroups());
  }

  /**
   * Backwards-compatibility helper returning an Observable of current menu groups.
   */
  getNavigationMenu(): Observable<NavigationMenuGroup[]> {
    return of(this._menuGroups());
  }

  // ── Transformation & Validation Pipeline ──────────────────────────────────────

  private transformRoleComponentsToMenuGroups(components: RoleComponentItem[]): NavigationMenuGroup[] {
    const translationMap = this._translationMap();

    // Map each top-level component into a NavigationMenuItem
    const topLevelItems: NavigationMenuItem[] = [];

    for (const comp of components) {
      const item = this.mapComponentToMenuItem(comp, translationMap);
      if (item) {
        topLevelItems.push(item);
      }
    }

    if (topLevelItems.length === 0) {
      return [];
    }

    // Wrap items in a standard 'main' group or group by module if applicable
    return [
      {
        groupKey: 'main',
        items: topLevelItems,
      },
    ];
  }

  private mapComponentToMenuItem(
    comp: RoleComponentItem,
    translationMap: Map<string, string>,
  ): NavigationMenuItem | null {
    // 1. Recursively process children first
    let children: NavigationMenuItem[] | undefined;
    if (Array.isArray(comp.children) && comp.children.length > 0) {
      const processedChildren = comp.children
        .map((child) => this.mapComponentToMenuItem(child, translationMap))
        .filter((child): child is NavigationMenuItem => child !== null);

      if (processedChildren.length > 0) {
        children = processedChildren;
      }
    }

    const isLeaf = !children || children.length === 0;
    const isSuperAdmin = this.roleManagementService.isSuperAdmin();

    // 2. Permission and visibility check:
    // Containers are visible if they contain permitted children or user is Super Admin.
    // Leaf nodes require explicit read access (or Super Admin).
    if (isLeaf) {
      if (comp.hasAccess === false && !isSuperAdmin) {
        return null;
      }
      const perms = this.roleManagementService.getPermissionsForComponent(comp.moduleName, comp.componentName);
      const hasRead = perms.read || comp.hasAccess === true || isSuperAdmin;
      if (!hasRead) {
        return null;
      }
    } else {
      // Container node: must have at least one permitted child
      if (!children || children.length === 0) {
        return null;
      }
    }

    // 3. Leaf item route resolution: prioritize canonical application routes
    let validatedRoute: string | null = null;
    if (isLeaf) {
      const rawNameForRoute = comp.componentName || (comp as any)['name'] || (comp as any)['title'] || '';
      const normKeyForRoute = String(rawNameForRoute).trim().toLowerCase();

      if (CANONICAL_MASTER_ROUTES[normKeyForRoute]) {
        validatedRoute = CANONICAL_MASTER_ROUTES[normKeyForRoute];
      } else {
        const rawRoute =
          comp.routeLink ??
          (comp as any)['route'] ??
          (comp as any)['path'] ??
          (comp as any)['url'] ??
          (comp as any)['route_link'];
        validatedRoute = validateSafeRoute(rawRoute);
      }

      if (!validatedRoute) {
        // Leaf node with no valid route cannot be clicked
        return null;
      }
    }

    // 4. Resolve label key and translated label
    const rawName = comp.componentName || comp['name'] || comp['title'] || comp.moduleName || 'Item';
    const normKey = String(rawName).trim().toLowerCase();
    const labelKey = COMPONENT_LABEL_KEY_MAP[normKey] || `navbar.${normKey.replace(/[\s-_]/g, '')}`;

    // Resolve display label: check remote translation map -> translationService -> rawName
    let label = translationMap.get(normKey) || (validatedRoute ? translationMap.get(validatedRoute) : undefined);
    if (!label) {
      const translated = this.translationService.translate(labelKey);
      label = translated && translated !== labelKey ? translated : String(rawName);
    }

    // 5. Construct typed NavigationMenuItem
    const menuItem: NavigationMenuItem = {
      id: String(comp.id || normKey || 'menu-item'),
      labelKey,
      label,
      icon: comp.icon || (isLeaf ? 'pi pi-angle-right' : 'pi pi-folder'),
      routerLink: isLeaf ? validatedRoute! : undefined,
      permission: comp.componentName || comp.moduleName,
      items: children,
      expanded: false,
    };

    return menuItem;
  }

  private updateLabelsWithTranslationMap(map: Map<string, string>): void {
    const updateGroupItems = (items: NavigationMenuItem[]): NavigationMenuItem[] => {
      return items.map((item) => {
        let label = item.label;
        const routerStr = Array.isArray(item.routerLink) ? item.routerLink.join('/') : item.routerLink || '';
        const routerKey = routerStr ? routerStr.replace(/^\/+/, '').toLowerCase() : '';

        if (routerKey && map.has(routerKey)) {
          label = map.get(routerKey);
        } else if (routerStr && map.has(routerStr.toLowerCase())) {
          label = map.get(routerStr.toLowerCase());
        } else if (item.id && map.has(item.id.toLowerCase())) {
          label = map.get(item.id.toLowerCase());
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
}
