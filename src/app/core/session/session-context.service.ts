import { Injectable, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { Subject } from 'rxjs';
import { ListStateService } from '@/shared/services/list-state.service';

/**
 * Canonical localStorage / sessionStorage key names used across the entire
 * application.  Import this constant everywhere instead of repeating raw strings.
 */
export const SESSION_KEYS = Object.freeze({
  LOGIN_INFO:    'loginInfo',
  USER_DATA:     'userData',
  PROFILE_IMAGE: 'ProfileImage',
  COMPANY_ID:    'selectCompanyId',
  COMPANY_NAME:  'selectedCompany',
  BRANCH_ID:     'selectBranchId',
  BRANCH_CODE:   'selectedBranch',
  /** JSON: { roleId: string; role: string } */
  ROLE:          'selectedRole',
  YEAR:          'selectedYear',
  LANGUAGE_CODE: 'selectedLanguageCode',
} as const);

// ── Cross-tab broadcast payload shapes ──────────────────────────────────────
export interface CtxCompanyPayload  { companyId: string;  companyName: string; }
export interface CtxBranchPayload   { branchId: string;   branchCode: string;  }
export interface CtxRolePayload     { roleId: string;     role: string;        }
export interface CtxYearPayload     { year: string; }
export interface CtxLanguagePayload { languageCode: string; }

/** Theme fields persisted in userData and broadcast on change. */
export interface CtxThemePayload {
  primary?: string;
  surface?: string | null;
  darkTheme?: boolean;
  menuTheme?: string;
  topbarTheme?: string;
  menuMode?: string;
  menuProfilePosition?: string;
  fontFamily?: string;
}

/**
 * SessionContextService — single source of truth for all session context.
 *
 * Responsibilities:
 *  - Owns the canonical localStorage key names (SESSION_KEYS).
 *  - Exposes Angular signals for every context value so that components and
 *    services can react without reading localStorage directly.
 *  - Persists every change to localStorage atomically.
 *  - Broadcasts every *user-initiated* change to other tabs via the callback
 *    registered by AuthSyncService (avoids circular DI).
 *  - Provides apply*() methods (no re-broadcast) for incoming cross-tab events.
 *  - clearContext() resets all signals after localStorage.clear() (logout / login).
 *
 * Usage:
 *   - User action  → call setXxx(value, true)   → localStorage + signal + broadcast
 *   - Initialise   → call setXxx(value, false)  → localStorage + signal only
 *   - Cross-tab    → call applyXxx(payload)     → localStorage + signal, no broadcast
 */
@Injectable({ providedIn: 'root' })
export class SessionContextService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly listStateService = inject(ListStateService);

  // ── Reactive signals ──────────────────────────────────────────────────────
  readonly companyId    = signal<string>('');
  readonly companyName  = signal<string>('');
  readonly branchId     = signal<string>('');
  readonly branchCode   = signal<string>('');
  readonly roleId       = signal<string>('');
  readonly roleName     = signal<string>('');
  readonly year         = signal<string>('');
  readonly languageCode = signal<string>('');

  /**
   * Broadcast callback injected by AuthSyncService to avoid circular DI.
   * Call registerBroadcast() once during app init.
   */
  private _broadcast: ((type: string, payload: unknown) => void) | null = null;

  /**
   * Emits when a ctx/theme event arrives from another tab.
   * AppConfigurator subscribes to this to apply the theme locally.
   */
  readonly themeChanged$ = new Subject<CtxThemePayload>();

  registerBroadcast(fn: (type: string, payload: unknown) => void): void {
    this._broadcast = fn;
  }

  // ── Hydrate from localStorage ─────────────────────────────────────────────

  /**
   * Populate all signals from the current localStorage state.
   * Call this on app init and after any localStorage.clear() + fresh save.
   */
  hydrateFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.companyId.set(   localStorage.getItem(SESSION_KEYS.COMPANY_ID)    ?? '');
    this.companyName.set( localStorage.getItem(SESSION_KEYS.COMPANY_NAME)  ?? '');
    this.branchId.set(    localStorage.getItem(SESSION_KEYS.BRANCH_ID)     ?? '');
    this.branchCode.set(  localStorage.getItem(SESSION_KEYS.BRANCH_CODE)   ?? '');
    this.year.set(        localStorage.getItem(SESSION_KEYS.YEAR)          ?? '');
    this.languageCode.set(localStorage.getItem(SESSION_KEYS.LANGUAGE_CODE) ?? '');
    try {
      const raw = localStorage.getItem(SESSION_KEYS.ROLE);
      const parsed = raw ? (JSON.parse(raw) as { roleId?: string; role?: string }) : null;
      this.roleId.set(  parsed?.roleId ?? '');
      this.roleName.set(parsed?.role   ?? '');
    } catch {
      this.roleId.set('');
      this.roleName.set('');
    }
  }

  // ── Setters (localStorage + signal + optional broadcast) ──────────────────

  setCompany(id: string, name: string, broadcast = false): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.listStateService.clearAll();
    localStorage.setItem(SESSION_KEYS.COMPANY_ID,   id   || '');
    localStorage.setItem(SESSION_KEYS.COMPANY_NAME, name || '');
    this.companyId.set(  id   || '');
    this.companyName.set(name || '');
    if (broadcast) this._broadcast?.('ctx/company', { companyId: id, companyName: name } satisfies CtxCompanyPayload);
  }

  setBranch(id: string, code: string, broadcast = false): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.listStateService.clearAll();
    localStorage.setItem(SESSION_KEYS.BRANCH_ID,   id   || '');
    localStorage.setItem(SESSION_KEYS.BRANCH_CODE, code || '');
    this.branchId.set(  id   || '');
    this.branchCode.set(code || '');
    if (broadcast) this._broadcast?.('ctx/branch', { branchId: id, branchCode: code } satisfies CtxBranchPayload);
  }

  setRole(id: string, name: string, broadcast = false): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.listStateService.clearAll();
    const roleObj: CtxRolePayload = { roleId: id || '', role: name || '' };
    localStorage.setItem(SESSION_KEYS.ROLE, JSON.stringify(roleObj));
    this.roleId.set(  id   || '');
    this.roleName.set(name || '');
    if (broadcast) this._broadcast?.('ctx/role', roleObj);
  }

  setYear(year: string, broadcast = false): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.listStateService.clearAll();
    localStorage.setItem(SESSION_KEYS.YEAR, year || '');
    this.year.set(year || '');
    if (broadcast) this._broadcast?.('ctx/year', { year } satisfies CtxYearPayload);
  }

  setLanguage(code: string, broadcast = false): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.listStateService.clearAll();
    localStorage.setItem(SESSION_KEYS.LANGUAGE_CODE, code || '');
    this.languageCode.set(code || '');
    if (broadcast) this._broadcast?.('ctx/language', { languageCode: code } satisfies CtxLanguagePayload);
  }

  // ── Apply from remote (no re-broadcast) ──────────────────────────────────

  applyCompany( p: CtxCompanyPayload):   void { this.setCompany( p.companyId,    p.companyName, false); }
  applyBranch(  p: CtxBranchPayload):    void { this.setBranch(  p.branchId,     p.branchCode,  false); }
  applyRole(    p: CtxRolePayload):      void { this.setRole(    p.roleId,        p.role,        false); }
  applyYear(    p: CtxYearPayload):      void { this.setYear(    p.year,                         false); }
  applyLanguage(p: CtxLanguagePayload):  void { this.setLanguage(p.languageCode,                 false); }

  /**
   * Broadcast a theme change to all other tabs (user-initiated changes only).
   * Call this after the API save succeeds in AppConfigurator.
   */
  broadcastTheme(themeData: CtxThemePayload): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this._broadcast?.('ctx/theme', themeData);
  }

  /**
   * Called by AuthSyncService when a ctx/theme event is received from another tab.
   * AppConfigurator subscribes to themeChanged$ to apply the update locally.
   */
  notifyThemeChange(payload: CtxThemePayload): void {
    this.themeChanged$.next(payload);
  }

  /**
   * Reset all signals to empty.  Call after localStorage.clear() so that
   * in-memory state stays consistent with the cleared storage.
   */
  clearContext(): void {
    this.listStateService.clearAll();
    this.companyId.set('');
    this.companyName.set('');
    this.branchId.set('');
    this.branchCode.set('');
    this.roleId.set('');
    this.roleName.set('');
    this.year.set('');
    this.languageCode.set('');
  }
}
