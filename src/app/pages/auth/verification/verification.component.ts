import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';

import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../auth.service';
import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';

@Component({
    selector: 'app-verification',
    standalone: true,
    imports: [ButtonModule, RouterModule, FormsModule, CommonModule, AuthLayoutComponent],
    templateUrl: './verification.component.html',
    styleUrls: ['./verification.component.scss']
})
export class Verification {
    otpValues: string[] = ["", "", "", "", "", ""];
    otpSent: boolean = false;
    resendTimer: number = 0;
    timerInterval: any;
    expiryTime: number | null = null;
    resetType: 'password' | 'mpin' = 'password';
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    year = new Date().getFullYear();

    constructor(private authService: AuthService, private router: Router) { }

    ngOnInit() {
        const nav = history.state;
        if (nav && nav.source === 'mpin') {
            this.resetType = 'mpin';
        }

        const expiry = this.authService.getOtpExpiry();
        if (expiry) {
            this.startResendTimerFromExpiry(expiry);
        } else {
            this.startResendTimer(); // fallback if expiry is missing
        }
    }

    startResendTimer() {
        this.otpSent = false;
        this.resendTimer = 60;
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            this.resendTimer--;
            if (this.resendTimer <= 0) {
                this.otpSent = true;
                clearInterval(this.timerInterval);
            }
        }, 1000);
    }

    startResendTimerFromExpiry(expiryTime: number) {
        this.otpSent = false;
        this.expiryTime = expiryTime;
        if (this.timerInterval) clearInterval(this.timerInterval);

        const updateTimer = () => {
            const now = Date.now();
            this.resendTimer = Math.max(Math.ceil((expiryTime - now) / 1000), 0);
            if (this.resendTimer <= 0) {
                this.otpSent = true;
                clearInterval(this.timerInterval);
            }
        };

        updateTimer();
        this.timerInterval = setInterval(updateTimer, 1000);
    }

    onInput(event: any, index: number, nextInput: any) {
        let value = event.target.value.replace(/[^0-9]/g, ''); // Remove non-digits
        if (value.length > 1) value = value.charAt(0); // Only one digit
        this.otpValues[index] = value;
        event.target.value = value;
        if (value && nextInput) {
            nextInput.focus();
        }
    }

    onKeyDown(event: KeyboardEvent, index: number, currentInput: any, prevInput: any) {
        if (event.key === 'Backspace' && !this.otpValues[index] && prevInput) {
            prevInput.focus();
        }
    }

    get isOtpComplete() {
        return this.otpValues.every(v => v.length === 1);
    }

    onSubmit() {
        const otp = this.otpValues.join("");
        if (otp.length !== 6) return;
        const payload = {
            mobile: this.authService.getMobileNumber(),
            otp,
            purpose: this.resetType === 'mpin' ? 'FORGOT_MPIN' : 'FORGOT_PASSWORD'
        }
        this.authService.verifyOtp(payload).subscribe({
            next: (res: any) => {
                this.authService.setResetToken(res?.resetToken || res?.data?.resetToken);
                this.router.navigate(['/auth/newpassword'], {
                    state: { source: this.resetType === 'mpin' ? 'mpin' : 'password' }
                });
            },
            error: (err) => {
                alert(this.t('errorMessages.otpVerificationFailed', 'OTP verification failed') + ': ' + (err?.error?.message || err.message));
            }
        });
    }

    onResend() {
        this.otpValues = ["", "", "", "", "", ""];
        this.startResendTimer();
    }

    ngOnDestroy() {
        if (this.timerInterval) clearInterval(this.timerInterval);
    }
}




