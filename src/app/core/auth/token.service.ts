import { Injectable, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { LoginInfo } from './auth.models';

const LOGIN_INFO_KEY = 'loginInfo';
const SESSION_LOGIN_INFO_KEY = 'tms.session.loginInfo';
const REMEMBER_ME_KEY = 'tms.auth.rememberMe';

function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly loginInfoSig = signal<LoginInfo | null>(null);
  readonly loginInfo = this.loginInfoSig.asReadonly();

  readonly isAuthenticated = computed(() => Boolean(this.loginInfoSig()?.token));
  readonly accessToken = computed(() => this.loginInfoSig()?.token ?? null);
  readonly refreshToken = computed(() => this.loginInfoSig()?.refreshToken ?? null);

  hydrateFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const rememberMe = localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
    const loginInfo = rememberMe
      ? safeJsonParse<LoginInfo>(localStorage.getItem(LOGIN_INFO_KEY))
      : safeJsonParse<LoginInfo>(sessionStorage.getItem(SESSION_LOGIN_INFO_KEY)) ??
        safeJsonParse<LoginInfo>(localStorage.getItem(LOGIN_INFO_KEY));
    this.loginInfoSig.set(loginInfo);
  }

  setLoginInfo(loginInfo: LoginInfo, options?: { rememberMe?: boolean }): void {
    if (isPlatformBrowser(this.platformId)) {
      const rememberMe = options?.rememberMe ?? localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
      localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
      if (rememberMe) {
        localStorage.setItem(LOGIN_INFO_KEY, JSON.stringify(loginInfo));
        sessionStorage.removeItem(SESSION_LOGIN_INFO_KEY);
      } else {
        sessionStorage.setItem(SESSION_LOGIN_INFO_KEY, JSON.stringify(loginInfo));
        // Still mirror to localStorage for cross-tab sync and initial bootstrapping.
        localStorage.setItem(LOGIN_INFO_KEY, JSON.stringify(loginInfo));
      }
    }
    this.loginInfoSig.set(loginInfo);
  }

  clear(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(LOGIN_INFO_KEY);
      localStorage.removeItem(REMEMBER_ME_KEY);
      sessionStorage.removeItem(SESSION_LOGIN_INFO_KEY);
    }
    this.loginInfoSig.set(null);
  }
}
