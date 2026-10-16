import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SessionFacade {
  private readonly tokenKey = 'loginInfo';
  private readonly userDataKey = 'userData';
  private readonly profileImageKey = 'ProfileImage';
  private readonly otpMobileKey = 'otpMobile';

  private otpExpiry: number | null = null;
  private mobileNumber: string | null = null;

  saveLoginInfo(loginInfo: unknown): void {
    localStorage.setItem(this.tokenKey, JSON.stringify(loginInfo));
  }

  saveUserData(userData: unknown): void {
    const serialized = JSON.stringify(userData);
    sessionStorage.setItem(this.userDataKey, serialized);
    localStorage.setItem(this.userDataKey, serialized);
  }

  saveProfileImage(signedUrl: string): void {
    localStorage.setItem(this.profileImageKey, signedUrl);
  }

  getLoginInfo<T = any>(): T {
    return JSON.parse(localStorage.getItem(this.tokenKey) || '{}') as T;
  }

  isAuthenticated(): boolean {
    const loginInfo = this.getLoginInfo<{ token?: string }>();
    return Boolean(loginInfo?.token);
  }

  clear(): void {
    const savedLoginTheme = localStorage.getItem('login_theme');
    localStorage.clear();
    sessionStorage.clear();
    if (savedLoginTheme) {
      localStorage.setItem('login_theme', savedLoginTheme);
    }
    this.mobileNumber = null;
    this.otpExpiry = null;
  }

  setMobileNumber(mobile: string): void {
    this.mobileNumber = mobile;
    sessionStorage.setItem(this.otpMobileKey, mobile);
  }

  getMobileNumber(): string | null {
    return this.mobileNumber || sessionStorage.getItem(this.otpMobileKey);
  }

  removeMobileNumber(): void {
    this.mobileNumber = null;
    sessionStorage.removeItem(this.otpMobileKey);
  }

  setOtpExpiry(expiry: number): void {
    this.otpExpiry = expiry;
  }

  getOtpExpiry(): number | null {
    return this.otpExpiry;
  }
}
