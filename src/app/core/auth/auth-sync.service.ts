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
import { environment } from 'src/environment/environment';
import { LOGOUT_ENDPOINTS } from '@/apiEndPoint';
import {
  SessionContextService,
  CtxCompanyPayload,
  CtxBranchPayload,
  CtxRolePayload,
  CtxYearPayload,
  CtxLanguagePayload,
  CtxThemePayload,
} from '@/core/session/session-context.service';

const CHANNEL_NAME = 'csrlsc.auth.sync.v1';
const IDLE_HEARTBEAT_KEY = 'csrlsc.auth.idle.heartbeat';
const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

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
export class AuthSyncService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);
  private readonly auth = inject(CoreAuthService);
  private readonly translationService = inject(TranslationService);
  private readonly indexedDb = inject(IndexedDbStoreService);
  private readonly sessionCtx = inject(SessionContextService);

  private channel: BroadcastChannel | null = null;
  private sseSource: EventSource | null = null;
  private readonly tabId = this.resolveTabId();
  private lastHandledEventId: string | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private configuredIdleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS;
  private started = false;
  private warned = new Set<string>();

  private onChannelMessage: ((ev: MessageEvent<unknown>) => void) | null = null;
  private readonly idleListeners: Array<{
    target: Window | Document;
    type: string;
    listener: EventListenerOrEventListenerObject;
    options?: AddEventListenerOptions | boolean;
  }> = [];

  init(options?: { idleTimeoutMs?: number }): void {
    if (this.started) return;
    this.started = true;
    if (!isPlatformBrowser(this.platformId)) return;

    // CRITICAL: completely skip auth sync for public form routes.
    // Public forms are standalone, independent flows and must never interact
    // with the authenticated application's auth state.
    if (this.isPublicRoute(window.location.pathname)) return;

    // BroadcastChannel and SSE both work on plain HTTP — no secure context required.
    // The only HTTP risk is mixed content: if the frontend is ever served over HTTPS
    // while the backend SSE endpoint is HTTP, the browser will block the SSE request.
    // In that case, BroadcastChannel still handles cross-tab sync without any issues.
    if (!window.isSecureContext) {
      this.warnOnce(
        'non-secure-context',
        'Auth sync: running on a non-secure (HTTP) origin. ' +
        'BroadcastChannel cross-tab sync works normally. ' +
        'SSE will be blocked only if the frontend is later moved to HTTPS while the API remains HTTP (mixed content). ' +
        'For production, serve both frontend and API over HTTPS.'
      );
    }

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
    if (!this.channel) {
      this.warnOnce(
        'no-broadcastchannel',
        'Auth sync: BroadcastChannel is unavailable/blocked in this browser/context, so multi-tab auth sync is disabled.'
      );
    }
    this.configuredIdleTimeoutMs = options?.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
    this.setupIdleSync(this.configuredIdleTimeoutMs);

    // If already authenticated on page load (e.g. page refresh), re-open SSE.
    const existingToken = this.auth.accessToken();
    if (existingToken) {
      this.initSse(existingToken);
    }

    // Wait for the first real navigation; during bootstrap `router.url` can be `/` briefly even on deep links.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        take(1)
      )
      .subscribe(() => this.ensureRouteForCurrentAuthState());
  }

  /**
   * Opens a Server-Sent Events connection for server-triggered logout.
   * Must only be called for authenticated application users — never for public-form routes.
   * Safe to call multiple times; closes any existing connection first.
   */
  initSse(token: string): void {
    // TODO: Re-enable once the backend SSE endpoint is ready.
    return;

    if (!isPlatformBrowser(this.platformId)) return;
    if (!token) return;
    if (this.isPublicRoute(window.location.pathname)) return;

    this.closeSse();

    const baseUrl = environment.baseUrls['api'];
    const url = `${baseUrl}${LOGOUT_ENDPOINTS.SSE_EVENTS}?token=${encodeURIComponent(token)}`;

    try {
      const source = new EventSource(url);

      source.addEventListener('logout', () => {
        // SSE fires in this tab only — broadcast so all other tabs also logout.
        this.zone.run(() => this.logoutUser('server-triggered'));
      });

      // Close on ANY error (404, network failure, CORS, etc.).
      // EventSource retries by default even on 4xx responses, which would spam
      // the server with 404 requests when the SSE endpoint is not yet available.
      // BroadcastChannel is the primary cross-tab mechanism and works independently.
      source.addEventListener('error', () => {
        this.closeSse();
      });

      this.sseSource = source;
    } catch {
      // EventSource not supported or failed to open; SSE fallback unavailable.
    }
  }

  /** Closes the current SSE connection without triggering logout. */
  closeSse(): void {
    if (this.sseSource) {
      try {
        this.sseSource.close();
      } catch {
        // ignore
      }
      this.sseSource = null;
    }
  }

  /**
   * Unified logout handler. Single exit point for all logout paths.
   *
   * @param reason   Debug label (e.g. 'manual', 'cross-tab', 'server-triggered', 'unauthorized')
   * @param options.skipBroadcast  Set to true when this tab is RECEIVING a logout event
   *   from another tab or SSE propagation is already complete — prevents a
   *   re-broadcast loop where every receiving tab broadcasts back to all others.
   */
  logoutUser(reason?: string, options?: { skipBroadcast?: boolean }): void {
    if (!isPlatformBrowser(this.platformId)) return;

    // 1. Clear all auth tokens, session, role state, and context signals
    this.auth.clearSession();  // calls sessionFacade.clear() + sessionCtx.clearContext()

    // 2. Clear language/i18n cache
    void this.translationService.clearAllLanguagesOnLogout();

    // 3. Clear chat conversation history from IndexedDB
    void this.indexedDb.clearStore(CHAT_CONVERSATIONS_STORE);

    // 4. Close SSE connection
    this.closeSse();

    // 5. Broadcast to other tabs — only when THIS tab is the logout initiator.
    //    Cross-tab receivers must pass skipBroadcast: true to avoid an infinite
    //    re-broadcast chain across all open tabs.
    if (!options?.skipBroadcast) {
      this.broadcastLogout();
    }

    // 6. Navigate to login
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

  pingIdle(): void {
    this.emit<AuthSyncEvent>({
      id: randomId(),
      type: 'auth/idle/ping',
      atEpochMs: nowEpochMs(),
      sourceTabId: this.tabId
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
    } catch (err) {
      this.channel = null;
      this.onChannelMessage = null;
      this.warnOnce(
        'broadcastchannel-failed',
        `Auth sync: BroadcastChannel init failed; multi-tab auth sync is disabled. (${String(
          (err as Error | undefined)?.message ?? err
        )})`
      );
    }
  }

  private warnOnce(key: string, message: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    // eslint-disable-next-line no-console
    console.warn(message);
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
            // The originating tab's saveLoginInfo() already called localStorage.clear()
            // and saved fresh loginInfo + userData before broadcasting.  We must NOT
            // call clearSession() here because localStorage is shared between tabs —
            // clearing it in this tab would briefly wipe the originating tab's data too.
            // Sync in-memory token state from the broadcast payload.
            this.auth.applyLoginInfo(payload);
            this.sessionCtx.clearContext();
            // Force a full page reload so the topbar, company/branch/role lists,
            // profile image, and all user-specific components re-initialize correctly
            // for the new user.  window.location.href is used instead of the Angular
            // router so the entire application bootstraps fresh.
            window.location.href = '/dashboards';
          }
          break;
        }
        case 'auth/logout': {
          // Receiving tab: skipBroadcast=true prevents a re-broadcast loop.
          // Tab A broadcasts → Tab B receives and logs out locally (no re-broadcast).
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
        case 'auth/idle/ping': {
          this.resetIdleTimerFromHeartbeat();
          break;
        }
        case 'auth/idle/timeout': {
          // Receiving tab: skipBroadcast=true for the same reason as auth/logout.
          this.logoutUser('idle-timeout', { skipBroadcast: true });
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

  private setupIdleSync(idleTimeoutMs: number): void {
    const bump = () => this.bumpIdleHeartbeat();
    this.addIdleListener(window, 'mousemove', bump, { passive: true });
    this.addIdleListener(window, 'keydown', bump);
    this.addIdleListener(window, 'click', bump, { passive: true });
    const onVisibility = () => {
      if (document.visibilityState === 'visible') bump();
    };
    this.addIdleListener(document, 'visibilitychange', onVisibility);

    this.resetIdleTimer(idleTimeoutMs);
    this.bumpIdleHeartbeat();
  }

  private bumpIdleHeartbeat(): void {
    try {
      localStorage.setItem(IDLE_HEARTBEAT_KEY, String(nowEpochMs()));
    } catch {
      // ignore
    }
    this.resetIdleTimerFromHeartbeat();
  }

  private resetIdleTimerFromHeartbeat(): void {
    this.resetIdleTimer(this.configuredIdleTimeoutMs);
  }

  private resetIdleTimer(timeoutMs: number): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (!this.auth.isAuthenticated()) return;
      this.emit<AuthSyncEvent>({
        id: randomId(),
        type: 'auth/idle/timeout',
        atEpochMs: nowEpochMs(),
        sourceTabId: this.tabId
      });
    }, timeoutMs);
  }

  private addIdleListener(
    target: Window | Document,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean
  ): void {
    target.addEventListener(type, listener, options);
    this.idleListeners.push({ target, type, listener, options });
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
    for (const { target, type, listener, options } of this.idleListeners) {
      target.removeEventListener(type, listener, options);
    }
    this.idleListeners.length = 0;

    this.closeSse();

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
