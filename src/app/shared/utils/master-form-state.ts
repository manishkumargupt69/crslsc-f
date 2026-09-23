import { computed, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { FormNavigationMode, FormNavigationState } from '@/core/guards/guard.models';

export interface MasterFormStateOptions<T = unknown> {
  defaultMode?: FormNavigationMode;
  initialValue?: T | null;
}

/**
 * Composable state manager for standard master form controllers.
 * Enforces AGENTS.md Rule 3.C:
 * - mode signal ('add' | 'edit' | 'view')
 * - isSubmitting signal (boolean)
 * - isReadOnly computed signal (mode() === 'view')
 * - automated form.markAllAsTouched() on failed submit validation
 */
export function createMasterFormState<T = unknown>(options?: MasterFormStateOptions<T>) {
  const mode = signal<FormNavigationMode>(options?.defaultMode ?? 'add');
  const isSubmitting = signal<boolean>(false);
  const initialValue = signal<T | null>(options?.initialValue ?? null);

  const isReadOnly = computed(() => mode() === 'view');
  const isEditMode = computed(() => mode() === 'edit');
  const isAddMode = computed(() => mode() === 'add');

  /**
   * Validates reactive form.
   * If invalid, automatically executes form.markAllAsTouched() to reveal validation errors.
   * If valid, invokes the provided submission handler.
   */
  const validateAndSubmit = async (
    form: FormGroup,
    onValidSubmit: () => Promise<void> | void,
  ): Promise<boolean> => {
    if (form.invalid) {
      form.markAllAsTouched();
      return false;
    }

    try {
      isSubmitting.set(true);
      await onValidSubmit();
      return true;
    } finally {
      isSubmitting.set(false);
    }
  };

  /**
   * Initializes state by inspecting router navigation extras or history state.
   */
  const initFromNavigation = (router: Router): FormNavigationState<T> | null => {
    const nav = router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as FormNavigationState<T> | undefined;

    if (navState) {
      if (navState.mode) {
        mode.set(navState.mode);
      } else if (navState.viewOnly) {
        mode.set('view');
      }
      if (navState.initialValue !== undefined) {
        initialValue.set(navState.initialValue);
      }
      return navState;
    }

    // Fallback: check window.history.state
    if (typeof window !== 'undefined' && window.history?.state) {
      const hist = window.history.state as FormNavigationState<T>;
      if (hist.mode || hist.initialValue !== undefined || hist.viewOnly !== undefined) {
        if (hist.mode) {
          mode.set(hist.mode);
        } else if (hist.viewOnly) {
          mode.set('view');
        }
        if (hist.initialValue !== undefined) {
          initialValue.set(hist.initialValue);
        }
        return hist;
      }
    }

    return null;
  };

  return {
    mode,
    isSubmitting,
    initialValue,
    isReadOnly,
    isEditMode,
    isAddMode,
    setMode: (newMode: FormNavigationMode) => mode.set(newMode),
    setSubmitting: (submitting: boolean) => isSubmitting.set(submitting),
    setInitialValue: (value: T | null) => initialValue.set(value),
    validateAndSubmit,
    initFromNavigation,
  };
}

export type MasterFormState<T = unknown> = ReturnType<typeof createMasterFormState<T>>;
