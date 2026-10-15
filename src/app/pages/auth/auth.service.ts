import { LOGIN_ENDPOINTS, LOGOUT_ENDPOINTS, VENDOR_DASHBOARD_ENDPOINTS } from '@/apiEndPoint';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { BehaviorSubject } from 'rxjs';
import { ProjectNameService } from '@/shared/services/project-name.service';
import { LayoutService } from '@/layout/service/layout.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { SessionFacade } from '@/core/session/session.facade';
import { AuthSyncService } from '@/core/auth/auth-sync.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { DEFAULT_LANGUAGE_CODE } from '@/core/i18n/default-language';
import { TranslationService } from '@/core/i18n/translation.service';
import { UserService } from '@/pages/masterData/admin/user/user.service';
import { Observable, of } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private layoutService = inject(LayoutService);
  private apiClient = inject(ApiClientService);
  private sessionFacade = inject(SessionFacade);
  private authSync = inject(AuthSyncService);
  private commonFunctionService = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  private userService = inject(UserService);
  readonly t = this.translationService.translate.bind(this.translationService);

  constructor(
    private router: Router,
    private roleManagementService: RoleManagementService,
    private projectNameService: ProjectNameService
  ) { }

  setMobileNumber(mobile: string) {
    this.sessionFacade.setMobileNumber(mobile);
  }

  getMobileNumber(): string | null {
    return this.sessionFacade.getMobileNumber();
  }

  removeMobileNumber() {
    this.sessionFacade.removeMobileNumber();
  }

  verifyOtp(data: any) {
    return this.apiClient.post(LOGIN_ENDPOINTS['OTP_VERIFY'], data);
  }

  sendOtp(data: any) {
    return this.apiClient.post(LOGIN_ENDPOINTS['GENERATE_OTP'], data);
  }

  private getUpdatedThemeConfig(config: any, user: any) {
    const isLegacyTheme = (val?: string) => !val || val === 'jivonex';
    const isLegacyPrimary = (val?: string) => !val || val === 'cyan';
    const savedLoginTheme = localStorage.getItem('login_theme');
    const darkThemeVal = savedLoginTheme !== null
      ? savedLoginTheme === 'dark'
      : (user?.darkTheme !== undefined ? user.darkTheme : config.darkTheme);

    return {
      ...config,
      primary: isLegacyPrimary(user?.primary) ? config.primary : user.primary,
      surface: user?.surface || config.surface,
      menuTheme: isLegacyTheme(user?.menuTheme) ? config.menuTheme : user.menuTheme,
      topbarTheme: isLegacyTheme(user?.topbarTheme) ? config.topbarTheme : user.topbarTheme,
      fontFamily: user?.fontFamily || config.fontFamily,
      darkTheme: darkThemeVal,
      menuMode: user?.menuMode || config.menuMode,
      menuProfilePosition: user?.menuProfilePosition || config.menuProfilePosition,
    };
  }

  async saveLoginInfo(loginInfo: any) {
    if (!loginInfo?.token) {
      console.error('Attempted to save an empty token');
      return;
    }
    // Determine the active dark mode preference.
    // If the user explicitly set dark/light mode on the login screen or had a saved login_theme, preserve it.
    const savedLoginTheme = localStorage.getItem('login_theme');
    const activeDarkTheme = savedLoginTheme !== null
      ? savedLoginTheme === 'dark'
      : (loginInfo?.userData?.darkTheme !== undefined ? !!loginInfo.userData.darkTheme : this.layoutService.layoutConfig().darkTheme);

    // Clear all stale session data (context keys, userData, loginInfo, profileImage, etc.)
    // from any previous session before persisting fresh login data. This ensures that
    // logging in on a new tab (or re-login) never reads stale localStorage values.
    this.sessionFacade.clear();
    this.commonFunctionService.clearProfileImage();

    // Re-persist the chosen login theme immediately so it survives throughout the session
    try {
      localStorage.setItem('login_theme', activeDarkTheme ? 'dark' : 'light');
    } catch (_) {}

    if (loginInfo?.userData) {
      loginInfo.userData.darkTheme = activeDarkTheme;
    }

    this.sessionFacade.saveLoginInfo(loginInfo);
    this.sessionFacade.saveUserData(loginInfo.userData);
    this.authSync.broadcastLogin(loginInfo);
    // Open SSE connection for server-triggered logout (authenticated users only).
    this.authSync.initSse(loginInfo.token);
    this.syncLanguageFrameworkFromLoginInfo(loginInfo);
    this.projectNameService.updateProjectNameFromLoginInfo(loginInfo);
    const userData = loginInfo?.userData;
    if (userData?.profile) {
      this.commonFunctionService.updateProfileImage(userData.profile);
    }

    setTimeout(() => {
      this.layoutService.layoutConfig.update((config) =>
        this.getUpdatedThemeConfig(config, userData)
      );
      if (userData?.fontFamily) {
        this.applyFontFamily(userData.fontFamily);
      }
    }, 1);

    // Sync to backend DB so user's profile is updated with this darkTheme choice
    if (userData?.id) {
      try {
        const themePayload = {
          primary: this.layoutService.layoutConfig().primary,
          surface: this.layoutService.layoutConfig().surface,
          menuTheme: this.layoutService.layoutConfig().menuTheme,
          topbarTheme: this.layoutService.layoutConfig().topbarTheme,
          darkTheme: activeDarkTheme,
          menuMode: this.layoutService.layoutConfig().menuMode,
          menuProfilePosition: this.layoutService.layoutConfig().menuProfilePosition,
          fontFamily: this.layoutService.layoutConfig().fontFamily
        };
        this.userService.updateUser(userData.id, themePayload).subscribe({
          error: (err) => console.warn('Sync login theme to backend error:', err)
        });
      } catch (_) {}
    }
    // Set user roles for access control with new format
    if (loginInfo?.userData?.userRole && loginInfo?.userData?.defaultRoleName && loginInfo?.userData?.defaultRole) {
      this.roleManagementService.setUserRoles(
        loginInfo.userData.userRole, // array of {roleId, roleName}
        loginInfo.userData.defaultRoleName, // string
        loginInfo.userData.defaultRole // object with roleId, roleComponent
      );
    }

    if (!loginInfo?.userData?.profilePic) {
      return;
    }

    this.setProfilePic(loginInfo?.userData?.profilePic).subscribe({
      next: (res: any) => {
        const signedUrl = res?.data?.signedUrl;
        if (signedUrl) {
          this.commonFunctionService.updateProfileImage(signedUrl);
        }
      },
      error: (err) => {
        console.error('HTTP Error', err);
      }
    });
  }

  private syncLanguageFrameworkFromLoginInfo(loginInfo: any): void {
    const languageCode =
      typeof loginInfo?.userData?.defaultLanguage === 'string' && loginInfo.userData.defaultLanguage
        ? loginInfo.userData.defaultLanguage
        : DEFAULT_LANGUAGE_CODE;

    const uiLabels = loginInfo?.uiLabels;
    const roleMenu = loginInfo?.userData?.defaultRole?.roleComponent;
    const roleId = loginInfo?.userData?.defaultRole?.roleId;

    if (Array.isArray(roleMenu)) {
      void this.translationService.saveLanguageMenu(languageCode, roleMenu, roleId);
    }

    if (uiLabels && typeof uiLabels === 'object') {
      void this.translationService.applyBackendLanguage(languageCode, uiLabels);
      return;
    }

    void this.translationService.switchLanguage(languageCode);
  }

  private applyFontFamily(fontFamily: string) {
    document.documentElement.style.setProperty('--primary-font', fontFamily);
  }

  setProfilePic(picPath: string) {
    return this.apiClient.get(`${LOGIN_ENDPOINTS['PROFILE_PIC_GET']}${picPath}`);
  }

  refreshProfileImageSignedUrl(): Observable<string | null> {
    const loginInfo = this.getLoginInfo();
    const profilePicPath = loginInfo?.userData?.profilePic;

    if (!profilePicPath) {
      return of(null);
    }

    return this.setProfilePic(profilePicPath).pipe(
      map((res: any) => res?.data?.signedUrl || null),
      tap((signedUrl) => {
        if (signedUrl) {
          this.commonFunctionService.updateProfileImage(signedUrl);
        }
      }),
      catchError((error) => {
        console.error('Failed to refresh profile image signed URL:', error);
        return of(null);
      })
    );
  }

  getLoginInfo() {
    return this.sessionFacade.getLoginInfo();
  }

  selectedRole$ = new BehaviorSubject<any>(null);

  getSelectedRole(selectedRole: any) {
    this.selectedRole$.next(selectedRole);
  }

  removeToken() {
    this.sessionFacade.clear();
    void this.translationService.clearAllLanguagesOnLogout();
    // Clear user roles on logout
    this.roleManagementService.clearUserRoles();
    this.authSync.closeSse();
    this.authSync.broadcastLogout();
  }

  navigateAfterLogin(targetUrl: string): void {
    const normalizedTargetUrl = targetUrl.startsWith('/') ? targetUrl : `/${targetUrl}`;
    this.router.navigateByUrl(normalizedTargetUrl);
  }

  /**
   * Full logout flow: calls the logout API then delegates all cleanup/navigation
   * to the centralized AuthSyncService.logoutUser(). This is the single source
   * of truth for manual logout in the authenticated application.
   */
  logoutFunction() {
    const loginInfo = this.getLoginInfo();
    this.apiClient.post(LOGOUT_ENDPOINTS.LOGOUT, {}, 'api', {
      headers: { Authorization: `Bearer ${loginInfo?.token}` }
    }).subscribe({
      next: () => {
        this.authSync.logoutUser('manual');
      },
      error: (err) => {
        console.error('Logout API failed:', err);
        // Still perform local logout even when the API call fails.
        this.authSync.logoutUser('manual');
      }
    });
  }

  isLoggedIn(): boolean {
    return !!this.getLoginInfo();
  }


  getActiveSessions() {
    return this.apiClient.get<any>(LOGOUT_ENDPOINTS.ACTIVE_SESSIONS);
  }

  logoutSession(id: string) {
    return this.apiClient.post<any>(`${LOGOUT_ENDPOINTS.LOGOUT_SESSION}/${id}`, {});
  }

  logoutAllSessions() {
    return this.apiClient.post<any>(LOGOUT_ENDPOINTS.LOGOUT_ALL_SESSIONS, {});
  }

  resetPassword(data: any) {
    return this.apiClient.post(LOGIN_ENDPOINTS['NEW_PASSWORD'], data);
  }

  changePassword(data: any) {
    return this.apiClient.post(LOGIN_ENDPOINTS['CHANGE_PASSWORD'], data);
  }

  resetMpin(data: any) {
    return this.apiClient.post(LOGIN_ENDPOINTS['NEW_MPIN'], data);
  }

  setOtpExpiry(expiry: number) {
    this.sessionFacade.setOtpExpiry(expiry);
  }

  getOtpExpiry(): number | null {
    return this.sessionFacade.getOtpExpiry();
  }

  updateUserProfile(data: any, id: string) {
    return this.apiClient.put(`${LOGIN_ENDPOINTS['UPDATE_USER_PROFILE']}/${id}`, data);
  }

  getUserDetail(id: string, payload?: any) {
    return this.apiClient.post(`${LOGIN_ENDPOINTS['GET_USER_PROFILE_DETAILS']}/${id}`, payload || {});
  }

  getClientByClientId(clientId: number | string) {
    return this.apiClient.post('client/search-client', {
      page: 1,
      limit: 1,
      filters: { clientId: Number(clientId) }
    });
  }

  changeLanguage(language: any) {
    return this.apiClient.post(`${LOGIN_ENDPOINTS['CHANGE_LANGUAGE']}`, language);
  }

  /**
   * Switch user role by calling the API.
   * @param roleId The roleId to switch to
   * @returns Observable with the new role data
   */
  switchRole(roleId: string) {
    return this.apiClient.post(`${LOGIN_ENDPOINTS['SWITCH_ROLE']}`, { roleId });
  }

  /**
   * Update the default role for the user.
   * @param userId          The user's ID
   * @param defaultRoleId   The roleId to set as default
   * @param defaultRoleName The roleName to set as default
   */
  updateDefaultRole(userId: string, defaultRoleId: string, defaultRoleName: string) {
    const payload = { defaultRoleId, defaultRoleName };
    return this.apiClient.put(`${LOGIN_ENDPOINTS['UPDATE_USER_PROFILE']}/${userId}`, payload);
  }

  updateDefaultCompany(userId: string, defaultCompanyId: string, defaultCompanyName: string) {
    const payload = { defaultCompanyId, defaultCompanyName };
    return this.apiClient.put(`${LOGIN_ENDPOINTS['UPDATE_USER_PROFILE']}/${userId}`, payload);
  }

  updateDefaultBranch(userId: string, defaultBranchId: string, defaultBranchName: string) {
    const payload = { defaultBranchId, defaultBranchName };
    return this.apiClient.put(`${LOGIN_ENDPOINTS['UPDATE_USER_PROFILE']}/${userId}`, payload);
  }
  /**
   * ─── Switch User Feature ───────────────────────────────────────────────────
   *
   * Logs in with a fully-prepared, AES-encrypted payload — used exclusively by
   * the Switch User feature in AppTopbar.
   *
   * The caller (AppTopbar.switchUser) is responsible for encrypting the password
   * via CommonFunctionService.getSecretKey before calling this method, so the
   * payload shape sent to the server is IDENTICAL to a normal password login:
   *
   *   {
   *     userId:   string,   ← email / login id
   *     password: string,   ← AES-encrypted password
   *     iv:       string,   ← base64 IV for server-side AES decryption
   *     detail:   true      ← same flag the login page always sends
   *   }
   *
   * NOTE: Verify that LOGIN_ENDPOINTS['LOGIN'] is the correct key for your
   * main login endpoint in apiEndPoint.ts. Change it if needed.
   *
   * @param payload  Fully-formed, encrypted login request body
   * @returns Observable of the raw API login response
   */
  loginWithCredentials(payload: {
    userId: string;
    password: string;
    iv: string;
    detail: boolean;
  }): Observable<any> {
    return this.apiClient.post(LOGIN_ENDPOINTS['LOGIN'], payload);
  }
  // ──────────────────────────────────────────────────────────────────────────

  getVendorBidStatus(data: any) {
    return this.apiClient.post(`${VENDOR_DASHBOARD_ENDPOINTS['GET_DASHBOARD_DATA']}`, data);
  }

  isVendor(): boolean {
    return !!this.getVendorId();
  }

  getVendorId(): string | null {
    const loginInfo = this.getLoginInfo();
    const userData = loginInfo?.userData || JSON.parse(sessionStorage.getItem('userData') || '{}');
    return userData?.vendorId || userData?.userVendor?.[0]?.vendorId || null;
  }

  getUserData(): any {
    const loginInfo = this.getLoginInfo();
    return loginInfo?.userData || JSON.parse(sessionStorage.getItem('userData') || '{}');
  }

  setResetToken(token: string): void {
    sessionStorage.setItem('resetToken', token);
  }

  getResetToken(): string | null {
    return sessionStorage.getItem('resetToken');
  }

  changeMPIN(data: any) {
    return this.apiClient.post(LOGIN_ENDPOINTS['CHANGE_MPIN'], data);
  }

  setMpin(data: any) {
    return this.apiClient.post(LOGIN_ENDPOINTS['SET_MPIN'], data);
  }
}

