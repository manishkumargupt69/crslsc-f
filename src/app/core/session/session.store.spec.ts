import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LEGACY_STORAGE_KEYS, SESSION_STORAGE_KEYS, SessionData, UserProfile } from './session.models';
import { SessionStore } from './session.store';

describe('SessionStore', () => {
  let store: SessionStore;

  const mockUser: UserProfile = {
    id: 'user-123',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    role: 'ACCOUNTANT',
  };

  const mockSessionData: SessionData = {
    user: mockUser,
    token: 'jwt-access-token-xyz',
    refreshToken: 'jwt-refresh-token-xyz',
    company: { id: 'cmp-001', name: 'Global Logistics Corp' },
    client: { id: 'cl-002', name: 'Acme Shipping' },
    branch: { id: 'br-003', name: 'North Branch' },
    role: { id: 'role-10', name: 'ACCOUNTANT' },
    year: '2024-25',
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

  it('should initialize with empty/default state without hardcoded financial year', () => {
    expect(store.user()).toBeNull();
    expect(store.token()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
    expect(store.companyId()).toBeNull();
    expect(store.clientId()).toBeNull();
    expect(store.branchId()).toBeNull();
    expect(store.year()).toBe(''); // Must NOT default to 2025-26 or any hardcoded year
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
    expect(store.userRole()).toBe('ACCOUNTANT');
    expect(store.companyId()).toBe('cmp-001');
    expect(store.activeCompany()?.name).toBe('Global Logistics Corp');
    expect(store.clientId()).toBe('cl-002');
    expect(store.activeClient()?.name).toBe('Acme Shipping');
    expect(store.branchId()).toBe('br-003');
    expect(store.activeBranch()?.name).toBe('North Branch');
    expect(store.year()).toBe('2024-25');
    expect(store.permissions()).toEqual(['VIEW_DASHBOARD', 'EDIT_BOOKING']);
    expect(store.language()).toBe('en');
    expect(store.theme().darkMode).toBe(true);

    // Verify canonical localStorage persistence
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.TOKEN)).toBe('jwt-access-token-xyz');
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.REFRESH_TOKEN)).toBe('jwt-refresh-token-xyz');
    expect(JSON.parse(localStorage.getItem(SESSION_STORAGE_KEYS.USER)!)).toEqual(mockUser);
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.YEAR)).toBe('2024-25');

    // Verify TMS compatibility keys persistence
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.TOKEN)).toBe('jwt-access-token-xyz');
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_ID)).toBe('cmp-001');
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_ID)).toBe('br-003');
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.YEAR)).toBe('2024-25');
  });

  it('should ensure starting a new session cannot retain previous client or contexts when omitted', () => {
    // 1. Initial user has full contexts including client
    store.setSession(mockSessionData);
    expect(store.clientId()).toBe('cl-002');
    expect(store.companyId()).toBe('cmp-001');

    // 2. Second user logs in without client or company
    const secondUserSession: SessionData = {
      user: { id: 'u-2', name: 'Bob', email: 'bob@example.com' },
      token: 'token-bob-999',
    };
    store.setSession(secondUserSession);

    expect(store.user()?.id).toBe('u-2');
    expect(store.token()).toBe('token-bob-999');
    expect(store.clientId()).toBeNull(); // Must NOT retain previous client 'cl-002'
    expect(store.companyId()).toBeNull(); // Must NOT retain previous company
    expect(store.branchId()).toBeNull();
    expect(store.activeRole()).toBeNull();
  });

  it('should reject substring matching and require explicit privileged flags for admin elevation', () => {
    // 1. Misleading role names containing 'admin' or 'super'
    store.setUser({ id: 'u-1', name: 'Fake Admin', email: 'fake@test.com', role: 'Not Admin' });
    store.setActiveRole({ id: 'r-1', name: 'Not Admin' });
    store.setPermissions(['DOCS_READ']);

    expect(store.hasPermission('DOCS_READ')).toBe(true);
    expect(store.hasPermission('UNAUTHORIZED_ACTION')).toBe(false); // MUST NOT grant elevated access
    expect(store.hasAnyPermission(['UNKNOWN_PERMISSION'])).toBe(false);

    // Another misleading name: 'Superintendent'
    store.setActiveRole({ id: 'r-2', name: 'Superintendent' });
    expect(store.hasPermission('UNKNOWN_PERMISSION')).toBe(false);

    // 2. Explicit privilege claim: isSuperAdmin === true
    store.setUser({
      id: 'u-super',
      name: 'Real Super Admin',
      email: 'admin@test.com',
      isSuperAdmin: true,
    });
    expect(store.hasPermission('ANY_ACTION')).toBe(true);
    expect(store.hasAnyPermission(['ANY_ACTION'])).toBe(true);

    // 3. Explicit privilege claim: isAdmin === true
    store.setUser({
      id: 'u-admin',
      name: 'Real Admin',
      email: 'admin@test.com',
      isAdmin: true,
    });
    expect(store.hasPermission('ANY_ACTION')).toBe(true);

    // 4. Exact role code: 'ADMIN'
    store.setUser({ id: 'u-3', name: 'Admin User', email: 'a@test.com' });
    store.setActiveRole({ id: 'r-admin', name: 'Administrator', code: 'ADMIN' });
    expect(store.hasPermission('ANY_ACTION')).toBe(true);
  });

  it('should support numeric and string client IDs correctly', () => {
    store.setUser({
      id: 'u-num',
      name: 'Client User',
      email: 'c@test.com',
      clientId: 1000,
    });
    expect(store.clientId()).toBe(1000);

    store.setUser({
      id: 'u-str',
      name: 'Client User 2',
      email: 'c2@test.com',
      clientId: 'client-500',
    });
    expect(store.clientId()).toBe('client-500');
  });

  it('should reset authentication state and user when setToken(null) is called', () => {
    store.setSession(mockSessionData);
    expect(store.isAuthenticated()).toBe(true);

    store.setToken(null);
    expect(store.token()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.TOKEN)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.TOKEN)).toBeNull();
  });

  it('should atomically remove legacy keys when context is set to null or empty', () => {
    store.setSession(mockSessionData);
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_ID)).toBe('cmp-001');
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_ID)).toBe('br-003');
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.YEAR)).toBe('2024-25');

    // Clear company
    store.setActiveCompany(null);
    expect(store.companyId()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.COMPANY)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_ID)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_NAME)).toBeNull();

    // Clear branch
    store.setActiveBranch(null);
    expect(store.branchId()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.BRANCH)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_ID)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_NAME)).toBeNull();

    // Clear year
    store.setYear('');
    expect(store.year()).toBe('');
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.YEAR)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.YEAR)).toBeNull();
  });

  it('should clear all canonical and legacy state on clearSession()', () => {
    store.setSession(mockSessionData);
    expect(store.isAuthenticated()).toBe(true);

    store.clearSession();

    expect(store.user()).toBeNull();
    expect(store.token()).toBeNull();
    expect(store.refreshToken()).toBeNull();
    expect(store.activeCompany()).toBeNull();
    expect(store.activeClient()).toBeNull();
    expect(store.activeBranch()).toBeNull();
    expect(store.year()).toBe('');
    expect(store.permissions()).toEqual([]);
    expect(store.isAuthenticated()).toBe(false);
    expect(store.companyId()).toBeNull();

    // All canonical keys removed
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.TOKEN)).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.USER)).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.COMPANY)).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEYS.YEAR)).toBeNull();

    // All legacy keys removed
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.TOKEN)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.LOGIN_INFO)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_ID)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_ID)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.YEAR)).toBeNull();
  });

  it('should safely migrate legacy TMS storage keys upon initialization', () => {
    localStorage.setItem(LEGACY_STORAGE_KEYS.TOKEN, 'legacy-token-abc');
    localStorage.setItem(
      LEGACY_STORAGE_KEYS.LOGIN_INFO,
      JSON.stringify({
        token: 'legacy-token-abc',
        userData: mockUser,
        financialYear: [{ code: '2023-24' }],
      }),
    );
    localStorage.setItem(LEGACY_STORAGE_KEYS.COMPANY_ID, 'cmp-legacy-1');
    localStorage.setItem(LEGACY_STORAGE_KEYS.COMPANY_NAME, 'Legacy Corp');
    localStorage.setItem(LEGACY_STORAGE_KEYS.BRANCH_ID, 'br-legacy-2');
    localStorage.setItem(LEGACY_STORAGE_KEYS.BRANCH_NAME, 'Legacy Branch');
    localStorage.setItem(
      LEGACY_STORAGE_KEYS.ROLE,
      JSON.stringify({ roleId: 'role-legacy-3', role: 'Auditor' }),
    );
    localStorage.setItem(LEGACY_STORAGE_KEYS.YEAR, '2023-24');

    const migratedStore = TestBed.runInInjectionContext(() => new SessionStore());

    expect(migratedStore.token()).toBe('legacy-token-abc');
    expect(migratedStore.isAuthenticated()).toBe(true);
    expect(migratedStore.user()?.name).toBe('Alice Johnson');
    expect(migratedStore.companyId()).toBe('cmp-legacy-1');
    expect(migratedStore.activeCompany()?.name).toBe('Legacy Corp');
    expect(migratedStore.branchId()).toBe('br-legacy-2');
    expect(migratedStore.roleId()).toBe('role-legacy-3');
    expect(migratedStore.year()).toBe('2023-24');
    expect(migratedStore.isHydrated()).toBe(true);
  });

  it('should gracefully handle malformed JSON in storage without throwing', () => {
    localStorage.setItem(SESSION_STORAGE_KEYS.USER, '{ invalid json string ');
    localStorage.setItem(LEGACY_STORAGE_KEYS.LOGIN_INFO, 'not even json');
    localStorage.setItem(SESSION_STORAGE_KEYS.THEME, '{{{');

    expect(() => {
      const safeStore = TestBed.runInInjectionContext(() => new SessionStore());
      expect(safeStore.isHydrated()).toBe(true);
      expect(safeStore.user()).toBeNull();
    }).not.toThrow();
  });

  it('should synchronize cross-tab storage events without write-back loops', () => {
    store.setSession(mockSessionData);
    expect(store.isAuthenticated()).toBe(true);

    // 1. Remote logout event
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: SESSION_STORAGE_KEYS.TOKEN,
        oldValue: 'jwt-access-token-xyz',
        newValue: null,
      }),
    );
    expect(store.isAuthenticated()).toBe(false);
    expect(store.user()).toBeNull();
    expect(store.companyId()).toBeNull();

    // 2. Remote year change
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: SESSION_STORAGE_KEYS.YEAR,
        oldValue: '',
        newValue: '2025-26',
      }),
    );
    expect(store.year()).toBe('2025-26');

    // 3. Remote permissions update
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: SESSION_STORAGE_KEYS.PERMISSIONS,
        newValue: JSON.stringify(['ROLE_VIEW', 'ROLE_EDIT']),
      }),
    );
    expect(store.permissions()).toEqual(['ROLE_VIEW', 'ROLE_EDIT']);
  });

  it('should operate safely in SSR / non-browser platform', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [SessionStore, { provide: PLATFORM_ID, useValue: 'server' }],
    });

    const ssrStore = TestBed.inject(SessionStore);
    expect(ssrStore.isHydrated()).toBe(true);
    expect(ssrStore.user()).toBeNull();
    expect(ssrStore.year()).toBe('');

    expect(() => {
      ssrStore.setSession(mockSessionData);
      ssrStore.setActiveCompany({ id: 'cmp-ssr', name: 'SSR Corp' });
      ssrStore.clearSession();
    }).not.toThrow();
  });
});
