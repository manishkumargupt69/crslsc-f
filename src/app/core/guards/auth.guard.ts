import { inject, Injectable } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivate,
  CanActivateFn,
  CanMatchFn,
  GuardResult,
  MaybeAsync,
  PartialMatchRouteSnapshot,
  Route,
  Router,
  RouterStateSnapshot,
  UrlSegment,
} from '@angular/router';
import { SessionStore } from '@/core/session';

/**
 * Modern Angular 22 Functional Auth Guard.
 * Protects private application routes from unauthenticated access.
 * If unauthenticated, redirects to '/auth/login' preserving the intended target URL in returnUrl query param.
 */
export const authGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
): MaybeAsync<GuardResult> => {
  const sessionStore = inject(SessionStore);
  const router = inject(Router);

  if (sessionStore.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/auth/login'], {
    queryParams: {
      returnUrl: state.url,
    },
  });
};

/**
 * CanMatch variant to prevent lazy-loading feature chunks for unauthenticated users.
 */
export const authCanMatchGuard: CanMatchFn = (
  route: Route,
  segments: UrlSegment[],
  currentSnapshot?: PartialMatchRouteSnapshot,
): MaybeAsync<GuardResult> => {
  const sessionStore = inject(SessionStore);
  const router = inject(Router);

  if (sessionStore.isAuthenticated()) {
    return true;
  }

  const fullUrl = '/' + segments.map((s) => s.path).join('/');
  return router.createUrlTree(['/auth/login'], {
    queryParams: {
      returnUrl: fullUrl,
    },
  });
};

/**
 * Class-based adapter for legacy route declarations.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {
  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot,
  ): MaybeAsync<GuardResult> {
    return authGuard(route, state);
  }
}
