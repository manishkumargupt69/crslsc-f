import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class OtpFlowGuard implements CanActivate {
  constructor(private router: Router) {}

  canActivate(): boolean {
    // Check for mobile number in sessionStorage
    const mobile = sessionStorage.getItem('otpMobile');
    if (mobile) {
      return true;
    }
    // If not present, redirect to forgot password
    this.router.navigate(['/auth/forgotpassword']);
    return false;
  }
}
