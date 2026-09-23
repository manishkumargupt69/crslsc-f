import { inject, Injectable } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanDeactivate,
  CanDeactivateFn,
  GuardResult,
  MaybeAsync,
  RouterStateSnapshot,
} from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { TranslationService } from '@/core/i18n';
import { ComponentCanDeactivate } from './guard.models';

/**
 * Modern Angular 22 CanDeactivate Guard.
 * Enforces AGENTS.md Rule 3 (Unsaved Changes Confirmation):
 * Prompts user with PrimeNG ConfirmationService when leaving a dirty form screen.
 */
export const unsavedChangesGuard: CanDeactivateFn<ComponentCanDeactivate> = (
  component: ComponentCanDeactivate,
  currentRoute: ActivatedRouteSnapshot,
  currentState: RouterStateSnapshot,
  nextState: RouterStateSnapshot,
): MaybeAsync<GuardResult> => {
  if (!component || typeof component.canDeactivate !== 'function') {
    return true;
  }

  const result = component.canDeactivate();

  // If result is an Observable or Promise
  if (typeof (result as Promise<boolean>)?.then === 'function' || typeof (result as any)?.subscribe === 'function') {
    return result as MaybeAsync<GuardResult>;
  }

  // If component reports it can deactivate without confirmation
  if (result === true) {
    return true;
  }

  // Component reported false (is dirty): trigger PrimeNG ConfirmationService
  const confirmationService = inject(ConfirmationService, { optional: true });
  const translationService = inject(TranslationService, { optional: true });

  if (!confirmationService) {
    const msg =
      translationService?.translate(
        'dialogs.unsavedChangesMessage',
        'You have unsaved changes. Are you sure you want to leave?',
      ) ?? 'You have unsaved changes. Are you sure you want to leave?';
    return typeof window !== 'undefined' ? window.confirm(msg) : true;
  }

  return new Promise<boolean>((resolve) => {
    const header =
      translationService?.translate('dialogs.unsavedChangesTitle', 'Unsaved Changes') ??
      'Unsaved Changes';
    const message =
      translationService?.translate(
        'dialogs.unsavedChangesMessage',
        'You have unsaved changes. Are you sure you want to discard them and leave?',
      ) ?? 'You have unsaved changes. Are you sure you want to discard them and leave?';
    const acceptLabel = translationService?.translate('buttons.proceed', 'Leave') ?? 'Leave';
    const rejectLabel = translationService?.translate('buttons.cancel', 'Stay') ?? 'Stay';

    confirmationService.confirm({
      header,
      message,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel,
      rejectLabel,
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => resolve(true),
      reject: () => resolve(false),
    });
  });
};

/**
 * Class-based adapter for legacy route declarations.
 */
@Injectable({
  providedIn: 'root',
})
export class UnsavedChangesGuard implements CanDeactivate<ComponentCanDeactivate> {
  canDeactivate(
    component: ComponentCanDeactivate,
    currentRoute: ActivatedRouteSnapshot,
    currentState: RouterStateSnapshot,
    nextState: RouterStateSnapshot,
  ): MaybeAsync<GuardResult> {
    return unsavedChangesGuard(component, currentRoute, currentState, nextState);
  }
}
