import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionStore } from '@/core/session';
import { TranslationService } from '@/core/i18n';
import { RoleManagementService } from '@/core/services/role-management.service';
import { MenuService, validateSafeRoute } from './menu.service';

describe('MenuService', () => {
  let menuService: MenuService;
  let roleManagementService: RoleManagementService;
  let translationService: TranslationService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        MenuService,
        RoleManagementService,
        SessionStore,
        TranslationService,
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    menuService = TestBed.inject(MenuService);
    roleManagementService = TestBed.inject(RoleManagementService);
    translationService = TestBed.inject(TranslationService);
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should be initialized with an empty menu by default (no hardcoded static menu)', () => {
    expect(menuService.menuGroups()).toEqual([]);
    expect(menuService.loading()).toBe(false);
  });

  it('should validate routes and reject unsafe or invalid paths', () => {
    expect(validateSafeRoute('/masters/global/quick-codes')).toBe('/masters/global/quick-codes');
    expect(validateSafeRoute('masters/global/quick-codes')).toBe('/masters/global/quick-codes');
    expect(validateSafeRoute('/dashboard')).toBe('/dashboard');

    // Unsafe or external links
    expect(validateSafeRoute('javascript:alert(1)')).toBeNull();
    expect(validateSafeRoute('http://evil.com')).toBeNull();
    expect(validateSafeRoute('https://evil.com')).toBeNull();
    expect(validateSafeRoute('//evil.com')).toBeNull();
    expect(validateSafeRoute('')).toBeNull();
    expect(validateSafeRoute(null)).toBeNull();
  });

  it('should build menu strictly from active role components', () => {
    const roleComponents = [
      {
        id: 101,
        componentName: 'Quick Code Master',
        moduleName: 'Global Master',
        routeLink: '/masters/global/quick-codes',
        hasAccess: true,
        assignedActions: ['VIEW'],
      },
    ];

    roleManagementService.setUserRoles([
      {
        roleId: 'role-1',
        roleName: 'Operator',
        roleComponent: roleComponents,
      },
    ]);

    TestBed.flushEffects();

    const groups = menuService.menuGroups();
    expect(groups.length).toBe(1);
    expect(groups[0].items.length).toBe(1);
    expect(groups[0].items[0].id).toBe('101');
    expect(groups[0].items[0].routerLink).toBe('/masters/global/quick-codes');
    expect(groups[0].items[0].permission).toBe('Quick Code Master');
  });

  it('should filter out unpermitted items and invalid-route leaf items', () => {
    const roleComponents = [
      {
        id: 1,
        componentName: 'Allowed Item',
        moduleName: 'Global',
        routeLink: '/masters/global/company',
        hasAccess: true,
      },
      {
        id: 2,
        componentName: 'Denied Item',
        moduleName: 'Global',
        routeLink: '/masters/global/branch',
        hasAccess: false,
      },
      {
        id: 3,
        componentName: 'Un-routed Leaf Item',
        moduleName: 'Global',
        routeLink: '', // No valid route for leaf
        hasAccess: true,
      },
    ];

    menuService.buildMenuFromActiveRole(roleComponents);

    const groups = menuService.menuGroups();
    expect(groups.length).toBe(1);
    // Only item 1 should be included
    expect(groups[0].items.length).toBe(1);
    expect(groups[0].items[0].id).toBe('1');
  });

  it('should omit parent containers if all their children are unpermitted', () => {
    const roleComponents = [
      {
        id: 10,
        componentName: 'Empty Container',
        moduleName: 'Global',
        hasAccess: true,
        children: [
          {
            id: 11,
            componentName: 'Denied Child',
            moduleName: 'Global',
            routeLink: '/masters/global/branch',
            hasAccess: false,
          },
        ],
      },
    ];

    menuService.buildMenuFromActiveRole(roleComponents);
    expect(menuService.menuGroups()).toEqual([]);
  });

  it('should replace menu completely when switching roles without retaining stale items', () => {
    // Role 1 has Quick Codes
    const role1 = {
      roleId: 'r-1',
      roleName: 'Role 1',
      roleComponent: [
        {
          id: 1,
          componentName: 'Quick Code',
          moduleName: 'Global',
          routeLink: '/masters/global/quick-codes',
          hasAccess: true,
        },
      ],
    };

    // Role 2 has Branch
    const role2 = {
      roleId: 'r-2',
      roleName: 'Role 2',
      roleComponent: [
        {
          id: 2,
          componentName: 'Branch',
          moduleName: 'Global',
          routeLink: '/masters/global/branch',
          hasAccess: true,
        },
      ],
    };

    roleManagementService.setUserRoles([role1, role2], 'r-1');
    TestBed.flushEffects();

    expect(menuService.menuGroups()[0].items[0].id).toBe('1');

    // Switch to role 2
    roleManagementService.switchRole('r-2');
    TestBed.flushEffects();

    const currentItems = menuService.menuGroups()[0].items;
    expect(currentItems.length).toBe(1);
    expect(currentItems[0].id).toBe('2');
    expect(currentItems.find((i) => i.id === '1')).toBeUndefined();
  });

  it('should update display labels on applyTranslatedMenu without modifying permission identifiers', () => {
    const roleComponents = [
      {
        id: 100,
        componentName: 'Quick Code Master',
        moduleName: 'Global Master',
        routeLink: '/masters/global/quick-codes',
        hasAccess: true,
      },
    ];

    menuService.buildMenuFromActiveRole(roleComponents);
    const initialItem = menuService.menuGroups()[0].items[0];
    expect(initialItem.permission).toBe('Quick Code Master');

    // Apply backend translated menu
    menuService.applyTranslatedMenu([
      {
        id: 100,
        componentName: 'त्वरित कोड मास्टर',
        routeLink: '/masters/global/quick-codes',
      },
    ]);

    const updatedItem = menuService.menuGroups()[0].items[0];
    expect(updatedItem.label).toBe('त्वरित कोड मास्टर');
    // Permission and ID remain stable
    expect(updatedItem.permission).toBe('Quick Code Master');
    expect(updatedItem.id).toBe('100');
  });

  it('should clear menu on clearMenu', () => {
    menuService.buildMenuFromActiveRole([
      {
        id: 1,
        componentName: 'Dashboard',
        routeLink: '/dashboard',
        hasAccess: true,
      },
    ]);

    expect(menuService.menuGroups().length).toBeGreaterThan(0);
    menuService.clearMenu();
    expect(menuService.menuGroups()).toEqual([]);
  });

  it('should safely handle empty or malformed inputs without throwing', () => {
    expect(() => menuService.buildMenuFromActiveRole([])).not.toThrow();
    expect(menuService.menuGroups()).toEqual([]);

    expect(() => menuService.applyTranslatedMenu([])).not.toThrow();
    expect(() => menuService.applyTranslatedMenu(null as any)).not.toThrow();
  });
});
