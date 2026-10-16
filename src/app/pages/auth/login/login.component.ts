import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, OnDestroy, OnInit, AfterViewInit, ViewChildren, QueryList, ElementRef, ViewChild, NgZone } from '@angular/core';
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
import { BrandService } from '@/core/services/brand.service';
import { LayoutService } from '@/layout/service/layout.service';

interface GoldenParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  hue: number;
}

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterModule, ReactiveFormsModule, NgIf, NgClass, NgFor],
  providers: [ConfirmationService, MessageService],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class Login implements OnInit, AfterViewInit, OnDestroy {
  authService = inject(AuthService);
  router = inject(Router);
  commonService = inject(CommonFunctionService);
  fb = inject(FormBuilder);
  authFacade = inject(AuthFacade);
  translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private fcmMessaging = inject(FcmMessagingService);
  readonly brand = inject(BrandService);
  readonly layoutService = inject(LayoutService);
  private ngZone = inject(NgZone);

  // 60fps Golden Constellation Particle Engine
  @ViewChild('particleCanvas') particleCanvas!: ElementRef<HTMLCanvasElement>;
  private animFrameId: number | null = null;
  private particles: GoldenParticle[] = [];
  private mouse = { x: -1000, y: -1000, radius: 170 };
  private resizeHandler: (() => void) | null = null;
  private mouseMoveHandler: ((e: MouseEvent) => void) | null = null;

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
  authView: 'login' | 'forgot' | 'reset' = 'login';
  loginMethod: 'password' | 'otp' | 'mpin' = 'password';
  forgotType: 'password' | 'mpin' = 'password';
  resetType: 'password' | 'mpin' = 'password';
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
    try {
      const savedTheme = localStorage.getItem('login_theme');
      if (savedTheme) {
        const isDark = savedTheme === 'dark';
        if (this.layoutService.layoutConfig().darkTheme !== isDark) {
          this.layoutService.layoutConfig.update(prev => ({
            ...prev,
            darkTheme: isDark
          }));
        }
      } else {
        const rawUserData = localStorage.getItem('userData');
        if (rawUserData) {
          const parsed = JSON.parse(rawUserData);
          if (parsed.darkTheme !== undefined) {
            const isDark = !!parsed.darkTheme;
            localStorage.setItem('login_theme', isDark ? 'dark' : 'light');
            if (this.layoutService.layoutConfig().darkTheme !== isDark) {
              this.layoutService.layoutConfig.update(prev => ({
                ...prev,
                darkTheme: isDark
              }));
            }
          }
        }
      }
    } catch (_) {}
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
      const activeDarkTheme = this.layoutService.layoutConfig().darkTheme;
      if (updatedLoginData?.userData) {
        updatedLoginData.userData.darkTheme = activeDarkTheme;
        sessionStorage.setItem('userData', JSON.stringify(updatedLoginData.userData));
      }
      try {
        localStorage.setItem('login_theme', activeDarkTheme ? 'dark' : 'light');
      } catch (_) {}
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
            await this.handleLoginSuccess(res);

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

  ngAfterViewInit(): void {
    this.initParticleEngine();
  }

  // 60fps Interactive Golden Particle Engine
  private initParticleEngine(): void {
    const canvas = this.particleCanvas?.nativeElement;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.ngZone.runOutsideAngular(() => {
      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        this.createParticles(canvas.width, canvas.height);
      };

      this.resizeHandler = resize;
      window.addEventListener('resize', resize, { passive: true });

      this.mouseMoveHandler = (e: MouseEvent) => {
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
      };
      window.addEventListener('mousemove', this.mouseMoveHandler, { passive: true });

      resize();

      const render = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const nodeCount = this.particles.length;

        for (let i = 0; i < nodeCount; i++) {
          const p1 = this.particles[i];

          // React to cursor movement: repulsion & particle attraction
          const dxMouse = this.mouse.x - p1.x;
          const dyMouse = this.mouse.y - p1.y;
          const distMouse = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse);

          if (distMouse < this.mouse.radius && distMouse > 0) {
            const force = (this.mouse.radius - distMouse) / this.mouse.radius;
            // Push away from cursor smoothly
            p1.x -= (dxMouse / distMouse) * force * 2.2;
            p1.y -= (dyMouse / distMouse) * force * 2.2;
          }

          p1.x += p1.vx;
          p1.y += p1.vy;

          // Bounce off edges
          if (p1.x < 0) { p1.x = 0; p1.vx *= -1; }
          if (p1.x > canvas.width) { p1.x = canvas.width; p1.vx *= -1; }
          if (p1.y < 0) { p1.y = 0; p1.vy *= -1; }
          if (p1.y > canvas.height) { p1.y = canvas.height; p1.vy *= -1; }

          // Connecting constellation lines for nearby particles
          for (let j = i + 1; j < nodeCount; j++) {
            const p2 = this.particles[j];
            const dx = p1.x - p2.x;
            const dy = p1.y - p2.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 125) {
              const alpha = (1 - dist / 125) * 0.28;
              ctx.beginPath();
              // Golden amber connecting gradient line
              ctx.strokeStyle = `rgba(255, 140, 40, ${alpha})`;
              ctx.lineWidth = 0.85;
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
          }

          // Draw floating golden/red dot with soft glow
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
          // HSL: warm golden amber to glowing crimson red
          ctx.fillStyle = `hsla(${p1.hue}, 95%, 55%, ${p1.alpha})`;
          ctx.shadowBlur = 8;
          ctx.shadowColor = `hsla(${p1.hue}, 100%, 50%, 0.6)`;
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        this.animFrameId = requestAnimationFrame(render);
      };

      this.animFrameId = requestAnimationFrame(render);
    });
  }

  private createParticles(width: number, height: number): void {
    const count = Math.min(75, Math.max(35, Math.floor((width * height) / 22000)));
    this.particles = [];

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.55,
        vy: (Math.random() - 0.5) * 0.55,
        radius: Math.random() * 2.2 + 1.2,
        alpha: Math.random() * 0.45 + 0.45,
        // Mix of warm golden amber (32), bright gold (42), and rich fiery red (10)
        hue: Math.random() > 0.4 ? (Math.random() * 15 + 28) : (Math.random() * 12 + 6)
      });
    }
  }

  focusLogin(): void {
    const el = document.getElementById('loginCard');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const firstInput = el.querySelector('input') as HTMLInputElement;
      if (firstInput) firstInput.focus();
    }
  }

  toggleDarkMode(): void {
    const isDark = !this.layoutService.layoutConfig().darkTheme;
    this.layoutService.layoutConfig.update(prev => ({
      ...prev,
      darkTheme: isDark
    }));
    try {
      localStorage.setItem('login_theme', isDark ? 'dark' : 'light');
      const rawUserData = localStorage.getItem('userData');
      if (rawUserData) {
        const parsed = JSON.parse(rawUserData);
        parsed.darkTheme = isDark;
        localStorage.setItem('userData', JSON.stringify(parsed));
        sessionStorage.setItem('userData', JSON.stringify(parsed));
      }
    } catch (_) {}
  }

  ngOnDestroy(): void {
    this.clearOtpTimer();
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.mouseMoveHandler) {
      window.removeEventListener('mousemove', this.mouseMoveHandler);
      this.mouseMoveHandler = null;
    }
  }
}




