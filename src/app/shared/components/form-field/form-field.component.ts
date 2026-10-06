import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DoCheck,
  inject,
  input,
  signal,
} from '@angular/core';
import { AbstractControl, Validators } from '@angular/forms';
import { TranslationService } from '@/core/i18n';

/**
 * Universal Form Field Wrapper Component.
 * Enforces AGENTS.md Rule 3.B:
 *  - Automatically resolves and renders translated label text
 *  - Automatically renders the red asterisk (*) when control has Validators.required
 *  - Automatically inspects control errors (required, email, minlength, maxlength, pattern)
 *    and displays a localized <small class="p-error"> message when touched/dirty.
 */
@Component({
  selector: 'app-form-field',
  standalone: true,
  templateUrl: './form-field.component.html',
  styleUrl: './form-field.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormFieldComponent implements DoCheck {
  private readonly translation = inject(TranslationService);

  // ── Signal Inputs ───────────────────────────────────────────────────────────
  readonly control = input<AbstractControl | null>(null);
  readonly label = input<string>();
  readonly hint = input<string>();
  readonly forId = input<string>();
  readonly required = input<boolean | undefined>(undefined);
  readonly customErrorMessages = input<Record<string, string>>({});

  /**
   * Internal trigger signal to bridge Angular Reactive Forms state changes (touched, dirty, status)
   * into Angular Signal computed properties.
   */
  private readonly formStateTrigger = signal(0);
  private lastStateKey = '';

  ngDoCheck(): void {
    const ctrl = this.control();
    if (ctrl) {
      const hasReq = ctrl.hasValidator(Validators.required);
      const stateKey = `${ctrl.status}_${ctrl.touched}_${ctrl.dirty}_${ctrl.errors ? Object.keys(ctrl.errors).join(',') : ''}_${hasReq}`;
      if (this.lastStateKey !== stateKey) {
        this.lastStateKey = stateKey;
        this.formStateTrigger.update((v) => v + 1);
      }
    }
  }

  // ── Computed Properties ─────────────────────────────────────────────────────

  /**
   * Resolves translated label string.
   */
  readonly labelText = computed(() => {
    const raw = this.label();
    if (!raw) return '';
    const translated = this.translation.translate(raw);
    if (
      typeof translated === 'string' &&
      (translated.startsWith('label.') ||
        translated.startsWith('common.') ||
        translated.startsWith('buttons.') ||
        translated.startsWith('placeholder.'))
    ) {
      const fieldPart = translated.split('.').pop() || '';
      return fieldPart
        .replace(/([A-Z])/g, ' $1')
        .replace(/(\d+)/g, ' $1')
        .replace(/^./, (str) => str.toUpperCase())
        .trim();
    }
    return translated;
  });

  /**
   * Resolves translated hint string.
   */
  readonly hintText = computed(() => {
    const raw = this.hint();
    if (!raw) return '';
    return this.translation.translate(raw);
  });

  /**
   * Determines if control has Validators.required attached.
   */
  readonly isRequired = computed(() => {
    if (this.required() !== undefined) {
      return !!this.required();
    }
    this.formStateTrigger();
    const ctrl = this.control();
    if (!ctrl) return false;
    return ctrl.hasValidator(Validators.required);
  });

  /**
   * Evaluates if validation errors should currently be displayed.
   */
  readonly shouldDisplayError = computed(() => {
    this.formStateTrigger();
    const ctrl = this.control();
    if (!ctrl) return false;
    return ctrl.invalid && (ctrl.touched || ctrl.dirty);
  });

  /**
   * Evaluates and formats the primary active error message.
   */
  readonly resolvedErrorMessage = computed(() => {
    this.formStateTrigger();
    if (!this.shouldDisplayError()) return '';
    const ctrl = this.control();
    const errors = ctrl?.errors;
    if (!errors) return '';

    const labelName = this.labelText() || 'Field';
    const customMsgs = this.customErrorMessages();

    // Check custom overrides first
    for (const errorKey of Object.keys(errors)) {
      if (customMsgs[errorKey]) {
        return this.translation.translate(customMsgs[errorKey], undefined, {
          field: labelName,
          ...((typeof errors[errorKey] === 'object' && errors[errorKey] !== null)
            ? (errors[errorKey] as Record<string, unknown>)
            : {}),
        });
      }
    }

    // Standard validation error checks
    if (errors['required']) {
      return this.translation.translate('errorMessages.required', '{field} is required', {
        field: labelName,
      });
    }

    if (errors['email']) {
      return this.translation.translate(
        'errorMessages.email',
        'Please enter a valid email address',
      );
    }

    if (errors['minlength']) {
      return this.translation.translate(
        'errorMessages.minLength',
        '{field} must be at least {min} characters',
        {
          field: labelName,
          min: (errors['minlength'] as { requiredLength: number }).requiredLength,
        },
      );
    }

    if (errors['maxlength']) {
      return this.translation.translate(
        'errorMessages.maxLength',
        '{field} cannot exceed {max} characters',
        {
          field: labelName,
          max: (errors['maxlength'] as { requiredLength: number }).requiredLength,
        },
      );
    }

    if (errors['userIdTaken']) {
      return this.translation.translate(
        'errorMessages.userIdTaken',
        'This User ID is already taken. Please choose another.',
      );
    }

    if (errors['userIdCheckFailed']) {
      return this.translation.translate(
        'errorMessages.userIdCheckFailed',
        'Unable to verify User ID availability. Please try again.',
      );
    }

    if (errors['invalidPan']) {
      return this.translation.translate(
        'errorMessages.invalidPan',
        'PAN format is invalid (e.g. ABCDE1234F)',
      );
    }

    if (errors['invalidTan']) {
      return this.translation.translate(
        'errorMessages.invalidTan',
        'TAN format is invalid (e.g. ABCD12345E)',
      );
    }

    if (errors['invalidGst']) {
      return this.translation.translate(
        'errorMessages.invalidGst',
        'GST format is invalid (e.g. 22AAAAA0000A1Z5)',
      );
    }

    if (errors['pattern']) {
      const pat = String((errors['pattern'] as { requiredPattern?: string })?.requiredPattern || '');
      if (/A-Z\]\{5\}\[0-9\]\{4\}\[A-Z\]/i.test(pat) || /\[A-Z\]\{5\}/.test(pat)) {
        return this.translation.translate(
          'errorMessages.invalidPan',
          'PAN format is invalid (e.g. ABCDE1234F)',
        );
      }
      if (/A-Z\]\{4\}\[0-9\]\{5\}\[A-Z\]/i.test(pat) || /\[A-Z\]\{4\}\[0-9\]\{5\}/.test(pat)) {
        return this.translation.translate(
          'errorMessages.invalidTan',
          'TAN format is invalid (e.g. ABCD12345E)',
        );
      }
      if (/\[0-9\]\{2\}\[A-Z\]\{5\}/.test(pat) || /0-9\]\{2\}\[A-Z\]\{5\}/i.test(pat)) {
        return this.translation.translate(
          'errorMessages.invalidGst',
          'GST format is invalid (e.g. 22AAAAA0000A1Z5)',
        );
      }

      return this.translation.translate(
        'errorMessages.pattern',
        '{field} format is invalid',
        {
          field: labelName,
        },
      );
    }

    if (errors['phoneLength']) {
      const err = errors['phoneLength'] as { requiredLength?: number };
      return this.translation.translate(
        'errorMessages.phoneLength',
        '{field} must be {length} digits',
        {
          field: labelName,
          length: err?.requiredLength ?? 10,
        },
      );
    }

    if (errors['min']) {
      return this.translation.translate(
        'errorMessages.min',
        '{field} must be at least {min}',
        {
          field: labelName,
          min: (errors['min'] as { min: number }).min,
        },
      );
    }

    if (errors['max']) {
      return this.translation.translate(
        'errorMessages.max',
        '{field} cannot exceed {max}',
        {
          field: labelName,
          max: (errors['max'] as { max: number }).max,
        },
      );
    }

    // Fallback: if validator returns custom string message directly
    const firstKey = Object.keys(errors)[0];
    const firstVal = errors[firstKey];
    if (typeof firstVal === 'string') {
      return firstVal;
    }

    return this.translation.translate('errorMessages.pattern', 'Invalid value');
  });
}
