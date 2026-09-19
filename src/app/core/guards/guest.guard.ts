import { inject, Injectable } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivate,
  CanActivateFn,
  GuardResult,
  MaybeAsync,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { SessionStore } from '@/core/session';

/**
 * Modern Angular 22 Functional Guest Guard (Login Guard).
 * Prevents authenticated users from accessing public authentication pages (e.g., login, forgot-password).
 * Redirects authenticated users to the main dashboard.
 */
export const guestGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
): MaybeAsync<GuardResult> => {
  const sessionStore = inject(SessionStore);
  const router = inject(Router);

  if (sessionStore.isAuthenticated()) {
    const returnUrl = route.queryParamMap.get('returnUrl');
    const target = returnUrl && !returnUrl.startsWith('/auth') ? returnUrl : '/dashboard';
    return router.createUrlTree([target]);
  }

  return true;
};

/**
 * Class-based adapter for legacy route declarations.
 */
@Injectable({
  providedIn: 'root',
})
export class GuestGuard implements CanActivate {
  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot,
  ): MaybeAsync<GuardResult> {
    return guestGuard(route, state);
  }
}
