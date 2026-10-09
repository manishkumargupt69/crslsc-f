import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, Observable, of, tap, throwError } from 'rxjs';
import * as CryptoJS from 'crypto-js';
import { CLIENT_ENDPOINTS, LOGIN_ENDPOINTS, LOGOUT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { SessionStore, UserProfile } from '@/core/session';
import { RoleManagementService } from '@/core/services/role-management.service';
import { IndexedDbStoreService, TranslationService } from '@/core/i18n';
import { MenuService } from '@/pages/main/menu.service';
import { environment } from 'src/environment/environment';
import { AuthResponse, LoginCredentials } from './auth.models';

/**
 * Enterprise Authentication Service.
 * Follows AGENTS.md Rule 1 (Dependency Injection with inject()), Rule 2 (SessionStore Single Source of Truth),
 * and Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * Strictly communicates with backend API endpoints without hardcoded mock sessions.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly apiClient = inject(ApiClientService);
  private readonly sessionStore = inject(SessionStore);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly menuService = inject(MenuService);
  private readonly translationService = inject(TranslationService);
  private readonly indexedDbStore = inject(IndexedDbStoreService);
  private readonly router = inject(Router);

  /**
   * Encrypts password using AES-CBC matching backend decryption scheme.
   */
  private encryptPassword(password: string): { password: string; ivBase64: string } {
    const keyStr = (environment as any).secretKey || 'b5c721820ba59d6aca1f67b708b61452';
    const key = CryptoJS.enc.Utf8.parse(keyStr.padEnd(32, '0'));
    const iv = CryptoJS.lib.WordArray.random(16);
    const encrypted = CryptoJS.AES.encrypt(password, key, {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    });
    return {
      password: CryptoJS.enc.Base64.stringify(encrypted.ciphertext),
      ivBase64: CryptoJS.enc.Base64.stringify(iv),
    };
  }

  /**
   * Authenticates credentials with backend API.
   * On success, hydrates the central SessionStore with user profile, tokens, and permissions.
   */
  login(credentials: LoginCredentials): Observable<AuthResponse> {
    const cipher = this.encryptPassword(credentials.password);
    const payload = {
      userId: credentials.username,
      password: cipher.password,
      iv: cipher.ivBase64,
      detail: true,
    };

    return this.apiClient
      .post<any>(LOGIN_ENDPOINTS.LOGIN, payload)
      .pipe(
        map((response) => this.mapAuthResponse(response)),
        tap((authData) => {
          this.sessionStore.setSession({
            user: authData.user,
            token: authData.token,
            refreshToken: authData.refreshToken,
            company: authData.company,
            branch: authData.branch,
            role: authData.role,
            year: authData.year,
            language: authData.language,
            languageData: authData.languageData,
            permissions: authData.permissions,
          });

          // Hydrate RoleManagementService with backend-provided role & component hierarchy
          if (authData.rawRoles && authData.rawRoles.length > 0) {
            this.roleManagementService.setUserRoles(
              authData.rawRoles,
              authData.role?.id,
              authData.role?.name || authData.user?.defaultRoleName || '',
            );
          }

          // Fetch client details matching Jivonex post-login flow (POST client/search-client)
          if (authData.user?.clientId) {
            this.fetchClientDetails(authData.user.clientId);
          }
        }),
      );
  }

  /**
   * Fetches client organization metadata matching Jivonex client/search-client API flow.
   */
  fetchClientDetails(clientId: string | number): void {
    if (!clientId) return;
    const payload = {
      page: 1,
      limit: 1,
      filters: { clientId: Number(clientId) || clientId },
    };

    this.apiClient
      .post<any>(CLIENT_ENDPOINTS.GET_ALL, payload)
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        const body = res?.data ?? res;
        const list = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
        const client = list[0];
        if (client) {
          this.sessionStore.setActiveClient({
            id: String(client.id || client.clientId || ''),
            name: client.name || client.displayName || '',
            code: client.clientCode || '',
            displayName: client.displayName || client.name || '',
            logo: client.logo || '',
            clientAdminRoleId: client.clientAdminRoleId || '',
          });
        }
      });
  }

  /**
   * Switches the active role on the backend, updates RoleManagementService permissions
   * and refreshes the navigation menu without stale items.
   */
  switchRole(roleId: string | number): Observable<any> {
    return this.apiClient.post<any>(LOGIN_ENDPOINTS.SWITCH_ROLE, { roleId }).pipe(
      tap((response: any) => {
        const data = response?.data ?? response;
        if (data) {
          this.roleManagementService.switchRole(roleId, data);
          const lang = this.sessionStore.language() || 'en';
          if (Array.isArray(data.roleComponent) && data.roleComponent.length > 0) {
            void this.translationService.saveMenuRoleScoped(lang, roleId, data.roleComponent);
          }
        } else {
          this.roleManagementService.switchRole(roleId);
        }
        void this.indexedDbStore.clearAllTableSettings();
      }),
    );
  }

  /**
   * Updates user default preferences (company, branch, or role) via PUT user/update-user/{userId}.
   * Observed TMS payloads:
   *  - { defaultRoleId, defaultRoleName }
   *  - { defaultCompanyId, defaultCompanyName }
   *  - { defaultBranchId, defaultBranchName }
   */
  updateDefaultPreference(payload: {
    defaultRoleId?: string | null;
    defaultRoleName?: string | null;
    defaultCompanyId?: string | null;
    defaultCompanyName?: string | null;
    defaultBranchId?: string | null;
    defaultBranchName?: string | null;
  }): Observable<any> {
    const user = this.sessionStore.user();
    const userId = user?.id;
    if (!userId) {
      return throwError(() => new Error('User ID not available for preference update'));
    }

    return this.apiClient
      .put<any>(`${LOGIN_ENDPOINTS.UPDATE_USER_PROFILE}/${userId}`, payload)
      .pipe(
        tap(() => {
          const updatedUser: UserProfile = {
            ...user,
            ...payload,
          };
          this.sessionStore.setUser(updatedUser);

          if (typeof localStorage !== 'undefined') {
            try {
              const rawLogin = localStorage.getItem('loginInfo');
              if (rawLogin) {
                const parsedLogin = JSON.parse(rawLogin);
                if (parsedLogin?.userData) {
                  parsedLogin.userData = { ...parsedLogin.userData, ...payload };
                  localStorage.setItem('loginInfo', JSON.stringify(parsedLogin));
                }
              }
              const rawUser = localStorage.getItem('userData');
              if (rawUser) {
                const parsedU = JSON.parse(rawUser);
                localStorage.setItem('userData', JSON.stringify({ ...parsedU, ...payload }));
              }
            } catch {}
          }
        }),
      );
  }

  /**
   * Calls backend POST auth/change-language with { langCode } to retrieve translated UI labels and menu.
   */
  changeLanguage(payload: { langCode: string }): Observable<any> {
    return this.apiClient.post<any>(LOGIN_ENDPOINTS.CHANGE_LANGUAGE, payload);
  }

  /**
   * Retrieves active login sessions for the authenticated user.
   */
  getActiveSessions(): Observable<any> {
    return this.apiClient.get<any>(LOGOUT_ENDPOINTS.ACTIVE_SESSIONS);
  }

  /**
   * Revokes a specific active session.
   */
  logoutSession(sessionId: string | number): Observable<any> {
    return this.apiClient.post<any>(`${LOGOUT_ENDPOINTS.LOGOUT_SESSION}/${sessionId}`, {});
  }

  /**
   * Terminates all active sessions for the authenticated account.
   * On success, clears local authentication session and redirects to login.
   */
  logoutAllSessions(): Observable<any> {
    return this.apiClient.post<any>(LOGOUT_ENDPOINTS.LOGOUT_ALL_SESSIONS, {}).pipe(
      tap(() => {
        this.roleManagementService.clearUserRoles();
        this.menuService.clearMenu();
        this.sessionStore.clearSession();
        void this.indexedDbStore.clearAllTableSettings();
        void this.router.navigate(['/auth/login']);
      }),
    );
  }

  /**
   * Logs out user from backend session, clears SessionStore signals and storage,
   * clears role permissions and menu state, and navigates to '/auth/login'.
   */
  logout(): Observable<void> {
    return this.apiClient.post<void>(LOGOUT_ENDPOINTS.LOGOUT).pipe(
      catchError(() => of(undefined)),
      tap(() => {
        this.roleManagementService.clearUserRoles();
        this.menuService.clearMenu();
        this.sessionStore.clearSession();
        void this.indexedDbStore.clearAllTableSettings();
        void this.router.navigate(['/auth/login']);
      }),
      map(() => undefined),
    );
  }

  /**
   * Fetches latest user profile details from backend API.
   */
  getUserProfileDetails(): Observable<any> {
    return this.apiClient.get(LOGIN_ENDPOINTS.GET_USER_PROFILE_DETAILS);
  }

  private mapAuthResponse(raw: any): AuthResponse {
    const data = raw?.data ?? raw;
    const userData = data?.userData ?? data?.user ?? {};
    const token = data?.token ?? '';
    const refreshToken = data?.refreshToken ?? '';

    // 1. Resolve Company
    const userCompanyList = Array.isArray(userData.userCompany) ? userData.userCompany : [];
    const firstCompany = userCompanyList[0];

    const companyId =
      userData.defaultCompanyId ||
      firstCompany?.companyId ||
      firstCompany?.id ||
      userData.company?.id ||
      '';

    const companyName =
      userData.defaultCompanyName ||
      firstCompany?.company?.name ||
      firstCompany?.name ||
      userData.company?.name ||
      '';

    const company = companyId ? { id: companyId, name: companyName } : null;

    // 2. Resolve Branch
    const activeCompanyObj =
      userCompanyList.find((c: any) => (c.companyId || c.id) === companyId) || firstCompany;

    const userBranchList = Array.isArray(activeCompanyObj?.userBranch)
      ? activeCompanyObj.userBranch
      : Array.isArray(userData.userBranch)
      ? userData.userBranch
      : [];

    const firstBranch = userBranchList[0];

    const branchId =
      userData.defaultBranchId ||
      activeCompanyObj?.defaultBranchId ||
      firstBranch?.branchId ||
      firstBranch?.id ||
      userData.branch?.id ||
      '';

    const branchName =
      userData.defaultBranchName ||
      activeCompanyObj?.defaultBranchName ||
      firstBranch?.branch?.branchCode ||
      firstBranch?.branch?.branchName ||
      firstBranch?.name ||
      userData.branch?.name ||
      '';

    const branch = branchId ? { id: branchId, name: branchName, code: branchName } : null;

    // 3. Resolve Role
    const userRoleList = Array.isArray(activeCompanyObj?.userRole)
      ? activeCompanyObj.userRole
      : Array.isArray(userData.userRole)
      ? userData.userRole
      : [];

    const firstRole = userRoleList[0];

    const roleId =
      userData.defaultRoleId ||
      userData.defaultRole?.roleId ||
      activeCompanyObj?.defaultRoleId ||
      firstRole?.roleId ||
      firstRole?.id ||
      userData.role?.id ||
      '';

    const roleName =
      userData.defaultRoleName ||
      userData.defaultRole?.roleName ||
      activeCompanyObj?.defaultRoleName ||
      firstRole?.role?.roleName ||
      firstRole?.name ||
      userData.role?.name ||
      (typeof userData.role === 'string' ? userData.role : '') ||
      '';

    const role = roleId ? { id: roleId, name: roleName } : null;

    // 4. Resolve Financial Year
    const fyList = Array.isArray(data?.financialYear) ? data.financialYear : [];
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth() + 1;
    const fyStart = currMonth >= 4 ? currYear : currYear - 1;
    const fyEnd = (fyStart + 1).toString().slice(-2);
    const computedFy = `${fyStart}-${fyEnd}`;

    const matchedFy = fyList.find((f: any) => f.code === computedFy);
    const year = matchedFy?.code || fyList[0]?.code || '';

    // 5. Resolve Language
    const language =
      (typeof userData.defaultLanguage === 'string' && userData.defaultLanguage) || 'en';

    // 6. User Profile
    const user = {
      id: userData.id || userData.userId || 'usr-1',
      name: userData.name || userData.userName || userData.username || 'User',
      email: userData.email || '',
      role: roleName || 'User',
      roleId: roleId,
      roles: userRoleList.map((r: any) => r.role?.roleName || r.name || '').filter(Boolean),
      defaultCompanyId: companyId,
      defaultCompanyName: companyName,
      defaultBranchId: branchId,
      defaultBranchName: branchName,
      defaultRoleId: roleId,
      defaultRoleName: roleName,
      clientId: userData.clientId ?? '',
      userCompany: userCompanyList,
      userBranch: userBranchList,
      userRole: userRoleList,
      isSuperAdmin: userData.isSuperAdmin === true,
      isAdmin: userData.isAdmin === true,
      isClientAdmin: userData.isClientAdmin === true,
      financialYear: fyList,
      languageData: Array.isArray(data?.languageData)
        ? data.languageData
        : Array.isArray(userData.languageData)
        ? userData.languageData
        : [],
    };

    // 7. Permissions - derived strictly from backend response without fabricated static fallback
    const rawPermissions = userData.permissions || data?.permissions || [];
    const permissions: string[] = Array.isArray(rawPermissions)
      ? rawPermissions.map((p: any) => (typeof p === 'string' ? p : p?.code || p?.name || '')).filter(Boolean)
      : [];

    // 8. Role & Component hierarchy
    const enrichedDefaultRole = userData.defaultRole
      ? {
          ...(typeof userData.defaultRole === 'object' ? userData.defaultRole : {}),
          roleId: userData.defaultRoleId || userData.defaultRole?.roleId,
          roleName: userData.defaultRoleName || roleName || 'Client Admin',
        }
      : null;

    const rawRoles = [
      ...(enrichedDefaultRole ? [enrichedDefaultRole] : []),
      ...(Array.isArray(userRoleList) ? userRoleList : []),
    ];

    // Save complete payload for TMS compatibility
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('loginInfo', JSON.stringify(data));
        localStorage.setItem('userData', JSON.stringify(userData));
        sessionStorage.setItem('userData', JSON.stringify(userData));
      } catch {
        // Ignore
      }
    }

    return {
      user,
      token,
      refreshToken,
      company,
      branch,
      role,
      year,
      language,
      languageData: user.languageData,
      permissions,
      rawRoles,
    };
  }
}
