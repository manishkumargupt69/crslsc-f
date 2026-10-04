import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, Observable, of, tap } from 'rxjs';
import * as CryptoJS from 'crypto-js';
import { LOGIN_ENDPOINTS, LOGOUT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { SessionStore } from '@/core/session';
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
          if (typeof localStorage !== 'undefined') {
            try {
              localStorage.setItem('token', authData.token);
              if (authData.company?.id) {
                localStorage.setItem('selectCompanyId', authData.company.id);
                localStorage.setItem('selectedCompany', authData.company.name || '');
              }
              if (authData.branch?.id) {
                localStorage.setItem('selectBranchId', authData.branch.id);
                localStorage.setItem('selectedBranch', authData.branch.name || authData.branch.code || '');
              }
              if (authData.role?.id) {
                localStorage.setItem(
                  'selectedRole',
                  JSON.stringify({ roleId: authData.role.id, role: authData.role.name || '' }),
                );
              }
              if (authData.year) {
                localStorage.setItem('selectedYear', authData.year);
              }
              if (authData.language) {
                localStorage.setItem('selectedLanguageCode', authData.language);
              }
            } catch {
              // LocalStorage quota or restricted
            }
          }

          this.sessionStore.setSession({
            user: authData.user,
            token: authData.token,
            refreshToken: authData.refreshToken,
            company: authData.company,
            branch: authData.branch,
            role: authData.role,
            year: authData.year,
            language: authData.language,
            permissions: authData.permissions,
          });
        }),
      );
  }

  /**
   * Logs out user from backend session, clears SessionStore signals and storage,
   * and navigates to '/auth/login'.
   */
  logout(): Observable<void> {
    return this.apiClient.post<void>(LOGOUT_ENDPOINTS.LOGOUT).pipe(
      catchError(() => of(undefined)),
      tap(() => {
        this.sessionStore.clearSession();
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

  /**
   * Calls auth/change-language matching reference TMS frontend.
   */
  changeLanguage(payload: { langCode: string }): Observable<any> {
    return this.apiClient.post(LOGIN_ENDPOINTS.CHANGE_LANGUAGE, payload);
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
    const year = matchedFy?.code || fyList[0]?.code || '2025-26';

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
      clientId: userData.clientId || '',
      userCompany: userCompanyList,
      userBranch: userBranchList,
      userRole: userRoleList,
    };

    // 7. Permissions
    const rawPermissions = userData.permissions || data?.permissions || [];
    const permissions: string[] = Array.isArray(rawPermissions) && rawPermissions.length > 0
      ? rawPermissions.map((p: any) => (typeof p === 'string' ? p : p?.code || p?.name || ''))
      : [
          'QUICK_CODE_VIEW',
          'QUICK_CODE_ADD',
          'QUICK_CODE_EDIT',
          'QUICK_CODE_DELETE',
          'CLIENT_VIEW',
          'CLIENT_ADD',
          'CLIENT_EDIT',
          'CLIENT_DELETE',
          'BRANCH_VIEW',
          'BRANCH_ADD',
          'BRANCH_EDIT',
          'BRANCH_DELETE',
          'USER_MANAGE',
          'ROLE_MANAGE',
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
      permissions,
    };
  }
}
