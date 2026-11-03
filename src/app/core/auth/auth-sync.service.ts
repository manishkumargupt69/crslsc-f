import { Injectable, NgZone, OnDestroy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { CoreAuthService } from './auth.service';
import { AuthSyncEvent, AuthTokens, LoginInfo } from './auth.models';
import { filter, take } from 'rxjs/operators';
import { NavigationEnd } from '@angular/router';
import { TranslationService } from '@/core/i18n/translation.service';
import { IndexedDbStoreService, CHAT_CONVERSATIONS_STORE } from '@/core/i18n/indexeddb-store.service';
import {
  SessionContextService,
  CtxCompanyPayload,
  CtxBranchPayload,
  CtxRolePayload,
  CtxYearPayload,
  CtxLanguagePayload,
  CtxThemePayload,
} from '@/core/session/session-context.service';

const CHANNEL_NAME = 'tms.auth.sync.v1';

/** Routes that are fully public and must never receive auth sync logic. */
const PUBLIC_ROUTE_PREFIXES = ['/public-form'];

function nowEpochMs(): number {
  return Date.now();
}

function randomId(): string {
  // Crypto may be unavailable in older browsers; keep a safe fallback.
  const cryptoObj = globalThis.crypto as Crypto | undefined;
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID();
  return `${Math.random().toString(16).slice(2)}-${nowEpochMs()}`;
}

@Injectable({ providedIn: 'root' })
export class AuthSyncService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);
  private readonly auth = inject(CoreAuthService);
  private readonly translationService = inject(TranslationService);
  private readonly indexedDb = inject(IndexedDbStoreService);
  private readonly sessionCtx = inject(SessionContextService);

  private channel: BroadcastChannel | null = null;
  private readonly tabId = this.resolveTabId();
  private lastHandledEventId: string | null = null;
  private started = false;

  private onChannelMessage: ((ev: MessageEvent<unknown>) => void) | null = null;

  init(): void {
    if (this.started) return;
    this.started = true;
    if (!isPlatformBrowser(this.platformId)) return;

    // CRITICAL: completely skip auth sync for public form routes.
    // Public forms are standalone, independent flows and must never interact
    // with the authenticated application's auth state.
    if (this.isPublicRoute(window.location.pathname)) return;

    this.auth.hydrateFromStorage();
    // Hydrate context signals (company/branch/role/year/language) from localStorage.
    this.sessionCtx.hydrateFromStorage();
    // Register the broadcast callback so SessionContextService can emit ctx events
    // through this channel without creating a circular DI dependency.
    this.sessionCtx.registerBroadcast((type, payload) => {
      this.emit<AuthSyncEvent>({
        id: randomId(),
        type: type as AuthSyncEvent['type'],
        atEpochMs: nowEpochMs(),
        sourceTabId: this.tabId,
        payload,
      });
    });
    this.setupBroadcastChannel();

    // Wait for the first real navigation; during bootstrap router.url can be / briefly even on deep links.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        take(1)
      )
      .subscribe(() => this.ensureRouteForCurrentAuthState());
  }

  /** No-op retained for backwards compatibility with any external callers */
  initSse(_token?: string): void {}
  closeSse(): void {}

  /**
   * Unified logout handler. Single exit point for all logout paths.
   *
   * @param reason   Debug label (e.g. 'manual', 'cross-tab', 'unauthorized')
   * @param options.skipBroadcast  Set to true when this tab is RECEIVING a logout event
   *   from another tab — prevents a re-broadcast loop.
   */
  logoutUser(reason?: string, options?: { skipBroadcast?: boolean }): void {
    if (!isPlatformBrowser(this.platformId)) return;

    // 1. Clear all auth tokens, session, role state, and context signals
    this.auth.clearSession();  // calls sessionFacade.clear() + sessionCtx.clearContext()

    // 2. Clear language/i18n cache
    void this.translationService.clearAllLanguagesOnLogout();

    // 3. Clear chat conversation history from IndexedDB
    void this.indexedDb.clearStore(CHAT_CONVERSATIONS_STORE);

    // 4. Broadcast to other tabs — only when THIS tab is the logout initiator.
    if (!options?.skipBroadcast) {
      this.broadcastLogout();
    }

    // 5. Navigate to login
    this.zone.run(() => void this.router.navigateByUrl('/auth/login'));
  }

  broadcastLogin(loginInfo: LoginInfo): void {
    this.emit<AuthSyncEvent<LoginInfo>>({
      id: randomId(),
      type: 'auth/login',
      atEpochMs: nowEpochMs(),
      sourceTabId: this.tabId,
      payload: loginInfo
    });
  }

  broadcastLogout(): void {
    this.emit<AuthSyncEvent>({
      id: randomId(),
      type: 'auth/logout',
      atEpochMs: nowEpochMs(),
      sourceTabId: this.tabId
    });
  }

  broadcastTokens(tokens: AuthTokens): void {
    this.emit<AuthSyncEvent<AuthTokens>>({
      id: randomId(),
      type: 'auth/tokens',
      atEpochMs: nowEpochMs(),
      sourceTabId: this.tabId,
      payload: tokens
    });
  }

  private resolveTabId(): string {
    try {
      const existing = sessionStorage.getItem('tms.auth.tabId');
      if (existing) return existing;
      const id = randomId();
      sessionStorage.setItem('tms.auth.tabId', id);
      return id;
    } catch {
      return randomId();
    }
  }

  private setupBroadcastChannel(): void {
    if (!('BroadcastChannel' in globalThis)) return;
    try {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.onChannelMessage = (ev: MessageEvent<unknown>) => this.handleIncoming(ev.data);
      this.channel.addEventListener('message', this.onChannelMessage);
    } catch {
      this.channel = null;
      this.onChannelMessage = null;
    }
  }

  private emit<T extends AuthSyncEvent>(event: T): void {
    if (!isPlatformBrowser(this.platformId)) return;
    // Prevent local re-processing loops.
    this.lastHandledEventId = event.id;

    try {
      this.channel?.postMessage(event);
    } catch {
      // ignore
    }
  }

  private handleIncoming(raw: unknown): void {
    if (!raw || typeof raw !== 'object') return;
    const event = raw as Partial<AuthSyncEvent>;
    if (!event.id || !event.type || !event.sourceTabId) return;
    if (event.sourceTabId === this.tabId) return;
    this.lastHandledEventId = event.id;

    // Never process cross-tab auth events on public-form routes.
    if (this.isPublicRoute(this.router.url) || this.isPublicRoute(window.location.pathname)) {
      return;
    }

    // Ensure router navigation happens inside Angular.
    this.zone.run(() => {
      switch (event.type) {
        case 'auth/login': {
          const payload = event.payload as LoginInfo | undefined;
          if (payload?.token) {
            this.auth.applyLoginInfo(payload);
            this.sessionCtx.clearContext();
            window.location.href = '/dashboards';
          }
          break;
        }
        case 'auth/logout': {
          this.logoutUser('cross-tab', { skipBroadcast: true });
          break;
        }
        // ── Context-switch events: keep localStorage + signals in sync across tabs ──
        case 'ctx/company': {
          const p = event.payload as CtxCompanyPayload | undefined;
          if (p) this.sessionCtx.applyCompany(p);
          break;
        }
        case 'ctx/branch': {
          const p = event.payload as CtxBranchPayload | undefined;
          if (p) this.sessionCtx.applyBranch(p);
          break;
        }
        case 'ctx/role': {
          const p = event.payload as CtxRolePayload | undefined;
          if (p) this.sessionCtx.applyRole(p);
          break;
        }
        case 'ctx/year': {
          const p = event.payload as CtxYearPayload | undefined;
          if (p) this.sessionCtx.applyYear(p);
          break;
        }
        case 'ctx/language': {
          const p = event.payload as CtxLanguagePayload | undefined;
          if (p) this.sessionCtx.applyLanguage(p);
          break;
        }
        case 'ctx/theme': {
          const p = event.payload as CtxThemePayload | undefined;
          if (p) this.sessionCtx.notifyThemeChange(p);
          break;
        }
        case 'auth/tokens': {
          const payload = event.payload as AuthTokens | undefined;
          if (payload?.accessToken) {
            const current = this.auth.loginInfo() ?? {};
            const currentRecord: Record<string, unknown> =
              typeof current === 'object' && current ? (current as Record<string, unknown>) : {};
            this.auth.applyLoginInfo({
              ...currentRecord,
              token: payload.accessToken,
              refreshToken:
                payload.refreshToken ??
                (typeof currentRecord['refreshToken'] === 'string' ? currentRecord['refreshToken'] : undefined),
              expiresAt:
                payload.expiresAtEpochMs ??
                (typeof currentRecord['expiresAt'] === 'number' ? currentRecord['expiresAt'] : undefined)
            });
          }
          break;
        }
        default:
          break;
      }
    });
  }

  /** Returns true when the given pathname belongs to a public (non-authenticated) route. */
  private isPublicRoute(path: string): boolean {
    return PUBLIC_ROUTE_PREFIXES.some((prefix) => (path || '').startsWith(prefix));
  }

  private ensureRouteForCurrentAuthState(): void {
    const url = this.router.url || '/';

    // Authenticated: do NOT force navigation on refresh (preserve deep-links).
    // Only normalize the root path to the default landing page.
    if (this.auth.isAuthenticated() && url === '/') {
      void this.router.navigateByUrl('/dashboards');
      return;
    }

    // Unauthenticated: ensure user lands on login (guards may also do this).
    if (!this.auth.isAuthenticated() && !url.startsWith('/auth') && !url.startsWith('/public-form')) {
      const returnUrl = url;
      void this.router.navigate(['/auth/login'], { queryParams: { returnUrl } });
    }
  }

  ngOnDestroy(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    if (this.channel) {
      if (this.onChannelMessage) {
        this.channel.removeEventListener('message', this.onChannelMessage);
        this.onChannelMessage = null;
      }
      try {
        this.channel.close();
      } catch {
        // ignore
      }
      this.channel = null;
    }
  }
}
