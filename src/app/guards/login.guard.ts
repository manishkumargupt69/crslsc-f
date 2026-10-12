import { Injectable, inject } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { AuthService } from '@/pages/auth/auth.service';

@Injectable({ providedIn: 'root' })
export class LoginGuard implements CanActivate {
  private authService = inject(AuthService);

  constructor(private router: Router) {}
  
  isLoggedIn(): boolean {
    try {
      const loginInfo = localStorage.getItem('loginInfo');
      if (!loginInfo) return false;
      
      const parsedInfo = JSON.parse(loginInfo);
      return !!parsedInfo?.token;
    } catch (error) {
      console.error('Error parsing login info:', error);
      return false;
    }
  }

  private isLoggedInRecoveryAccess(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    return route.routeConfig?.path === 'forgotpassword' &&
      route.queryParamMap.get('allowLoggedInRecovery') === 'true' &&
      state.url.startsWith('/auth/forgotpassword');
  }

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    if (this.isLoggedIn()) {
      if (this.isLoggedInRecoveryAccess(route, state)) {
        return true;
      }
      // User is already logged in, redirect to dashboard
      const targetUrl = this.authService.isVendor() ? '/dashboards/vendor-dashboard' : '/dashboards';
      this.router.navigate([targetUrl]);
      return false;
    }
    // User is not logged in, allow access to login page
    return true;
  }
}
