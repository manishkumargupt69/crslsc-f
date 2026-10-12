import { Injectable, computed, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { TokenService } from './token.service';
import { LoginInfo } from './auth.models';
import { SessionFacade } from '@/core/session/session.facade';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { SessionContextService } from '@/core/session/session-context.service';

@Injectable({ providedIn: 'root' })
export class CoreAuthService {
  private readonly tokenService = inject(TokenService);
  private readonly sessionFacade = inject(SessionFacade);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly sessionCtx = inject(SessionContextService);

  readonly loginInfo = this.tokenService.loginInfo;
  readonly isAuthenticated = this.tokenService.isAuthenticated;
  readonly accessToken = this.tokenService.accessToken;

  readonly isAuthenticated$ = toObservable(this.isAuthenticated);
  readonly loginInfo$ = toObservable(this.loginInfo);

  readonly userData = computed(() => this.loginInfo()?.userData ?? null);

  hydrateFromStorage(): void {
    this.tokenService.hydrateFromStorage();
    this.sessionCtx.hydrateFromStorage();
  }

  /**
   * Apply login info received from a cross-tab broadcast or token refresh.
   * Saves loginInfo + userData to localStorage and refreshes all context signals
   * so that the interceptor immediately reads the correct values.
   */
  applyLoginInfo(loginInfo: LoginInfo): void {
    this.tokenService.setLoginInfo(loginInfo);
    // Persist userData separately — many parts of the app read localStorage['userData']
    if (loginInfo.userData) {
      this.sessionFacade.saveUserData(loginInfo.userData);
    }
    // Context keys (company/branch/role/year) were cleared by clearSession();
    // hydrate from the now-saved loginInfo so signals are consistent.
    this.sessionCtx.hydrateFromStorage();
  }

  clearSession(): void {
    this.tokenService.clear();
    this.sessionFacade.clear();          // calls localStorage.clear()
    this.roleManagementService.clearUserRoles();
    this.sessionCtx.clearContext();      // reset all context signals
  }
}
