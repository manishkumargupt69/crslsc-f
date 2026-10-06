import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionStore } from '@/core/session';
import { RoleManagementService } from './role-management.service';

describe('RoleManagementService', () => {
  let service: RoleManagementService;
  let sessionStore: SessionStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        RoleManagementService,
        SessionStore,
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    service = TestBed.inject(RoleManagementService);
    sessionStore = TestBed.inject(SessionStore);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should grant full access to explicit isSuperAdmin users', () => {
    sessionStore.setUser({
      id: 'u-1',
      name: 'Super',
      email: 's@test.com',
      isSuperAdmin: true,
    });

    const perms = service.getPermissionsForComponent('DEPARTMENT', 'DEPARTMENT_MASTER');
    expect(perms).toEqual({ read: true, write: true, delete: true });
  });

  it('should grant full access to explicit isAdmin users', () => {
    sessionStore.setUser({
      id: 'u-2',
      name: 'Admin',
      email: 'a@test.com',
      isAdmin: true,
    });

    const perms = service.getPermissionsForComponent('DEPARTMENT', 'DEPARTMENT_MASTER');
    expect(perms).toEqual({ read: true, write: true, delete: true });
  });

  it('should deny full access for misleading role names without explicit privileges', () => {
    sessionStore.setUser({
      id: 'u-3',
      name: 'User',
      email: 'u@test.com',
      role: 'Not Admin',
    });
    sessionStore.setActiveRole({ id: 'r-1', name: 'Not Admin' });
    sessionStore.setPermissions([]);

    const perms = service.getPermissionsForComponent('DEPARTMENT', 'DEPARTMENT_MASTER');
    expect(perms).toEqual({ read: false, write: false, delete: false });
  });

  it('should deny access when permissions list is empty for non-privileged users', () => {
    sessionStore.setUser({
      id: 'u-4',
      name: 'Standard User',
      email: 'u4@test.com',
      role: 'OPERATOR',
    });
    sessionStore.setPermissions([]);

    const perms = service.getPermissionsForComponent('BRANCH', 'BRANCH_MASTER');
    expect(perms).toEqual({ read: false, write: false, delete: false });
  });

  it('should resolve granular component permissions correctly', () => {
    sessionStore.setUser({
      id: 'u-5',
      name: 'Editor',
      email: 'e@test.com',
      role: 'EDITOR',
    });
    sessionStore.setPermissions([
      'DEPARTMENT_VIEW',
      'DEPARTMENT_ADD',
      'DEPARTMENT_EDIT',
    ]);

    const perms = service.getPermissionsForComponent('DEPARTMENT', 'DEPARTMENT_MASTER');
    expect(perms.read).toBe(true);
    expect(perms.write).toBe(true);
    expect(perms.delete).toBe(false); // No DELETE permission
  });

  it('should initialize roles and access control matrix via setUserRoles', () => {
    const rawRoles = [
      {
        roleId: 'role-101',
        roleName: 'Warehouse Manager',
        roleComponent: [
          {
            id: 1,
            componentName: 'Quick Code',
            moduleName: 'Global Master',
            routeLink: '/masters/global/quick-codes',
            hasAccess: true,
            assignedActions: ['VIEW', 'ADD'],
          },
        ],
      },
    ];

    service.setUserRoles(rawRoles, 'role-101');

    expect(service.userRoles().length).toBe(1);
    expect(service.currentRoleObject()?.roleId).toBe('role-101');
    expect(service.hasComponentAccess('Global Master', 'Quick Code')).toBe(true);

    const perms = service.getPermissionsForComponent('Global Master', 'Quick Code');
    expect(perms.read).toBe(true);
    expect(perms.write).toBe(true);
    expect(perms.delete).toBe(false);
  });

  it('should switch role and completely replace permissions without retaining stale entries', () => {
    const initialRoles = [
      {
        roleId: 'role-1',
        roleName: 'Role 1',
        roleComponent: [
          {
            id: 1,
            componentName: 'Quick Code',
            moduleName: 'Global',
            hasAccess: true,
            assignedActions: ['VIEW', 'DELETE'],
          },
        ],
      },
      {
        roleId: 'role-2',
        roleName: 'Role 2',
        roleComponent: [
          {
            id: 2,
            componentName: 'Branch',
            moduleName: 'Global',
            hasAccess: true,
            assignedActions: ['VIEW'],
          },
        ],
      },
    ];

    service.setUserRoles(initialRoles, 'role-1');
    expect(service.getPermissionsForComponent('Global', 'Quick Code').delete).toBe(true);
    expect(service.getPermissionsForComponent('Global', 'Branch').read).toBe(false);

    // Switch to role-2
    service.switchRole('role-2');
    expect(service.currentRoleObject()?.roleId).toBe('role-2');
    // Stale permission from role-1 must be gone
    expect(service.getPermissionsForComponent('Global', 'Quick Code').delete).toBe(false);
    expect(service.getPermissionsForComponent('Global', 'Quick Code').read).toBe(false);
    // New role's permission active
    expect(service.getPermissionsForComponent('Global', 'Branch').read).toBe(true);
  });

  it('should clear all roles and permissions on clearUserRoles', () => {
    service.setUserRoles([
      {
        roleId: 'r-1',
        roleName: 'Test Role',
        roleComponent: [{ componentName: 'Test', moduleName: 'Mod', hasAccess: true }],
      },
    ]);

    expect(service.currentRoleObject()).not.toBeNull();
    service.clearUserRoles();

    expect(service.userRoles().length).toBe(0);
    expect(service.currentRoleObject()).toBeNull();
    expect(service.getPermissionsForComponent('Mod', 'Test').read).toBe(false);
  });
});
