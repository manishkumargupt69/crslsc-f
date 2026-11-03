import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, OnDestroy, OnInit, ViewChildren, QueryList, ElementRef, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { NgClass, NgIf, NgFor } from '@angular/common';
import { ConfirmationService, MessageService } from 'primeng/api';
import { environment } from 'src/environment/environment';
import { AuthFacade } from '../auth.facade';
import { FcmMessagingService } from '@/core/push-notification/fcm-messaging.service';
import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';

import { ToastModule } from 'primeng/toast';

export interface ActiveSessionItem {
  id: string;
  device?: string;
  platform?: string;
  loginSource?: string;
  ipAddress?: string;
  timestamp?: string;
  lastActivityAt?: string;
  expiresAt?: string;
}

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterModule, ReactiveFormsModule, NgIf, NgClass, NgFor, AuthLayoutComponent, ToastModule],
  providers: [ConfirmationService, MessageService],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class Login implements OnInit, OnDestroy {
  authService = inject(AuthService);
  router = inject(Router);
  commonService = inject(CommonFunctionService);
  fb = inject(FormBuilder);
  authFacade = inject(AuthFacade);
  translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private fcmMessaging = inject(FcmMessagingService);

  constructor(private confirmationService: ConfirmationService,
    private messageService: MessageService
  ) {
    this.initializeForms();
  }

  // Forms
  loginForm!: FormGroup;
  otpForm!: FormGroup;
  mpinForm!: FormGroup;

  // UI States
  authView: 'login' | 'forgot' | 'reset' | 'sessions' = 'login';
  loginMethod: 'password' | 'otp' | 'mpin' = 'password';
  forgotType: 'password' | 'mpin' = 'password';
  resetType: 'password' | 'mpin' = 'password';

  // Active Sessions limit state
  sessionActionToken = '';
  activeSessions: ActiveSessionItem[] = [];
  maxActiveSessions = 0;
  totalActiveSessions = 0;
  sessionLimitMessage = '';
  loggingOutSessionId: string | null = null;
  hasMpin: boolean = false;
  show = false;
  showMpin = false;
  showResetPassword = false;
  showResetConfirmPassword = false;
  submitted = false;
  otpSubmitted = false;
  mpinSubmitted = false;
  forgotSubmitted = false;
  resetSubmitted = false;
  isLoading = false;
  year = new Date().getFullYear();
  resetPassword1 = '';
  resetPassword2 = '';
  resetOldPassword: string = '';

  // OTP specific
  otpSent = false;
  otpTimer = 0;
  private otpTimerInterval: any;

  // OTP Boxes (6 digits)
  otpBoxes = Array(6).fill('');
  otpValue: string[] = ['', '', '', '', '', ''];
  @ViewChildren('otpInput') otpInputs!: QueryList<ElementRef>;

  // MPIN Boxes (4 digits)
  mpinBoxes = Array(4).fill('');
  mpinValue: string[] = ['', '', '', ''];
  @ViewChildren('mpinInput') mpinInputs!: QueryList<ElementRef>;

  ngOnInit(): void {
    this.syncViewFromRoute();
  }

  initializeForms() {
    // Password login form
    this.loginForm = this.fb.group({
      emailId: ['', [Validators.required]],
      password: ['', Validators.required]
    });

    // OTP login form
    this.otpForm = this.fb.group({
      mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
      otp: ['']
    });

    // MPIN login form
    this.mpinForm = this.fb.group({
      userId: ['', [Validators.required]],
      mpin: ['']
    });

    this.forgotForm = this.fb.group({
      countryCode: ['91', Validators.required],
      mobileNumber: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]]
    });
  }

  forgotForm!: FormGroup;

  get loginFormControl() {
    return this.loginForm.controls;
  }

  get otpFormControl() {
    return this.otpForm.controls;
  }

  get mpinFormControl() {
    return this.mpinForm.controls;
  }

  get forgotFormControl() {
    return this.forgotForm.controls;
  }

  get forgotTitle() {
    return this.forgotType === 'mpin'
      ? this.t('forgotPassword.forgotMpinTitle', 'Forgot MPIN')
      : this.t('forgotPassword.title', 'Forgot Password');
  }

  get resetTitle() {
    return this.resetType === 'mpin'
      ? this.t('newPassword.createNewMpin', 'Choose your new MPIN!')
      : this.t('newPassword.createNewPassword', 'Choose your new password!');
  }

  get resetPlaceholderText() {
    return this.resetType === 'mpin'
      ? this.t('label.mpin4Digits', 'MPIN (4 digits)')
      : this.t('newPassword.newPassword', 'Password');
  }

  get resetPasswordMismatch(): boolean {
    return !!this.resetPassword1 && !!this.resetPassword2 && this.resetPassword1 !== this.resetPassword2;
  }

  get isLoggedInResetFlow() {
    return this.router.url.includes('/auth/reset-password') ||
      this.router.url.includes('/auth/reset-mpin');
  }

  get showResetForgotLink() {
    return this.isLoggedInResetFlow &&
      (this.resetType === 'password' || (this.resetType === 'mpin' && this.hasMpin));
  }

  get resetBackLink() {
    return this.isLoggedInResetFlow ? '/dashboards' : '/auth/login';
  }

  get resetBackText() {
    return this.isLoggedInResetFlow
      ? this.t('dialogs.backToDashboard', 'Back to Dashboard')
      : this.t('dialogs.goToLogin', 'Back to Login');
  }

  switchLoginMethod(method: 'password' | 'otp' | 'mpin') {
    this.authView = 'login';
    this.loginMethod = method;
    this.resetForms();
  }

  resetForms() {
    this.submitted = false;
    this.otpSubmitted = false;
    this.mpinSubmitted = false;
    this.forgotSubmitted = false;
    this.resetSubmitted = false;
    this.isLoading = false;
    this.otpSent = false;
    this.otpTimer = 0;
    this.showResetPassword = false;
    this.showResetConfirmPassword = false;
    this.resetPassword1 = '';
    this.resetPassword2 = '';
    this.loginForm.reset();
    this.otpForm.reset();
    this.mpinForm.reset();
    this.forgotForm.reset({ countryCode: '91', mobileNumber: '' });
    this.clearOtpTimer();
    this.resetOtpBoxes();
    this.resetMpinBoxes();
    this.resetOldPassword = '';
    this.sessionActionToken = '';
    this.activeSessions = [];
    this.maxActiveSessions = 0;
    this.totalActiveSessions = 0;
    this.sessionLimitMessage = '';
    this.loggingOutSessionId = null;
  }

  backToLoginFromSessions() {
    this.authView = 'login';
    this.isLoading = false;
  }

  openForgotView(type: 'password' | 'mpin' = 'password') {
    this.authView = 'forgot';
    this.forgotType = type;
    this.resetForms();
  }

  openForgotViewFromReset() {
    this.router.navigate(['/auth/forgotpassword'], {
      queryParams: {
        allowLoggedInRecovery: 'true',
        source: this.resetType,
      },
      state: {
        allowLoggedInRecovery: true,
        source: this.resetType,
      }
    });
  }

  backToLogin() {
    this.authView = 'login';
    this.forgotType = 'password';
    this.resetType = 'password';
    this.resetForms();

    if (this.router.url.includes('/auth/forgotpassword') || this.router.url.includes('/auth/newpassword')) {
      this.router.navigate(['/auth/login']);
    }
  }

  backFromResetView() {
    if (this.router.url.includes('/auth/reset-password')) {
      this.router.navigate(['/dashboards']);
      return;
    }

    this.backToLogin();
  }

  onFocusEvent(inputFieldId: string) {
    this.commonService.onFocusEvent(inputFieldId);
  }

  showPassword() {
    this.show = !this.show;
  }

  toggleMpin() {
    this.showMpin = !this.showMpin;
  }

  // ============= OTP BOX METHODS =============
  onOtpInput(event: any, index: number) {
    const input = event.target;
    const value = input.value;

    // Allow only numbers
    if (!/^\d*$/.test(value)) {
      this.otpValue[index] = '';
      input.value = '';
      return;
    }

    // Move to next input if value is entered
    if (value && index < 5) {
      const nextInput = this.otpInputs.toArray()[index + 1];
      if (nextInput) {
        nextInput.nativeElement.focus();
      }
    }

    // Update form control with complete OTP
    this.updateOtpFormControl();
  }

  onOtpKeydown(event: KeyboardEvent, index: number) {
    const input = event.target as HTMLInputElement;

    // Handle backspace
    if (event.key === 'Backspace') {
      if (!input.value && index > 0) {
        const prevInput = this.otpInputs.toArray()[index - 1];
        if (prevInput) {
          prevInput.nativeElement.focus();
        }
      }
    }

    // Handle arrow keys
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      const prevInput = this.otpInputs.toArray()[index - 1];
      if (prevInput) {
        prevInput.nativeElement.focus();
      }
    }

    if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      const nextInput = this.otpInputs.toArray()[index + 1];
      if (nextInput) {
        nextInput.nativeElement.focus();
      }
    }
  }

  onOtpPaste(event: ClipboardEvent) {
    event.preventDefault();
    const pastedData = event.clipboardData?.getData('text') || '';
    const digits = pastedData.replace(/\D/g, '').slice(0, 6);

    for (let i = 0; i < digits.length; i++) {
      this.otpValue[i] = digits[i];
    }

    const nextEmptyIndex = digits.length < 6 ? digits.length : 5;
    const nextInput = this.otpInputs.toArray()[nextEmptyIndex];
    if (nextInput) {
      nextInput.nativeElement.focus();
    }

    this.updateOtpFormControl();
  }

  updateOtpFormControl() {
    const completeOtp = this.otpValue.join('');
    this.otpForm.patchValue({ otp: completeOtp });
  }

  isOtpComplete(): boolean {
    return this.otpValue.every(digit => digit !== '');
  }

  getOtpValue(): string {
    return this.otpValue.join('');
  }

  resetOtpBoxes() {
    this.otpValue = ['', '', '', '', '', ''];
    setTimeout(() => {
      const firstInput = this.otpInputs?.toArray()[0];
      if (firstInput) {
        firstInput.nativeElement.focus();
      }
    }, 100);
  }

  // ============= MPIN BOX METHODS =============
  onMpinInput(event: any, index: number) {
    const input = event.target;
    const value = input.value;

    // Allow only numbers
    if (!/^\d*$/.test(value)) {
      this.mpinValue[index] = '';
      input.value = '';
      return;
    }

    // Move to next input if value is entered
    if (value && index < 3) {
      const nextInput = this.mpinInputs.toArray()[index + 1];
      if (nextInput) {
        nextInput.nativeElement.focus();
      }
    }

    // Update form control with complete MPIN
    this.updateMpinFormControl();
  }

  onMpinKeydown(event: KeyboardEvent, index: number) {
    const input = event.target as HTMLInputElement;

    // Handle backspace
    if (event.key === 'Backspace') {
      if (!input.value && index > 0) {
        const prevInput = this.mpinInputs.toArray()[index - 1];
        if (prevInput) {
          prevInput.nativeElement.focus();
        }
      }
    }

    // Handle arrow keys
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      const prevInput = this.mpinInputs.toArray()[index - 1];
      if (prevInput) {
        prevInput.nativeElement.focus();
      }
    }

    if (event.key === 'ArrowRight' && index < 3) {
      event.preventDefault();
      const nextInput = this.mpinInputs.toArray()[index + 1];
      if (nextInput) {
        nextInput.nativeElement.focus();
      }
    }
  }

  onMpinPaste(event: ClipboardEvent) {
    event.preventDefault();
    const pastedData = event.clipboardData?.getData('text') || '';
    const digits = pastedData.replace(/\D/g, '').slice(0, 4);

    for (let i = 0; i < digits.length; i++) {
      this.mpinValue[i] = digits[i];
    }

    const nextEmptyIndex = digits.length < 4 ? digits.length : 3;
    const nextInput = this.mpinInputs.toArray()[nextEmptyIndex];
    if (nextInput) {
      nextInput.nativeElement.focus();
    }

    this.updateMpinFormControl();
  }

  updateMpinFormControl() {
    const completeMpin = this.mpinValue.join('');
    this.mpinForm.patchValue({ mpin: completeMpin });
  }

  isMpinComplete(): boolean {
    return this.mpinValue.every(digit => digit !== '');
  }

  getMpinValue(): string {
    return this.mpinValue.join('');
  }

  resetMpinBoxes() {
    this.mpinValue = ['', '', '', ''];
    setTimeout(() => {
      const firstInput = this.mpinInputs?.toArray()[0];
      if (firstInput) {
        firstInput.nativeElement.focus();
      }
    }, 100);
  }

  private async handleLoginSuccess(res: any) {
    const proceedWithLogin = async (updatedLoginData: any) => {
      if (updatedLoginData?.userData) {
        sessionStorage.setItem('userData', JSON.stringify(updatedLoginData.userData));
      }
      await this.authService.saveLoginInfo(updatedLoginData);
      void this.fcmMessaging.enableForLoggedInUser();
      // Check if vendor
      if (this.authService.isVendor()) {
        this.authService.navigateAfterLogin('/dashboards/vendor-dashboard');
      } else {
        this.authService.navigateAfterLogin('/dashboards');
      }
    };

    if (res?.data) {
      sessionStorage.setItem('userData', JSON.stringify(res.data));
      localStorage.setItem('loginInfo', JSON.stringify(res.data));
    }

    const clientId = res?.data?.userData?.clientId;

    if (clientId) {
      this.authService.getClientByClientId(clientId).subscribe({
        next: async (clientRes: any) => {
          const clientList = clientRes?.data?.data || clientRes?.data || [];
          const clientDetail = Array.isArray(clientList) ? clientList[0] : clientList;
          if (clientDetail) {
            res.data.userData.client = clientDetail;
            res.data.userData.logoPath = clientDetail?.logoPath || clientDetail?.logo;
          }
          await proceedWithLogin(res.data);
        },
        error: async (err) => {
          console.error('Failed to load client details during login:', err);
          await proceedWithLogin(res.data);
        }
      });
    } else {
      await proceedWithLogin(res.data);
    }
  }

  // Password Login
  onLogin() {
    this.submitted = true;

    if (this.loginForm.invalid) {
      return;
    }

    this.isLoading = true;

    const password = this.loginForm.value.password;
    const ciphertext = this.commonService.getSecretKey(environment?.secretKey, password);

    const loginData = {
      userId: this.loginForm.value.emailId,
      password: ciphertext.password,
      iv: ciphertext.ivBase64,
      detail: true
    };

    this.authFacade.login(loginData).subscribe({
      next: async (res) => {
        this.isLoading = false;
        if (res.status === "error") {
          this.authService.removeToken();
        } else if (this.isMaxSessionsReached(res)) {
          this.handleMaxSessionsReached(res);
        } else {
          await this.handleLoginSuccess(res);
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error('HTTP Error', err);
      }
    });
  }

  isMaxSessionsReached(res: any): boolean {
    return !!(
      res?.data?.maxSessionsReached ||
      res?.data?.sessionLimitExceeded ||
      (Array.isArray(res?.data?.activeSessions) && res?.data?.sessionActionToken)
    );
  }

  handleMaxSessionsReached(res: any) {
    const data = res?.data || {};
    this.sessionActionToken = data.sessionActionToken || '';
    this.activeSessions = Array.isArray(data.activeSessions) ? [...data.activeSessions] : [];
    this.maxActiveSessions = data.maxActiveSessions ?? this.activeSessions.length;
    this.totalActiveSessions = data.totalActiveSessions ?? this.activeSessions.length;
    this.sessionLimitMessage =
      res?.message ||
      this.t(
        'auth.maxSessionLimitReached',
        'Maximum active session limit reached. Please logout from an active session to continue.'
      );
    this.authView = 'sessions';
    this.messageService.add({
      severity: 'warn',
      summary: this.t('auth.sessionLimitReached', 'Session Limit Reached'),
      detail: this.sessionLimitMessage,
      life: 5000,
    });
  }

  onLogoutSession(session: ActiveSessionItem) {
    if (!session?.id || !this.sessionActionToken || this.loggingOutSessionId) {
      return;
    }

    this.loggingOutSessionId = session.id;

    const payload = {
      sessionId: session.id,
      sessionActionToken: this.sessionActionToken
    };

    this.authFacade.logoutSessionByToken(payload).subscribe({
      next: (res: any) => {
        this.loggingOutSessionId = null;
        if (res?.status === 'error') {
          this.messageService.add({
            severity: 'error',
            summary: this.t('errorMessages.operationFailed', 'Failed'),
            detail: res?.message || this.t('errorMessages.failedToLogoutSession', 'Failed to logout session'),
            life: 3000,
          });
          return;
        }

        this.activeSessions = this.activeSessions.filter(s => s.id !== session.id);
        this.totalActiveSessions = Math.max(0, this.totalActiveSessions - 1);

        this.messageService.add({
          severity: 'success',
          summary: this.t('common.success', 'Success'),
          detail: res?.message || this.t('auth.sessionLoggedOutSuccessfully', 'Session logged out successfully. You can now login.'),
          life: 4000,
        });
      },
      error: (err: any) => {
        this.loggingOutSessionId = null;
        this.messageService.add({
          severity: 'error',
          summary: this.t('errorMessages.operationFailed', 'Failed'),
          detail: err?.error?.message || err?.message || this.t('errorMessages.failedToLogoutSession', 'Failed to logout session'),
          life: 3000,
        });
      }
    });
  }

  getDeviceIcon(session: ActiveSessionItem): string {
    const dev = (session.device || session.platform || session.loginSource || '').toLowerCase();
    if (dev.includes('android') || dev.includes('ios') || dev.includes('mobile') || dev.includes('phone')) {
      return 'pi pi-mobile';
    }
    if (dev.includes('tablet') || dev.includes('ipad')) {
      return 'pi pi-tablet';
    }
    return 'pi pi-desktop';
  }

  onForgotSubmit() {
    this.forgotSubmitted = true;

    if (this.forgotForm.invalid) {
      return;
    }

    this.isLoading = true;

    // const countryCode = this.forgotForm.value.countryCode;
    const mobile = String(this.forgotForm.value.mobileNumber);
    const payload = {
      mobile,
      purpose: this.forgotType === 'mpin' ? 'FORGOT_MPIN' : 'FORGOT_PASSWORD'
    };

    this.authService.setMobileNumber(mobile);
    this.authService.sendOtp(payload).subscribe({
      next: (res: any) => {
        this.isLoading = false;
        const expiryTimestamp = res?.otpExpiry ? new Date(res.otpExpiry).getTime() : 0;
        this.authService.setOtpExpiry(expiryTimestamp);
        this.router.navigate(['/auth/verification'], {
          state: { source: this.forgotType === 'mpin' ? 'mpin' : 'password' }
        });
      },
      error: (err) => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'warn',
          summary: this.t('errorMessages.failedToSendOtp', 'Failed to send OTP'),
          detail: err?.error?.message || err?.message,
          life: 3000,
        });
      }
    });
  }

  private syncViewFromRoute() {
    if (this.router.url.includes('/auth/forgotpassword')) {
      this.authView = 'forgot';
      this.forgotType = this.getRouteSource();
      return;
    }

    if (this.router.url.includes('/auth/newpassword') ||
      this.router.url.includes('/auth/reset-password')) {
      const nav = history.state;
      this.authView = 'reset';
      this.resetType = this.getRouteSource();
      this.hasMpin = nav?.hasMpin ?? this.authService.getLoginInfo()?.userData?.hasMpin ?? false;
    }
  }

  private getRouteSource(): 'password' | 'mpin' {
    const nav = history.state;
    const querySource = this.router.parseUrl(this.router.url).queryParams['source'];
    return nav?.source === 'mpin' || querySource === 'mpin' ? 'mpin' : 'password';
  }

  onResetSubmit() {
    this.resetSubmitted = true;

    if (!this.resetPassword1 || !this.resetPassword2 || this.resetPasswordMismatch) {
      return;
    }

    if (this.resetType === 'mpin' &&
      (this.resetPassword1.length !== 4 || !/^\d{4}$/.test(this.resetPassword1))) {
      alert(this.t('errorMessages.mpinMustBe4Digits', 'MPIN must be exactly 4 digits'));
      return;
    }

    this.isLoading = true;

    // ── CASE 1: Logged-in Change Password ──
    if (this.router.url.includes('/auth/reset-password') && this.resetType === 'password') {
      const cipherOld = this.commonService.getSecretKey(environment?.secretKey, this.resetOldPassword);
      const cipherNew = this.commonService.getSecretKey(environment?.secretKey, this.resetPassword1);

      const payload = {
        oldPassword: cipherOld.password,
        oldPasswordIv: cipherOld.ivBase64,
        newPassword: cipherNew.password,
        newPasswordIv: cipherNew.ivBase64,
      };

      this.authService.changePassword(payload).subscribe({
        next: () => {
          this.isLoading = false;
          this.router.navigate(['/dashboards']);
        },
        error: (err) => {
          this.isLoading = false;
          alert(
            this.t('errorMessages.failedToResetPassword', 'Failed to reset password') +
            ': ' + (err?.error?.message || err.message)
          );
        }
      });
      return;
    }

    // ── CASE 2: Logged-in Reset MPIN ──
    if (this.router.url.includes('/auth/reset-password') && this.resetType === 'mpin') {
      const cipherNew = this.commonService.getSecretKey(environment?.secretKey, this.resetPassword1);

      if (this.hasMpin) {
        // hasMpin = true → change-mpin API
        const cipherOld = this.commonService.getSecretKey(environment?.secretKey, this.resetOldPassword);

        const payload = {
          oldMpin: cipherOld.password,
          oldMpinIv: cipherOld.ivBase64,
          newMpin: cipherNew.password,
          newMpinIv: cipherNew.ivBase64,
          iv: cipherNew.ivBase64,
        };

        this.authService.changeMPIN(payload).subscribe({
          next: () => {
            this.isLoading = false;
            // Update hasMpin in localStorage
            const loginInfo = this.authService.getLoginInfo();
            if (loginInfo?.userData) {
              loginInfo.userData.hasMpin = true;
              localStorage.setItem('loginInfo', JSON.stringify(loginInfo));
            }
            this.router.navigate(['/dashboards']);
          },
          error: (err) => {
            this.isLoading = false;
            alert(
              this.t('errorMessages.failedToResetMpin', 'Failed to reset MPIN') +
              ': ' + (err?.error?.message || err.message)
            );
          }
        });

      } else {
        // hasMpin = false → set-mpin API
        let mobile = this.authService.getMobileNumber();
        if (!mobile) {
          try {
            const loginData = JSON.parse(localStorage.getItem('loginInfo') || '{}');
            mobile = loginData?.userData?.mobile;
          } catch (e) { }
        }
        if (!mobile) { this.isLoading = false; return; }

        const payload = {
          mobile,
          mpin: cipherNew.password,
          iv: cipherNew.ivBase64,
        };

        this.authService.setMpin(payload).subscribe({
          next: () => {
            this.isLoading = false;
            // hasMpin = true
            const loginInfo = this.authService.getLoginInfo();
            if (loginInfo?.userData) {
              loginInfo.userData.hasMpin = true;
              localStorage.setItem('loginInfo', JSON.stringify(loginInfo));
            }
            this.router.navigate(['/dashboards']);
          },
          error: (err) => {
            this.isLoading = false;
            alert(
              this.t('errorMessages.failedToResetMpin', 'Failed to reset MPIN') +
              ': ' + (err?.error?.message || err.message)
            );
          }
        });
      }
      return;
    }

    // ── CASE 3: Forgot Password / MPIN flow (OTP based) ──
    let mobile = this.authService.getMobileNumber();
    if (!mobile) {
      try {
        const loginData = JSON.parse(localStorage.getItem('loginInfo')!);
        mobile = loginData?.userData?.mobile;
      } catch (e) { }
    }
    if (!mobile) { this.isLoading = false; return; }

    if (this.resetType === 'mpin') {
      const ciphertext = this.commonService.getSecretKey(environment?.secretKey, this.resetPassword1);
      const payload = {
        mobile,
        mpin: ciphertext.password,
        resetToken: this.authService.getResetToken(),
        iv: ciphertext.ivBase64,
      };
      this.authService.resetMpin(payload).subscribe({
        next: () => {
          this.isLoading = false;
          this.authService.removeToken();
          this.router.navigate(['auth/login']);
        },
        error: (err) => {
          this.isLoading = false;
          alert(
            this.t('errorMessages.failedToResetMpin', 'Failed to reset MPIN') +
            ': ' + (err?.error?.message || err.message)
          );
        }
      });
    } else {
      const ciphertext = this.commonService.getSecretKey(environment?.secretKey, this.resetPassword1);
      const payload = {
        mobile,
        password: ciphertext?.password,
        iv: ciphertext.ivBase64,
        resetToken: this.authService.getResetToken()
      };
      this.authService.resetPassword(payload).subscribe({
        next: () => {
          this.isLoading = false;
          this.authService.removeToken();
          this.router.navigate(['auth/login']);
        },
        error: (err) => {
          this.isLoading = false;
          alert(
            this.t('errorMessages.failedToResetPassword', 'Failed to reset password') +
            ': ' + (err?.error?.message || err.message)
          );
        }
      });
    }
  }

  // OTP Login - Send OTP
  onOtpLogin() {
    if (!this.otpSent) {
      // Send OTP
      this.otpSubmitted = true;

      if (this.otpFormControl['mobile'].invalid) {
        return;
      }

      this.isLoading = true;

      const otpData = {
        mobile: this.otpFormControl['mobile'].value + ""
      };

      this.authFacade.sendOtp(otpData).subscribe({
        next: (res) => {
          this.isLoading = false;
          if (res.status === "success") {
            this.otpSent = true;
            this.otpFormControl['otp'].setValidators([Validators.required, Validators.pattern(/^\d{6}$/)]);
            this.otpFormControl['otp'].updateValueAndValidity();
            this.startOtpTimer();
            // Focus first OTP box
            setTimeout(() => {
              const firstInput = this.otpInputs?.toArray()[0];
              if (firstInput) {
                firstInput.nativeElement.focus();
              }
            }, 100);
          }
        },
        error: (err) => {
          this.isLoading = false;
          this.messageService.add({
            severity: 'warn',
            summary: this.t('errorMessages.loginFailed', 'Failed to login'),
            detail: err?.error?.message,
            life: 3000,
          });
        }
      });
    } else {
      // Verify OTP
      this.otpSubmitted = true;

      if (this.otpForm.invalid || !this.isOtpComplete()) {
        return;
      }

      this.isLoading = true;

      const verifyData = {
        userId: this.otpFormControl['mobile'].value + "",
        loginOtp: this.getOtpValue(),
        detail: true
      };

      this.authFacade.login(verifyData).subscribe({
        next: async (res) => {
          this.isLoading = false;
          if (res.status === "success") {
            if (this.isMaxSessionsReached(res)) {
              this.handleMaxSessionsReached(res);
            } else {
              await this.handleLoginSuccess(res);
            }
          }
        },
        error: (err) => {
          this.isLoading = false;
          this.messageService.add({
            severity: 'warn',
            summary: this.t('errorMessages.operationFailed', 'Failed'),
            detail: err?.error?.message,
            life: 3000,
          });
          console.error('OTP Verify Error', err);
        }
      });
    }
  }

  // MPIN Login
  onMpinLogin() {
    this.mpinSubmitted = true;

    if (this.mpinForm.invalid || !this.isMpinComplete()) {
      return;
    }

    this.isLoading = true;

    const mpinData = {
      userId: this.mpinFormControl['userId'].value,
      mpin: this.getMpinValue(),
      detail: true
    };

    this.authFacade.login(mpinData).subscribe({
      next: async (res) => {
        this.isLoading = false;
        if (res.status === "error") {
          this.authService.removeToken();
        } else if (this.isMaxSessionsReached(res)) {
          this.handleMaxSessionsReached(res);
        } else {
          await this.handleLoginSuccess(res);
          this.router.navigate(['/dashboards/analytics']);
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'warn',
          summary: this.t('errorMessages.operationFailed', 'Failed'),
          detail: err?.error?.message,
          life: 3000,
        });
        console.error('MPIN Login Error', err);
      }
    });
  }

  startOtpTimer() {
    this.otpTimer = 60;
    this.clearOtpTimer();

    this.otpTimerInterval = setInterval(() => {
      this.otpTimer--;
      if (this.otpTimer <= 0) {
        this.clearOtpTimer();
      }
    }, 1000);
  }

  clearOtpTimer() {
    if (this.otpTimerInterval) {
      clearInterval(this.otpTimerInterval);
      this.otpTimerInterval = null;
    }
  }

  resendOtp() {
    this.resetOtpBoxes();
    this.otpFormControl['otp'].reset();
    this.otpSubmitted = false;
    this.otpSent = false;
    this.onOtpLogin();
  }

  ngOnDestroy() {
    this.clearOtpTimer();
  }
}




