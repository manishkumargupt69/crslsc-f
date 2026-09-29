import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import {
  BranchContext,
  ClientContext,
  CompanyContext,
  RoleContext,
  SessionData,
  SESSION_STORAGE_KEYS,
  ThemeSettings,
  UserProfile,
} from './session.models';

const DEFAULT_THEME: ThemeSettings = {
  darkMode: false,
};

const DEFAULT_LANGUAGE = 'en';
const DEFAULT_YEAR = '2025-26';

@Injectable({
  providedIn: 'root',
})
export class SessionStore {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  // ── Private State Signals (Encapsulated per AGENTS.md Rule 2) ────────────────
  private readonly _user = signal<UserProfile | null>(null);
  private readonly _token = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);
  private readonly _activeCompany = signal<CompanyContext | null>(null);
  private readonly _activeClient = signal<ClientContext | null>(null);
  private readonly _activeBranch = signal<BranchContext | null>(null);
  private readonly _activeRole = signal<RoleContext | null>(null);
  private readonly _year = signal<string>(DEFAULT_YEAR);
  private readonly _permissions = signal<ReadonlyArray<string>>([]);
  private readonly _theme = signal<ThemeSettings>(DEFAULT_THEME);
  private readonly _language = signal<string>(DEFAULT_LANGUAGE);
  private readonly _isHydrated = signal<boolean>(false);

  // ── Read-only Public Signals ─────────────────────────────────────────────────
  readonly user = this._user.asReadonly();
  readonly token = this._token.asReadonly();
  readonly refreshToken = this._refreshToken.asReadonly();
  readonly activeCompany = this._activeCompany.asReadonly();
  readonly activeClient = this._activeClient.asReadonly();
  readonly activeBranch = this._activeBranch.asReadonly();
  readonly activeRole = this._activeRole.asReadonly();
  readonly year = this._year.asReadonly();
  readonly permissions = this._permissions.asReadonly();
  readonly theme = this._theme.asReadonly();
  readonly language = this._language.asReadonly();
  readonly isHydrated = this._isHydrated.asReadonly();

  // ── Computed Signals ────────────────────────────────────────────────────────
  readonly isAuthenticated = computed(() => !!this._token());
  readonly companyId = computed(() => this._activeCompany()?.id ?? null);
  readonly clientId = computed(() => this._activeClient()?.id ?? null);
  readonly branchId = computed(() => this._activeBranch()?.id ?? null);
  readonly roleId = computed(
    () =>
      this._activeRole()?.id ||
      (this._user()?.['defaultRoleId'] as string) ||
      (this._user()?.['roleId'] as string) ||
      '',
  );
  readonly roleName = computed(
    () =>
      this._activeRole()?.name ||
      (this._user()?.['defaultRoleName'] as string) ||
      this._user()?.role ||
      '',
  );
  readonly userRole = computed(() => this._user()?.role ?? null);

  constructor() {
    this.hydrateFromStorage();
    this.setupStorageEventListener();
  }

  // ── State Mutation Methods ──────────────────────────────────────────────────

  /**
   * Sets initial session state upon successful authentication.
   */
  setSession(data: SessionData): void {
    this.setUser(data.user);
    this.setToken(data.token, data.refreshToken ?? null);

    if (data.company !== undefined) {
      this.setActiveCompany(data.company);
    }
    if (data.client !== undefined) {
      this.setActiveClient(data.client);
    }
    if (data.branch !== undefined) {
      this.setActiveBranch(data.branch);
    }
    if (data.role !== undefined) {
      this.setActiveRole(data.role);
    }
    if (data.year !== undefined) {
      this.setYear(data.year);
    }
    if (data.permissions !== undefined) {
      this.setPermissions(data.permissions);
    }
    if (data.language !== undefined) {
      this.setLanguage(data.language);
    }
    if (data.theme !== undefined) {
      this.setTheme(data.theme);
    }

    // Sync canonical TMS storage keys for complete cross-system compatibility
    if (this.isBrowser) {
      try {
        if (data.token) {
          localStorage.setItem(
            'loginInfo',
            JSON.stringify({ token: data.token, userData: data.user }),
          );
        }
        if (data.user) {
          localStorage.setItem('userData', JSON.stringify(data.user));
        }
        if (data.company?.id) {
          localStorage.setItem('selectCompanyId', data.company.id);
          localStorage.setItem('selectedCompany', data.company.name || '');
        }
        if (data.branch?.id) {
          localStorage.setItem('selectBranchId', data.branch.id);
          localStorage.setItem('selectedBranch', data.branch.name || data.branch.code || '');
        }
        if (data.role?.id) {
          localStorage.setItem(
            'selectedRole',
            JSON.stringify({ roleId: data.role.id, role: data.role.name || '' }),
          );
        }
        const yr = data.year || DEFAULT_YEAR;
        localStorage.setItem('selectedYear', yr);
        const lang = data.language || DEFAULT_LANGUAGE;
        localStorage.setItem('selectedLanguageCode', lang);
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Updates authenticated user profile.
   */
  setUser(user: UserProfile | null): void {
    this._user.set(user);
    this.persistToStorage(SESSION_STORAGE_KEYS.USER, user);
  }

  /**
   * Updates authentication token and optional refresh token.
   */
  setToken(token: string | null, refreshToken: string | null = null): void {
    this._token.set(token);
    this._refreshToken.set(refreshToken);

    this.persistToStorage(SESSION_STORAGE_KEYS.TOKEN, token);
    this.persistToStorage(SESSION_STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  }

  /**
   * Updates active company context.
   */
  setActiveCompany(company: CompanyContext | null): void {
    this._activeCompany.set(company);
    this.persistToStorage(SESSION_STORAGE_KEYS.COMPANY, company);
    if (this.isBrowser && company?.id) {
      localStorage.setItem('selectCompanyId', company.id);
      localStorage.setItem('selectedCompany', company.name || '');
    }
  }

  /**
   * Updates active client context.
   */
  setActiveClient(client: ClientContext | null): void {
    this._activeClient.set(client);
    this.persistToStorage(SESSION_STORAGE_KEYS.CLIENT, client);
  }

  /**
   * Updates active branch context.
   */
  setActiveBranch(branch: BranchContext | null): void {
    this._activeBranch.set(branch);
    this.persistToStorage(SESSION_STORAGE_KEYS.BRANCH, branch);
    if (this.isBrowser && branch?.id) {
      localStorage.setItem('selectBranchId', branch.id);
      localStorage.setItem('selectedBranch', branch.name || branch.code || '');
    }
  }

  /**
   * Updates active role context.
   */
  setActiveRole(role: RoleContext | null): void {
    this._activeRole.set(role);
    this.persistToStorage(SESSION_STORAGE_KEYS.ROLE, role);
    if (this.isBrowser && role?.id) {
      localStorage.setItem(
        'selectedRole',
        JSON.stringify({ roleId: role.id, role: role.name || '' }),
      );
    }
  }

  /**
   * Updates active financial year.
   */
  setYear(year: string): void {
    const yr = year || DEFAULT_YEAR;
    this._year.set(yr);
    this.persistToStorage(SESSION_STORAGE_KEYS.YEAR, yr);
    if (this.isBrowser) {
      localStorage.setItem('selectedYear', yr);
    }
  }

  /**
   * Updates permission set for access control.
   */
  setPermissions(permissions: string[]): void {
    const list = Object.freeze([...permissions]);
    this._permissions.set(list);
    this.persistToStorage(SESSION_STORAGE_KEYS.PERMISSIONS, list);
  }

  /**
   * Updates theme settings.
   */
  setTheme(settings: Partial<ThemeSettings>): void {
    const updated = { ...this._theme(), ...settings };
    this._theme.set(updated);
    this.persistToStorage(SESSION_STORAGE_KEYS.THEME, updated);
  }

  /**
   * Updates active language code.
   */
  setLanguage(language: string): void {
    this._language.set(language || DEFAULT_LANGUAGE);
    this.persistToStorage(SESSION_STORAGE_KEYS.LANGUAGE, this._language());
  }

  /**
   * Checks whether the current session has a specific permission.
   */
  hasPermission(permission: string): boolean {
    return this._permissions().includes(permission);
  }

  /**
   * Checks whether the current session has any of the specified permissions.
   */
  hasAnyPermission(permissions: string[]): boolean {
    const current = this._permissions();
    return permissions.some((perm) => current.includes(perm));
  }

  /**
   * Completely clears user session and purges persisted storage items.
   */
  clearSession(): void {
    this._user.set(null);
    this._token.set(null);
    this._refreshToken.set(null);
    this._activeCompany.set(null);
    this._activeClient.set(null);
    this._activeBranch.set(null);
    this._activeRole.set(null);
    this._year.set(DEFAULT_YEAR);
    this._permissions.set([]);
    this._theme.set(DEFAULT_THEME);
    this._language.set(DEFAULT_LANGUAGE);

    if (!this.isBrowser) {
      return;
    }

    try {
      localStorage.removeItem(SESSION_STORAGE_KEYS.TOKEN);
      localStorage.removeItem(SESSION_STORAGE_KEYS.REFRESH_TOKEN);
      localStorage.removeItem(SESSION_STORAGE_KEYS.USER);
      localStorage.removeItem(SESSION_STORAGE_KEYS.COMPANY);
      localStorage.removeItem(SESSION_STORAGE_KEYS.CLIENT);
      localStorage.removeItem(SESSION_STORAGE_KEYS.BRANCH);
      localStorage.removeItem(SESSION_STORAGE_KEYS.ROLE);
      localStorage.removeItem(SESSION_STORAGE_KEYS.PERMISSIONS);
      localStorage.removeItem(SESSION_STORAGE_KEYS.THEME);
      localStorage.removeItem(SESSION_STORAGE_KEYS.LANGUAGE);
      localStorage.removeItem(SESSION_STORAGE_KEYS.YEAR);

      // Also clean canonical TMS keys
      localStorage.removeItem('token');
      localStorage.removeItem('loginInfo');
      localStorage.removeItem('userData');
      localStorage.removeItem('selectCompanyId');
      localStorage.removeItem('selectedCompany');
      localStorage.removeItem('selectBranchId');
      localStorage.removeItem('selectedBranch');
      localStorage.removeItem('selectedRole');
      localStorage.removeItem('selectedYear');
      localStorage.removeItem('selectedLanguageCode');
    } catch {
      // Storage access may fail in restricted/sandboxed environments
    }
  }

  /**
   * Hydrates state from browser storage. Safe in SSR and private browsing.
   */
  hydrateFromStorage(): void {
    if (!this.isBrowser) {
      this._isHydrated.set(true);
      return;
    }

    try {
      let rawLoginInfo: any = null;
      try {
        const rawInfoStr = localStorage.getItem('loginInfo');
        if (rawInfoStr) rawLoginInfo = JSON.parse(rawInfoStr);
      } catch {}

      const token = this.readStorage<string>(SESSION_STORAGE_KEYS.TOKEN) || localStorage.getItem('token') || rawLoginInfo?.token;
      const refreshToken = this.readStorage<string>(SESSION_STORAGE_KEYS.REFRESH_TOKEN);
      const user = this.readStorage<UserProfile>(SESSION_STORAGE_KEYS.USER) || this.readStorage<UserProfile>('userData') || rawLoginInfo?.userData;
      const company = this.readStorage<CompanyContext>(SESSION_STORAGE_KEYS.COMPANY);
      const client = this.readStorage<ClientContext>(SESSION_STORAGE_KEYS.CLIENT);
      const branch = this.readStorage<BranchContext>(SESSION_STORAGE_KEYS.BRANCH);
      const role = this.readStorage<RoleContext>(SESSION_STORAGE_KEYS.ROLE);
      const year = this.readStorage<string>(SESSION_STORAGE_KEYS.YEAR);
      const permissions = this.readStorage<string[]>(SESSION_STORAGE_KEYS.PERMISSIONS);
      const theme = this.readStorage<ThemeSettings>(SESSION_STORAGE_KEYS.THEME);
      const language = this.readStorage<string>(SESSION_STORAGE_KEYS.LANGUAGE);

      if (token) this._token.set(token);
      if (refreshToken) this._refreshToken.set(refreshToken);
      if (user) this._user.set(user);

      if (company?.id) {
        this._activeCompany.set(company);
      } else {
        const cId = localStorage.getItem('selectCompanyId') || (user?.defaultCompanyId as string) || (user?.userCompany?.[0]?.companyId as string);
        const cName = localStorage.getItem('selectedCompany') || (user?.defaultCompanyName as string) || (user?.userCompany?.[0]?.company?.name as string) || '';
        if (cId) this._activeCompany.set({ id: cId, name: cName });
      }

      if (client) this._activeClient.set(client);

      if (branch?.id) {
        this._activeBranch.set(branch);
      } else {
        const bId = localStorage.getItem('selectBranchId') || (user?.defaultBranchId as string) || (user?.userCompany?.[0]?.defaultBranchId as string) || (user?.userCompany?.[0]?.userBranch?.[0]?.branchId as string);
        const bName = localStorage.getItem('selectedBranch') || (user?.defaultBranchName as string) || (user?.userCompany?.[0]?.defaultBranchName as string) || (user?.userCompany?.[0]?.userBranch?.[0]?.branch?.branchCode as string) || '';
        if (bId) this._activeBranch.set({ id: bId, name: bName });
      }

      if (role?.id) {
        this._activeRole.set(role);
      } else {
        const rawRole = this.readStorage<{ roleId?: string; role?: string }>('selectedRole');
        const rId = rawRole?.roleId || (user?.defaultRoleId as string) || ((user?.defaultRole as any)?.roleId as string) || (user?.userCompany?.[0]?.defaultRoleId as string) || (user?.userCompany?.[0]?.userRole?.[0]?.roleId as string);
        const rName = rawRole?.role || (user?.defaultRoleName as string) || ((user?.defaultRole as any)?.roleName as string) || (user?.userCompany?.[0]?.defaultRoleName as string) || (user?.userCompany?.[0]?.userRole?.[0]?.role?.roleName as string) || '';
        if (rId) {
          this._activeRole.set({ id: rId, name: rName });
        }
      }

      const yr = year || localStorage.getItem('selectedYear') || (rawLoginInfo?.financialYear?.[0]?.code as string) || DEFAULT_YEAR;
      this._year.set(yr);

      const lang = language || localStorage.getItem('selectedLanguageCode') || (user?.defaultLanguage as string) || DEFAULT_LANGUAGE;
      this._language.set(lang);

      if (permissions) this._permissions.set(Object.freeze(permissions));
      if (theme) this._theme.set(theme);
    } catch {
      // Ignore hydration parse errors
    } finally {
      this._isHydrated.set(true);
    }
  }

  // ── Helper Methods ──────────────────────────────────────────────────────────

  private persistToStorage(key: string, value: unknown): void {
    if (!this.isBrowser) return;

    try {
      if (value === null || value === undefined) {
        localStorage.removeItem(key);
      } else if (typeof value === 'string') {
        localStorage.setItem(key, value);
      } else {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch {
      // Storage quota or permissions error
    }
  }

  private readStorage<T>(key: string): T | null {
    if (!this.isBrowser) return null;

    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;

      try {
        return JSON.parse(raw) as T;
      } catch {
        return raw as unknown as T;
      }
    } catch {
      return null;
    }
  }

  private setupStorageEventListener(): void {
    if (!this.isBrowser || typeof window === 'undefined') return;

    window.addEventListener('storage', (event: StorageEvent) => {
      // Synchronize logout across tabs
      if (event.key === SESSION_STORAGE_KEYS.TOKEN && !event.newValue) {
        this.clearSession();
      }
      // Synchronize company changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.COMPANY || event.key === 'selectCompanyId') {
        const cId = localStorage.getItem('selectCompanyId') || '';
        const cName = localStorage.getItem('selectedCompany') || '';
        if (cId) this._activeCompany.set({ id: cId, name: cName });
      }
      // Synchronize branch changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.BRANCH || event.key === 'selectBranchId') {
        const bId = localStorage.getItem('selectBranchId') || '';
        const bName = localStorage.getItem('selectedBranch') || '';
        if (bId) this._activeBranch.set({ id: bId, name: bName });
      }
      // Synchronize role changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.ROLE || event.key === 'selectedRole') {
        const raw = this.readStorage<{ roleId?: string; role?: string }>('selectedRole');
        if (raw?.roleId) {
          this._activeRole.set({ id: raw.roleId, name: raw.role || '' });
        }
      }
      // Synchronize language changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.LANGUAGE) {
        this._language.set(event.newValue || DEFAULT_LANGUAGE);
      }
    });
  }
}
