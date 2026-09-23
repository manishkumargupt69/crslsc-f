import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SESSION_STORAGE_KEYS, SessionData, UserProfile } from './session.models';
import { SessionStore } from './session.store';

describe('SessionStore', () => {
  let store: SessionStore;

  const mockUser: UserProfile = {
    id: 'user-123',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    role: 'ADMIN',
  };

  const mockSessionData: SessionData = {
    user: mockUser,
    token: 'jwt-access-token-xyz',
    refreshToken: 'jwt-refresh-token-xyz',
    company: { id: 'cmp-001', name: 'Global Logistics Corp' },
    client: { id: 'cl-002', name: 'Acme Shipping' },
    branch: { id: 'br-003', name: 'North Branch' },
    permissions: ['VIEW_DASHBOARD', 'EDIT_BOOKING'],
    language: 'en',
    theme: { darkMode: true, primaryColor: 'blue' },
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [SessionStore, { provide: PLATFORM_ID, useValue: 'browser' }],
    });
    store = TestBed.inject(SessionStore);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should initialize with empty/default state when storage is empty', () => {
    expect(store.user()).toBeNull();
    expect(store.token()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
    expect(store.companyId()).toBeNull();
    expect(store.clientId()).toBeNull();
    expect(store.branchId()).toBeNull();
    expect(store.userRole()).toBeNull();
    expect(store.permissions()).toEqual([]);
    expect(store.language()).toBe('en');
    expect(store.theme().darkMode).toBe(false);
    expect(store.isHydrated()).toBe(true);
  });

  it('should store complete session and update computed values correctly', () => {
    store.setSession(mockSessionData);

    expect(store.isAuthenticated()).toBe(true);
    expect(store.token()).toBe('jwt-access-token-xyz');
    expect(store.refreshToken()).toBe('jwt-refresh-token-xyz');
    expect(store.user()).toEqual(mockUser);
    expect(store.userRole()).toBe('ADMIN');
    expect(store.companyId()).toBe('cmp-001');
    expect(store.activeCompany()?.name).toBe('Global Logistics Corp');
    expect(store.clientId()).toBe('cl-002');
    expect(store.activeClient()?.name).toBe('Acme Shipping');
    expect(store.branchId()).toBe('br-003');
    expect(store.activeBranch()?.name).toBe('North Branch');
    expect(store.permissions()).toEqual(['VIEW_DASHBOARD', 'EDIT_BOOKING']);
    expect(store.language()).toBe('en');
    expect(store.theme().darkMode).toBe(true);

    // Verify localStorage persistence
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.TOKEN)).toBe('jwt-access-token-xyz');
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.REFRESH_TOKEN)).toBe('jwt-refresh-token-xyz');
    expect(JSON.parse(localStorage.getItem(SESSION_STORAGE_KEYS.USER)!)).toEqual(mockUser);
  });

  it('should correctly check permissions with hasPermission and hasAnyPermission', () => {
    store.setPermissions(['ORDERS_READ', 'ORDERS_WRITE']);

    expect(store.hasPermission('ORDERS_READ')).toBe(true);
    expect(store.hasPermission('ORDERS_DELETE')).toBe(false);

    expect(store.hasAnyPermission(['USERS_READ', 'ORDERS_WRITE'])).toBe(true);
    expect(store.hasAnyPermission(['USERS_READ', 'USERS_WRITE'])).toBe(false);
  });

  it('should update context individually via dedicated setters', () => {
    store.setActiveCompany({ id: 'cmp-999', name: 'New Corp' });
    expect(store.companyId()).toBe('cmp-999');

    store.setActiveClient({ id: 'cl-888', name: 'Client X' });
    expect(store.clientId()).toBe('cl-888');

    store.setActiveBranch({ id: 'br-777', name: 'Branch East' });
    expect(store.branchId()).toBe('br-777');

    store.setTheme({ darkMode: true });
    expect(store.theme().darkMode).toBe(true);

    store.setLanguage('fr');
    expect(store.language()).toBe('fr');
  });

  it('should clear all state and localStorage on clearSession()', () => {
    store.setSession(mockSessionData);
    expect(store.isAuthenticated()).toBe(true);

    store.clearSession();

    expect(store.user()).toBeNull();
    expect(store.token()).toBeNull();
    expect(store.refreshToken()).toBeNull();
    expect(store.activeCompany()).toBeNull();
    expect(store.activeClient()).toBeNull();
    expect(store.activeBranch()).toBeNull();
    expect(store.permissions()).toEqual([]);
    expect(store.isAuthenticated()).toBe(false);
    expect(store.companyId()).toBeNull();

    expect(localStorage.getItem(SESSION_STORAGE_KEYS.TOKEN)).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.USER)).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.COMPANY)).toBeNull();
  });

  it('should hydrate existing state from localStorage upon initialization', () => {
    localStorage.setItem(SESSION_STORAGE_KEYS.TOKEN, 'persisted-jwt-token');
    localStorage.setItem(SESSION_STORAGE_KEYS.USER, JSON.stringify(mockUser));
    localStorage.setItem(
      SESSION_STORAGE_KEYS.COMPANY,
      JSON.stringify({ id: 'cmp-restored', name: 'Restored Company' }),
    );

    const freshStore = TestBed.runInInjectionContext(() => new SessionStore());

    expect(freshStore.token()).toBe('persisted-jwt-token');
    expect(freshStore.isAuthenticated()).toBe(true);
    expect(freshStore.user()?.name).toBe('Alice Johnson');
    expect(freshStore.companyId()).toBe('cmp-restored');
  });
});
