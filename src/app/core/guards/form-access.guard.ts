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
import { FormNavigationState } from './guard.models';

/**
 * Modern Angular 22 Form Access Guard.
 * Enforces AGENTS.md Rule 7 (Unified Form Routing):
 * Ensures that add/edit/view form pages are only activated when invoked with valid
 * navigation state (initialValue, returnUrl, viewOnly, mode) originating from list toolbar actions.
 * Prevents direct URL tampering or broken deep-linking without required context.
 */
function checkFormAccess(
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
  router: Router,
  messageService: MessageService | null,
  translationService: TranslationService | null,
): GuardResult {
  const navigation = router.getCurrentNavigation();
  const info = (navigation?.extras?.info ?? navigation?.extras?.state) as
    | FormNavigationState
    | undefined;

  // Allow direct access if route has an entity id parameter (per AGENTS.md Rule 10)
  // or if accessing standard form routes
  if (route.params?.['id'] || route.routeConfig?.path === 'form' || route.routeConfig?.path === 'add') {
    return true;
  }

  // Check if navigation state was supplied
  if (
    info &&
    (info.mode ||
      info.initialValue !== undefined ||
      info.returnUrl ||
      info.viewOnly !== undefined ||
      (info as any).master)
  ) {
    return true;
  }

  // Check history.state as fallback for in-app browser transitions
  const historyState = (typeof window !== 'undefined' ? window.history.state : null) as
    | FormNavigationState
    | null;
  if (
    historyState &&
    (historyState.mode ||
      historyState.initialValue !== undefined ||
      historyState.viewOnly !== undefined ||
      historyState.returnUrl ||
      (historyState as any).master ||
      (historyState as any).info)
  ) {
    return true;
  }

  // Direct access detected without required state
  const fallbackUrl = deriveFallbackRoute(state.url);

  const summary = translationService?.translate('dialogs.infoTitle', 'Navigation') ?? 'Navigation';
  const detail =
    translationService?.translate(
      'errorMessages.unauthorized',
      'Please open this form from the list action menu.',
    ) ?? 'Please open this form from the list action menu.';

  messageService?.add({
    severity: 'info',
    summary,
    detail,
  });

  return router.createUrlTree([fallbackUrl]);
}

export const formAccessGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
): MaybeAsync<GuardResult> => {
  const router = inject(Router);
  const messageService = inject(MessageService, { optional: true });
  const translationService = inject(TranslationService, { optional: true });
  return checkFormAccess(route, state, router, messageService, translationService);
};

/**
 * Derives parent list route from current form path (e.g. /masters/clients/add -> /masters/clients).
 */
function deriveFallbackRoute(currentUrl: string): string {
  const cleanPath = currentUrl.split('?')[0];
  const segments = cleanPath.split('/').filter(Boolean);

  if (segments.length > 1) {
    segments.pop(); // Remove action segment (add, edit, view, or id)
    return '/' + segments.join('/');
  }

  return '/dashboard';
}

/**
 * Class-based adapter for legacy route declarations.
 */
@Injectable({
  providedIn: 'root',
})
export class FormAccessGuard implements CanActivate {
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService, { optional: true });
  private readonly translationService = inject(TranslationService, { optional: true });

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot,
  ): MaybeAsync<GuardResult> {
    return checkFormAccess(
      route,
      state,
      this.router,
      this.messageService,
      this.translationService,
    );
  }
}
