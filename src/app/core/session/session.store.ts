import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import {
  BackendLanguageItem,
  BranchContext,
  ClientContext,
  CompanyContext,
  LEGACY_STORAGE_KEYS,
  LegacyLoginInfo,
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

/**
 * Runtime Type-Guard Utilities for Safe Hydration & Validation
 */
function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function isValidUserProfile(val: unknown): val is UserProfile {
  if (!isRecord(val)) return false;
  return isNonEmptyString(val['id']) || isNonEmptyString(val['name']) || isNonEmptyString(val['email']);
}

function isValidContext(val: unknown): val is { id: string; name: string; code?: string } {
  return isRecord(val) && isNonEmptyString(val['id']);
}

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
  private readonly _year = signal<string>(''); // No hardcoded financial year default
  private readonly _permissions = signal<ReadonlyArray<string>>([]);
  private readonly _theme = signal<ThemeSettings>(DEFAULT_THEME);
  private readonly _language = signal<string>(DEFAULT_LANGUAGE);
  private readonly _languageData = signal<ReadonlyArray<BackendLanguageItem>>([]);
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
  readonly languageData = this._languageData.asReadonly();
  readonly isHydrated = this._isHydrated.asReadonly();

  // ── Computed Signals ────────────────────────────────────────────────────────
  readonly isAuthenticated = computed(() => !!this._token());
  readonly companyId = computed(() => this._activeCompany()?.id ?? null);
  readonly clientId = computed<string | number | null>(() => {
    const user = this._user();
    if (user?.clientId !== undefined && user?.clientId !== null && user?.clientId !== '') {
      return user.clientId;
    }
    const defClientId = user?.['defaultClientId'];
    if (defClientId !== undefined && defClientId !== null && defClientId !== '') {
      return defClientId as string | number;
    }
    return this._activeClient()?.id ?? null;
  });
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
   * Atomically resets all session fields. Any omitted optional field is cleared,
   * guaranteeing that no stale state from a previous session lingers.
   */
  setSession(data: SessionData): void {
    // 1. In-memory atomic replacement
    this.setUser(data.user);
    this.setToken(data.token, data.refreshToken ?? null);
    this.setActiveCompany(data.company ?? null);
    this.setActiveClient(data.client ?? null);
    this.setActiveBranch(data.branch ?? null);
    this.setActiveRole(data.role ?? null);
    this.setYear(data.year ?? '');
    this.setPermissions(data.permissions ?? []);
    this.setLanguage(data.language ?? DEFAULT_LANGUAGE);
    this.setLanguageData(data.languageData ?? data.user?.languageData ?? []);
    this.setTheme(data.theme ?? DEFAULT_THEME);

    // 2. Strict ordering for legacy TMS compatibility writes
    if (this.isBrowser) {
      try {
        if (data.token) {
          const loginInfoPayload: Record<string, unknown> = {
            token: data.token,
            userData: data.user,
          };
          if (data.year) {
            loginInfoPayload['financialYear'] = [{ code: data.year }];
          }
          const rawLangs = data.languageData ?? data.user?.languageData;
          if (Array.isArray(rawLangs) && rawLangs.length > 0) {
            loginInfoPayload['languageData'] = rawLangs;
          }
          // Write loginInfo first so any immediate storage inspectors find composite data
          localStorage.setItem(LEGACY_STORAGE_KEYS.LOGIN_INFO, JSON.stringify(loginInfoPayload));
          localStorage.setItem(LEGACY_STORAGE_KEYS.TOKEN, data.token);
        }
        if (data.user) {
          localStorage.setItem(LEGACY_STORAGE_KEYS.USER_DATA, JSON.stringify(data.user));
        }
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Updates authenticated user profile.
   * Atomically keeps canonical and legacy userData in sync.
   */
  setUser(user: UserProfile | null): void {
    this._user.set(user);
    this.persistToStorage(SESSION_STORAGE_KEYS.USER, user);
    if (this.isBrowser) {
      try {
        if (user) {
          localStorage.setItem(LEGACY_STORAGE_KEYS.USER_DATA, JSON.stringify(user));
        } else {
          localStorage.removeItem(LEGACY_STORAGE_KEYS.USER_DATA);
        }
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Updates authentication token and optional refresh token.
   * If token is null, resets user authentication state to prevent ghost sessions.
   * Full logout should call clearSession().
   */
  setToken(token: string | null, refreshToken: string | null = null): void {
    this._token.set(token);
    this._refreshToken.set(refreshToken);

    this.persistToStorage(SESSION_STORAGE_KEYS.TOKEN, token);
    this.persistToStorage(SESSION_STORAGE_KEYS.REFRESH_TOKEN, refreshToken);

    if (this.isBrowser) {
      try {
        if (token) {
          localStorage.setItem(LEGACY_STORAGE_KEYS.TOKEN, token);
        } else {
          localStorage.removeItem(LEGACY_STORAGE_KEYS.TOKEN);
          localStorage.removeItem(LEGACY_STORAGE_KEYS.LOGIN_INFO);
        }
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Updates active company context.
   * Setting to null atomically purges old company keys (no stale data leak).
   */
  setActiveCompany(company: CompanyContext | null): void {
    this._activeCompany.set(company);
    this.persistToStorage(SESSION_STORAGE_KEYS.COMPANY, company);
    if (this.isBrowser) {
      try {
        if (company?.id) {
          localStorage.setItem(LEGACY_STORAGE_KEYS.COMPANY_ID, company.id);
          localStorage.setItem(LEGACY_STORAGE_KEYS.COMPANY_NAME, company.name || '');
        } else {
          localStorage.removeItem(LEGACY_STORAGE_KEYS.COMPANY_ID);
          localStorage.removeItem(LEGACY_STORAGE_KEYS.COMPANY_NAME);
          localStorage.removeItem(LEGACY_STORAGE_KEYS.ALT_COMPANY_ID);
        }
      } catch {
        // Storage restricted
      }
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
   * Setting to null atomically purges old branch keys (no stale data leak).
   */
  setActiveBranch(branch: BranchContext | null): void {
    this._activeBranch.set(branch);
    this.persistToStorage(SESSION_STORAGE_KEYS.BRANCH, branch);
    if (this.isBrowser) {
      try {
        if (branch?.id) {
          localStorage.setItem(LEGACY_STORAGE_KEYS.BRANCH_ID, branch.id);
          localStorage.setItem(LEGACY_STORAGE_KEYS.BRANCH_NAME, branch.name || branch.code || '');
        } else {
          localStorage.removeItem(LEGACY_STORAGE_KEYS.BRANCH_ID);
          localStorage.removeItem(LEGACY_STORAGE_KEYS.BRANCH_NAME);
          localStorage.removeItem(LEGACY_STORAGE_KEYS.ALT_BRANCH_ID);
        }
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Updates active role context.
   * Setting to null atomically purges old role keys.
   */
  setActiveRole(role: RoleContext | null): void {
    this._activeRole.set(role);
    this.persistToStorage(SESSION_STORAGE_KEYS.ROLE, role);
    if (this.isBrowser) {
      try {
        if (role?.id) {
          localStorage.setItem(
            LEGACY_STORAGE_KEYS.ROLE,
            JSON.stringify({ roleId: role.id, role: role.name || '' }),
          );
        } else {
          localStorage.removeItem(LEGACY_STORAGE_KEYS.ROLE);
        }
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Updates active financial year.
   * Empty/null year purges storage keys rather than storing fallbacks.
   */
  setYear(year: string | null | undefined): void {
    const yr = (year || '').trim();
    this._year.set(yr);
    if (this.isBrowser) {
      try {
        if (yr) {
          this.persistToStorage(SESSION_STORAGE_KEYS.YEAR, yr);
          localStorage.setItem(LEGACY_STORAGE_KEYS.YEAR, yr);
        } else {
          this.persistToStorage(SESSION_STORAGE_KEYS.YEAR, null);
          localStorage.removeItem(LEGACY_STORAGE_KEYS.YEAR);
        }
      } catch {
        // Storage restricted
      }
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
  setLanguage(language: string | null | undefined): void {
    const lang = (language || DEFAULT_LANGUAGE).toLowerCase();
    this._language.set(lang);
    this.persistToStorage(SESSION_STORAGE_KEYS.LANGUAGE, lang);
    if (this.isBrowser) {
      try {
        localStorage.setItem(LEGACY_STORAGE_KEYS.LANGUAGE_CODE, lang);
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Updates backend-provided supported language choices.
   */
  setLanguageData(list: BackendLanguageItem[] | null | undefined): void {
    const safeList = Array.isArray(list) ? Object.freeze([...list]) : [];
    this._languageData.set(safeList);
    this.persistToStorage(SESSION_STORAGE_KEYS.LANGUAGE_DATA, safeList);
    if (this.isBrowser) {
      try {
        const rawInfoStr = localStorage.getItem(LEGACY_STORAGE_KEYS.LOGIN_INFO);
        if (rawInfoStr) {
          const parsed = JSON.parse(rawInfoStr);
          if (typeof parsed === 'object' && parsed !== null) {
            parsed.languageData = safeList;
            localStorage.setItem(LEGACY_STORAGE_KEYS.LOGIN_INFO, JSON.stringify(parsed));
          }
        }
      } catch {
        // Storage restricted
      }
    }
  }

  /**
   * Checks whether the current session has a specific permission.
   * Evaluates explicit admin privilege flags or exact role codes.
   * Never uses substring matching on role names.
   */
  hasPermission(permission: string): boolean {
    if (!permission) return false;
    const user = this._user();
    const activeRole = this._activeRole();

    // Explicit privileged claims only — never substring matching on roleName
    if (
      user?.isSuperAdmin === true ||
      user?.isAdmin === true ||
      user?.role === 'ADMIN' ||
      user?.role === 'SUPER_ADMIN' ||
      activeRole?.code === 'ADMIN' ||
      activeRole?.code === 'SUPER_ADMIN'
    ) {
      return true;
    }

    return this._permissions().includes(permission);
  }

  /**
   * Checks whether the current session has any of the specified permissions.
   * Evaluates explicit admin privilege flags or exact role codes.
   * Never uses substring matching on role names.
   */
  hasAnyPermission(permissions: string[]): boolean {
    if (!permissions || permissions.length === 0) return false;
    const user = this._user();
    const activeRole = this._activeRole();

    if (
      user?.isSuperAdmin === true ||
      user?.isAdmin === true ||
      user?.role === 'ADMIN' ||
      user?.role === 'SUPER_ADMIN' ||
      activeRole?.code === 'ADMIN' ||
      activeRole?.code === 'SUPER_ADMIN'
    ) {
      return true;
    }

    const current = this._permissions();
    return permissions.some((perm) => current.includes(perm));
  }

  /**
   * Completely clears user session and purges canonical and legacy storage items.
   * Guaranteed in-memory reset even if storage operations throw.
   */
  clearSession(): void {
    this.clearInMemoryState();

    if (!this.isBrowser) {
      return;
    }

    try {
      // Purge canonical clsrc_* storage keys
      Object.values(SESSION_STORAGE_KEYS).forEach((key) => {
        localStorage.removeItem(key);
      });

      // Purge legacy TMS compatibility storage keys
      Object.values(LEGACY_STORAGE_KEYS).forEach((key) => {
        localStorage.removeItem(key);
      });
    } catch {
      // Storage access may fail in restricted/sandboxed environments
    }
  }

  /**
   * Resets all in-memory signals to default/unauthenticated state.
   */
  private clearInMemoryState(): void {
    this._user.set(null);
    this._token.set(null);
    this._refreshToken.set(null);
    this._activeCompany.set(null);
    this._activeClient.set(null);
    this._activeBranch.set(null);
    this._activeRole.set(null);
    this._year.set('');
    this._permissions.set([]);
    this._theme.set(DEFAULT_THEME);
    this._language.set(DEFAULT_LANGUAGE);
    this._languageData.set([]);
  }

  /**
   * Hydrates state from browser storage. Safe in SSR and private browsing.
   * Performs runtime type validation, migration from legacy keys, and sets isHydrated.
   */
  hydrateFromStorage(): void {
    if (!this.isBrowser) {
      this._isHydrated.set(true);
      return;
    }

    try {
      let rawLoginInfo: LegacyLoginInfo | null = null;
      try {
        const rawInfoStr = localStorage.getItem(LEGACY_STORAGE_KEYS.LOGIN_INFO);
        if (rawInfoStr) {
          const parsed = JSON.parse(rawInfoStr);
          if (isRecord(parsed)) rawLoginInfo = parsed as LegacyLoginInfo;
        }
      } catch {
        // Safe ignore malformed loginInfo
      }

      // 1. Token hydration & migration
      const rawToken =
        this.readStorage<string>(SESSION_STORAGE_KEYS.TOKEN) ||
        localStorage.getItem(LEGACY_STORAGE_KEYS.TOKEN) ||
        rawLoginInfo?.token ||
        null;
      const token = isNonEmptyString(rawToken) ? rawToken : null;

      const rawRefreshToken = this.readStorage<string>(SESSION_STORAGE_KEYS.REFRESH_TOKEN);
      const refreshToken = isNonEmptyString(rawRefreshToken) ? rawRefreshToken : null;

      if (token) {
        this._token.set(token);
        this.persistToStorage(SESSION_STORAGE_KEYS.TOKEN, token);
      }
      if (refreshToken) {
        this._refreshToken.set(refreshToken);
      }

      // 2. User profile hydration & migration with shape validation
      const rawUser =
        this.readStorage<UserProfile>(SESSION_STORAGE_KEYS.USER, true) ||
        this.readStorage<UserProfile>(LEGACY_STORAGE_KEYS.USER_DATA, true) ||
        (isRecord(rawLoginInfo?.userData) ? (rawLoginInfo.userData as UserProfile) : null);

      if (rawUser && isValidUserProfile(rawUser)) {
        this._user.set(rawUser);
        this.persistToStorage(SESSION_STORAGE_KEYS.USER, rawUser);
      }

      const activeUser = this._user();

      // 3. Company context hydration & migration
      const rawCompany = this.readStorage<CompanyContext>(SESSION_STORAGE_KEYS.COMPANY, true);
      if (rawCompany && isValidContext(rawCompany)) {
        this._activeCompany.set(rawCompany);
      } else {
        const cId =
          localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_ID) ||
          localStorage.getItem(LEGACY_STORAGE_KEYS.ALT_COMPANY_ID) ||
          (activeUser?.defaultCompanyId as string) ||
          (activeUser?.userCompany?.[0]?.companyId as string) ||
          (activeUser?.userCompany?.[0]?.id as string) ||
          (rawLoginInfo?.userData?.defaultCompanyId as string) ||
          (rawLoginInfo?.userData?.userCompany?.[0]?.companyId as string);
        const cName =
          localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_NAME) ||
          (activeUser?.defaultCompanyName as string) ||
          (activeUser?.userCompany?.[0]?.company?.name as string) ||
          (activeUser?.userCompany?.[0]?.name as string) ||
          '';
        if (isNonEmptyString(cId)) {
          const compObj: CompanyContext = { id: cId, name: cName };
          this._activeCompany.set(compObj);
          this.persistToStorage(SESSION_STORAGE_KEYS.COMPANY, compObj);
          try {
            localStorage.setItem(LEGACY_STORAGE_KEYS.COMPANY_ID, cId);
            localStorage.setItem(LEGACY_STORAGE_KEYS.COMPANY_NAME, cName);
          } catch { }
        }
      }

      // 4. Client context hydration
      const rawClient = this.readStorage<ClientContext>(SESSION_STORAGE_KEYS.CLIENT, true);
      if (rawClient && isValidContext(rawClient)) {
        this._activeClient.set(rawClient);
      }

      // 5. Branch context hydration & migration
      const rawBranch = this.readStorage<BranchContext>(SESSION_STORAGE_KEYS.BRANCH, true);
      if (rawBranch && isValidContext(rawBranch)) {
        this._activeBranch.set(rawBranch);
      } else {
        const bId =
          localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_ID) ||
          localStorage.getItem(LEGACY_STORAGE_KEYS.ALT_BRANCH_ID) ||
          (activeUser?.defaultBranchId as string) ||
          (activeUser?.userCompany?.[0]?.defaultBranchId as string) ||
          (activeUser?.userCompany?.[0]?.userBranch?.[0]?.branchId as string) ||
          (rawLoginInfo?.userData?.defaultBranchId as string) ||
          (rawLoginInfo?.userData?.userCompany?.[0]?.userBranch?.[0]?.branchId as string);
        const bName =
          localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_NAME) ||
          (activeUser?.defaultBranchName as string) ||
          (activeUser?.userCompany?.[0]?.defaultBranchName as string) ||
          (activeUser?.userCompany?.[0]?.userBranch?.[0]?.branch?.branchCode as string) ||
          '';
        if (isNonEmptyString(bId)) {
          const brObj: BranchContext = { id: bId, name: bName };
          this._activeBranch.set(brObj);
          this.persistToStorage(SESSION_STORAGE_KEYS.BRANCH, brObj);
          try {
            localStorage.setItem(LEGACY_STORAGE_KEYS.BRANCH_ID, bId);
            localStorage.setItem(LEGACY_STORAGE_KEYS.BRANCH_NAME, bName);
          } catch { }
        }
      }

      // 6. Role context hydration & migration
      const rawRoleCtx = this.readStorage<RoleContext>(SESSION_STORAGE_KEYS.ROLE, true);
      const legacyRoleObj = this.readStorage<{ roleId?: string; role?: string }>(
        LEGACY_STORAGE_KEYS.ROLE,
        true,
      );
      const defaultRoleObj =
        typeof activeUser?.defaultRole === 'object' && activeUser.defaultRole !== null
          ? (activeUser.defaultRole as { roleId?: string; roleName?: string })
          : null;

      const rId =
        (rawRoleCtx?.id ? String(rawRoleCtx.id) : '') ||
        (legacyRoleObj?.roleId ? String(legacyRoleObj.roleId) : '') ||
        activeUser?.defaultRoleId ||
        defaultRoleObj?.roleId ||
        (activeUser?.userCompany?.[0]?.defaultRoleId as string) ||
        (activeUser?.userCompany?.[0]?.userRole?.[0]?.roleId as string) ||
        '';

      // Discard generic placeholder 'Role' if real name exists
      const storedRoleName =
        rawRoleCtx?.name && rawRoleCtx.name.toLowerCase() !== 'role'
          ? rawRoleCtx.name
          : legacyRoleObj?.role && legacyRoleObj.role.toLowerCase() !== 'role'
          ? legacyRoleObj.role
          : '';

      const rName =
        storedRoleName ||
        activeUser?.defaultRoleName ||
        defaultRoleObj?.roleName ||
        (activeUser?.userCompany?.[0]?.defaultRoleName as string) ||
        (activeUser?.userCompany?.[0]?.userRole?.[0]?.role?.roleName as string) ||
        activeUser?.role ||
        'Client Admin';

      if (isNonEmptyString(rId)) {
        const roleObj: RoleContext = {
          id: rId,
          name: rName,
          code: rawRoleCtx?.code || (activeUser?.['code'] as string) || undefined,
        };
        this._activeRole.set(roleObj);
        this.persistToStorage(SESSION_STORAGE_KEYS.ROLE, roleObj);
      }

      // 7. Financial Year hydration (NO HARDCODED DEFAULT YEAR!)
      const rawYear =
        this.readStorage<string>(SESSION_STORAGE_KEYS.YEAR) ||
        localStorage.getItem(LEGACY_STORAGE_KEYS.YEAR) ||
        (rawLoginInfo?.financialYear?.[0]?.code as string) ||
        '';
      const year = typeof rawYear === 'string' ? rawYear.trim() : '';
      this._year.set(year);
      if (year) {
        this.persistToStorage(SESSION_STORAGE_KEYS.YEAR, year);
      }

      // 8. Language hydration
      const rawLanguage =
        this.readStorage<string>(SESSION_STORAGE_KEYS.LANGUAGE) ||
        localStorage.getItem(LEGACY_STORAGE_KEYS.LANGUAGE_CODE) ||
        activeUser?.defaultLanguage ||
        DEFAULT_LANGUAGE;
      const language = isNonEmptyString(rawLanguage) ? rawLanguage.toLowerCase() : DEFAULT_LANGUAGE;
      this._language.set(language);
      this.persistToStorage(SESSION_STORAGE_KEYS.LANGUAGE, language);

      // 9. Permissions & Theme
      const rawPermissions = this.readStorage<string[]>(SESSION_STORAGE_KEYS.PERMISSIONS, true);
      if (Array.isArray(rawPermissions)) {
        const cleanPermissions = rawPermissions.filter((p): p is string => typeof p === 'string');
        this._permissions.set(Object.freeze(cleanPermissions));
      }

      const rawTheme = this.readStorage<ThemeSettings>(SESSION_STORAGE_KEYS.THEME, true);
      if (isRecord(rawTheme) && typeof rawTheme['darkMode'] === 'boolean') {
        this._theme.set(rawTheme as unknown as ThemeSettings);
      }

      // 10. Language choices hydration
      const rawLangData =
        this.readStorage<BackendLanguageItem[]>(SESSION_STORAGE_KEYS.LANGUAGE_DATA, true) ||
        (Array.isArray(rawLoginInfo?.languageData) ? rawLoginInfo.languageData : null) ||
        (Array.isArray(activeUser?.languageData) ? activeUser.languageData : null);
      if (Array.isArray(rawLangData) && rawLangData.length > 0) {
        this._languageData.set(Object.freeze(rawLangData));
      }
    } catch {
      // Safe fallback on storage corruption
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

  private readStorage<T>(key: string, parseAsJson = false): T | null {
    if (!this.isBrowser) return null;

    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;

      try {
        const parsed = JSON.parse(raw);
        return parsed as T;
      } catch {
        // If it was expected to be JSON or looks like serialized JSON, reject malformed data
        if (parseAsJson || raw.trim().startsWith('{') || raw.trim().startsWith('[')) {
          return null;
        }
        return raw as unknown as T;
      }
    } catch {
      return null;
    }
  }

  /**
   * Sets up cross-tab synchronization with storage events.
   * Strictly avoids write-back loops by modifying only internal signals.
   */
  private setupStorageEventListener(): void {
    if (!this.isBrowser || typeof window === 'undefined') return;

    window.addEventListener('storage', (event: StorageEvent) => {
      // 1. Synchronize logout across tabs
      if (
        (event.key === SESSION_STORAGE_KEYS.TOKEN || event.key === LEGACY_STORAGE_KEYS.TOKEN) &&
        !event.newValue
      ) {
        this.clearInMemoryState();
        return;
      }

      // 2. Synchronize login across tabs
      if (
        (event.key === SESSION_STORAGE_KEYS.TOKEN || event.key === LEGACY_STORAGE_KEYS.TOKEN) &&
        event.newValue
      ) {
        this.hydrateFromStorage();
        return;
      }

      // 3. Synchronize user updates across tabs
      if (event.key === SESSION_STORAGE_KEYS.USER || event.key === LEGACY_STORAGE_KEYS.USER_DATA) {
        if (!event.newValue) {
          this._user.set(null);
        } else {
          try {
            const parsed = JSON.parse(event.newValue);
            if (isValidUserProfile(parsed)) this._user.set(parsed);
          } catch { }
        }
      }

      // 4. Synchronize company changes across tabs
      if (
        event.key === SESSION_STORAGE_KEYS.COMPANY ||
        event.key === LEGACY_STORAGE_KEYS.COMPANY_ID
      ) {
        const comp = this.readStorage<CompanyContext>(SESSION_STORAGE_KEYS.COMPANY, true);
        if (comp && isValidContext(comp)) {
          this._activeCompany.set(comp);
        } else {
          const cId = localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_ID);
          const cName = localStorage.getItem(LEGACY_STORAGE_KEYS.COMPANY_NAME) || '';
          if (isNonEmptyString(cId)) {
            this._activeCompany.set({ id: cId, name: cName });
          } else {
            this._activeCompany.set(null);
          }
        }
      }

      // 5. Synchronize client changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.CLIENT) {
        const cl = this.readStorage<ClientContext>(SESSION_STORAGE_KEYS.CLIENT, true);
        if (cl && isValidContext(cl)) {
          this._activeClient.set(cl);
        } else {
          this._activeClient.set(null);
        }
      }

      // 6. Synchronize branch changes across tabs
      if (
        event.key === SESSION_STORAGE_KEYS.BRANCH ||
        event.key === LEGACY_STORAGE_KEYS.BRANCH_ID
      ) {
        const br = this.readStorage<BranchContext>(SESSION_STORAGE_KEYS.BRANCH, true);
        if (br && isValidContext(br)) {
          this._activeBranch.set(br);
        } else {
          const bId = localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_ID);
          const bName = localStorage.getItem(LEGACY_STORAGE_KEYS.BRANCH_NAME) || '';
          if (isNonEmptyString(bId)) {
            this._activeBranch.set({ id: bId, name: bName });
          } else {
            this._activeBranch.set(null);
          }
        }
      }

      // 7. Synchronize role changes across tabs
      if (
        event.key === SESSION_STORAGE_KEYS.ROLE ||
        event.key === LEGACY_STORAGE_KEYS.ROLE
      ) {
        const role = this.readStorage<RoleContext>(SESSION_STORAGE_KEYS.ROLE, true);
        if (role && isValidContext(role)) {
          this._activeRole.set(role);
        } else {
          const legacyRoleObj = this.readStorage<{ roleId?: string; role?: string }>(
            LEGACY_STORAGE_KEYS.ROLE,
            true,
          );
          if (legacyRoleObj && isNonEmptyString(legacyRoleObj.roleId)) {
            this._activeRole.set({ id: legacyRoleObj.roleId, name: legacyRoleObj.role || '' });
          } else {
            this._activeRole.set(null);
          }
        }
      }

      // 8. Synchronize year changes across tabs
      if (
        event.key === SESSION_STORAGE_KEYS.YEAR ||
        event.key === LEGACY_STORAGE_KEYS.YEAR
      ) {
        this._year.set(typeof event.newValue === 'string' ? event.newValue.trim() : '');
      }

      // 9. Synchronize language changes across tabs
      if (
        event.key === SESSION_STORAGE_KEYS.LANGUAGE ||
        event.key === LEGACY_STORAGE_KEYS.LANGUAGE_CODE
      ) {
        this._language.set(event.newValue || DEFAULT_LANGUAGE);
      }

      // 10. Synchronize permissions across tabs
      if (event.key === SESSION_STORAGE_KEYS.PERMISSIONS) {
        if (!event.newValue) {
          this._permissions.set([]);
        } else {
          try {
            const parsed = JSON.parse(event.newValue);
            if (Array.isArray(parsed)) {
              this._permissions.set(Object.freeze(parsed.filter((p): p is string => typeof p === 'string')));
            }
          } catch { }
        }
      }

      // 11. Synchronize theme across tabs
      if (event.key === SESSION_STORAGE_KEYS.THEME) {
        if (event.newValue) {
          try {
            const parsed = JSON.parse(event.newValue);
            if (isRecord(parsed) && typeof parsed['darkMode'] === 'boolean') {
              this._theme.set(parsed as unknown as ThemeSettings);
            }
          } catch { }
        }
      }
    });
  }
}
