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
import { MessageService } from 'primeng/api';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { PermissionRouteData } from './guard.models';

/**
 * Modern Angular 22 Functional Permission Guard.
 * Enforces role-based and granular permission checks per AGENTS.md Rule 10.
 */
export const permissionGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
): MaybeAsync<GuardResult> => {
  const sessionStore = inject(SessionStore);
  const router = inject(Router);
  const messageService = inject(MessageService, { optional: true });
  const translationService = inject(TranslationService, { optional: true });

  const data = route.data as PermissionRouteData;
  const singlePerm = data.permission;
  const permissionsList = data.permissions ?? (singlePerm ? [singlePerm] : []);
  const rolesList = data.roles ?? [];
  const requireAll = data.requireAll ?? false;
  const fallbackRedirect = data.redirectTo ?? '/dashboard';

  // 1. Role verification
  if (rolesList.length > 0) {
    const userRole = sessionStore.userRole();
    const hasRole = userRole ? rolesList.includes(userRole) : false;
    if (!hasRole) {
      notifyUnauthorized(messageService, translationService);
      return router.createUrlTree([fallbackRedirect]);
    }
  }

  // 2. Permission verification
  if (permissionsList.length > 0) {
    const hasAccess = requireAll
      ? permissionsList.every((p) => sessionStore.hasPermission(p))
      : sessionStore.hasAnyPermission(permissionsList);

    if (!hasAccess) {
      notifyUnauthorized(messageService, translationService);
      return router.createUrlTree([fallbackRedirect]);
    }
  }

  return true;
};

function notifyUnauthorized(
  messageService: MessageService | null,
  translationService: TranslationService | null,
): void {
  const summary =
    translationService?.translate('dialogs.warningTitle', 'Access Denied') ?? 'Access Denied';
  const detail =
    translationService?.translate(
      'errorMessages.unauthorized',
      'You do not have permission to perform this action',
    ) ?? 'You do not have permission to perform this action';

  messageService?.add({
    severity: 'warn',
    summary,
    detail,
  });
}

/**
 * Class-based adapter for legacy route declarations.
 */
@Injectable({
  providedIn: 'root',
})
export class PermissionGuard implements CanActivate {
  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot,
  ): MaybeAsync<GuardResult> {
    return permissionGuard(route, state);
  }
}
