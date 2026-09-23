import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import {
  BranchContext,
  ClientContext,
  CompanyContext,
  SessionData,
  SESSION_STORAGE_KEYS,
  ThemeSettings,
  UserProfile,
} from './session.models';

const DEFAULT_THEME: ThemeSettings = {
  darkMode: false,
};

const DEFAULT_LANGUAGE = 'en';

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
  readonly permissions = this._permissions.asReadonly();
  readonly theme = this._theme.asReadonly();
  readonly language = this._language.asReadonly();
  readonly isHydrated = this._isHydrated.asReadonly();

  // ── Computed Signals ────────────────────────────────────────────────────────
  readonly isAuthenticated = computed(() => !!this._token());
  readonly companyId = computed(() => this._activeCompany()?.id ?? null);
  readonly clientId = computed(() => this._activeClient()?.id ?? null);
  readonly branchId = computed(() => this._activeBranch()?.id ?? null);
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
    if (data.permissions !== undefined) {
      this.setPermissions(data.permissions);
    }
    if (data.language !== undefined) {
      this.setLanguage(data.language);
    }
    if (data.theme !== undefined) {
      this.setTheme(data.theme);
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
      localStorage.removeItem(SESSION_STORAGE_KEYS.PERMISSIONS);
      localStorage.removeItem(SESSION_STORAGE_KEYS.THEME);
      localStorage.removeItem(SESSION_STORAGE_KEYS.LANGUAGE);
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
      const token = this.readStorage<string>(SESSION_STORAGE_KEYS.TOKEN);
      const refreshToken = this.readStorage<string>(SESSION_STORAGE_KEYS.REFRESH_TOKEN);
      const user = this.readStorage<UserProfile>(SESSION_STORAGE_KEYS.USER);
      const company = this.readStorage<CompanyContext>(SESSION_STORAGE_KEYS.COMPANY);
      const client = this.readStorage<ClientContext>(SESSION_STORAGE_KEYS.CLIENT);
      const branch = this.readStorage<BranchContext>(SESSION_STORAGE_KEYS.BRANCH);
      const permissions = this.readStorage<string[]>(SESSION_STORAGE_KEYS.PERMISSIONS);
      const theme = this.readStorage<ThemeSettings>(SESSION_STORAGE_KEYS.THEME);
      const language = this.readStorage<string>(SESSION_STORAGE_KEYS.LANGUAGE);

      if (token) this._token.set(token);
      if (refreshToken) this._refreshToken.set(refreshToken);
      if (user) this._user.set(user);
      if (company) this._activeCompany.set(company);
      if (client) this._activeClient.set(client);
      if (branch) this._activeBranch.set(branch);
      if (permissions) this._permissions.set(Object.freeze(permissions));
      if (theme) this._theme.set(theme);
      if (language) this._language.set(language);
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
      if (event.key === SESSION_STORAGE_KEYS.COMPANY) {
        const company = event.newValue ? (JSON.parse(event.newValue) as CompanyContext) : null;
        this._activeCompany.set(company);
      }
      // Synchronize client changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.CLIENT) {
        const client = event.newValue ? (JSON.parse(event.newValue) as ClientContext) : null;
        this._activeClient.set(client);
      }
      // Synchronize branch changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.BRANCH) {
        const branch = event.newValue ? (JSON.parse(event.newValue) as BranchContext) : null;
        this._activeBranch.set(branch);
      }
      // Synchronize language changes across tabs
      if (event.key === SESSION_STORAGE_KEYS.LANGUAGE) {
        this._language.set(event.newValue || DEFAULT_LANGUAGE);
      }
    });
  }
}
