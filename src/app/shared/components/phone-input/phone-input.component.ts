import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  OnInit,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TranslatePipe } from '../../../core/i18n';
import {
  CountryPhoneOption,
  FALLBACK_INDIA_COUNTRY,
} from './phone-input.models';
import { PhoneInputService } from './phone-input.service';

/**
 * Universal Shared Phone Number Input with Country Code Selection.
 * Adheres to AGENTS.md Rule 1, 3, 4, 6:
 * - Signal-First reactivity & ChangeDetectionStrategy.OnPush
 * - Separate phone control and country control bindings
 * - Geo Master country lookup with client-side caching
 * - Dynamic default to India (by ISO 'IN', 'India', or calling code '+91') for empty/new forms
 * - Preserves existing saved country IDs for edit modes
 * - Dynamic phone-length validation based on selected country metadata
 * - Digits-only phone input normalization
 * - Full localization support with fallback
 */
@Component({
  selector: 'app-phone-input',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    SelectModule,
    InputTextModule,
    TranslatePipe,
  ],
  templateUrl: './phone-input.component.html',
  styleUrl: './phone-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhoneInputComponent implements OnInit {
  private readonly phoneInputService = inject(PhoneInputService);
  private readonly destroyRef = inject(DestroyRef);

  // ── Signal Inputs ───────────────────────────────────────────────────────────
  readonly phoneControl = input<AbstractControl | null>(null);
  readonly countryControl = input<AbstractControl | null>(null);
  readonly formGroup = input<FormGroup | null>(null);
  readonly phoneControlName = input<string | null>(null);
  readonly countryControlName = input<string | null>(null);

  readonly placeholder = input<string>('placeholder.enterPhoneNumber');
  readonly isReadOnly = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly phoneId = input<string>('phone');

  // ── State Signals & Controls ────────────────────────────────────────────────
  readonly countryOptions = signal<CountryPhoneOption[]>([]);
  readonly selectedCountry = signal<CountryPhoneOption | null>(null);
  readonly phoneValue = signal<string>('');
  readonly loading = signal<boolean>(true);
  readonly countrySelectControl = new FormControl<CountryPhoneOption | null>(null);

  // ── Computed Properties ─────────────────────────────────────────────────────
  readonly isDisabled = computed(() => this.disabled() || this.isReadOnly());

  readonly placeholderText = computed(() => {
    const custom = this.placeholder();
    return custom || 'placeholder.enterPhoneNumber';
  });

  get resolvedPhoneControl(): AbstractControl | null {
    const direct = this.phoneControl();
    if (direct) return direct;
    const fg = this.formGroup();
    const name = this.phoneControlName();
    if (fg && name) return fg.get(name);
    return null;
  }

  get resolvedCountryControl(): AbstractControl | null {
    const direct = this.countryControl();
    if (direct) return direct;
    const fg = this.formGroup();
    const name = this.countryControlName();
    if (fg && name) return fg.get(name);
    return null;
  }

  // Dynamic phone length validator
  private readonly dynamicLengthValidator: ValidatorFn = (
    control: AbstractControl,
  ): ValidationErrors | null => {
    const val = control.value;
    if (val === null || val === undefined || val === '') {
      return null; // Preserves optionality! Optional fields remain valid when empty
    }
    const maxLen = this.selectedCountry()?.maxMobileLength;
    if (typeof maxLen === 'number' && maxLen > 0) {
      const digits = String(val).replace(/\D/g, '');
      if (digits.length !== maxLen) {
        return {
          phoneLength: {
            requiredLength: maxLen,
            actualLength: digits.length,
          },
        };
      }
    }
    return null;
  };

  private activePhoneControlRef: AbstractControl | null = null;
  private activeCountryControlRef: AbstractControl | null = null;

  constructor() {
    // Re-bind when control inputs change
    effect(() => {
      const pCtrl = this.resolvedPhoneControl;
      if (pCtrl && pCtrl !== this.activePhoneControlRef) {
        untracked(() => this.setupPhoneControl(pCtrl));
      }
    });

    effect(() => {
      const cCtrl = this.resolvedCountryControl;
      if (cCtrl && cCtrl !== this.activeCountryControlRef) {
        untracked(() => this.setupCountryControl(cCtrl));
      }
    });

    effect(() => {
      const selected = this.selectedCountry();
      untracked(() => {
        if (this.countrySelectControl.value !== selected) {
          this.countrySelectControl.setValue(selected, { emitEvent: false });
        }
      });
    });

    this.countrySelectControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((country) => {
        if (country) {
          this.onCountrySelect(country);
        }
      });
  }

  ngOnInit(): void {
    this.loadCountries();
  }

  private setupPhoneControl(control: AbstractControl): void {
    this.activePhoneControlRef = control;
    control.addValidators(this.dynamicLengthValidator);

    const initialDigits = String(control.value || '').replace(/\D/g, '');
    this.phoneValue.set(initialDigits);

    control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
      const clean = val !== null && val !== undefined ? String(val).replace(/\D/g, '') : '';
      if (clean !== this.phoneValue()) {
        this.phoneValue.set(clean);
      }
    });
  }

  private setupCountryControl(control: AbstractControl): void {
    this.activeCountryControlRef = control;

    // Listen for asynchronous external updates (e.g., form.patchValue on edit load)
    control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
      if (val !== null && val !== undefined && val !== '') {
        const countries = this.countryOptions();
        if (countries.length > 0) {
          const match = this.phoneInputService.findCountry(countries, val);
          if (match && match.id !== this.selectedCountry()?.id) {
            this.selectedCountry.set(match);
            this.resolvedPhoneControl?.updateValueAndValidity({ emitEvent: false });
          }
        }
      }
    });

    // If countries are already loaded, resolve immediately
    if (this.countryOptions().length > 0) {
      this.resolveInitialCountry(this.countryOptions());
    }
  }

  private loadCountries(): void {
    this.loading.set(true);
    this.phoneInputService
      .getCountries()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (countries) => {
          this.countryOptions.set(countries);
          this.loading.set(false);
          this.resolveInitialCountry(countries);
        },
        error: () => {
          this.countryOptions.set([FALLBACK_INDIA_COUNTRY]);
          this.loading.set(false);
          this.resolveInitialCountry([FALLBACK_INDIA_COUNTRY]);
        },
      });
  }

  /**
   * Evaluates the default country precedence:
   * 1. Existing country value loaded from the record / form.
   * 2. India, dynamically resolved from Geo Master country options, when no country value exists.
   */
  private resolveInitialCountry(countries: CountryPhoneOption[]): void {
    const cCtrl = this.resolvedCountryControl;
    const currentVal = cCtrl?.value;

    // 1. Existing value present -> match and preserve
    if (currentVal !== null && currentVal !== undefined && currentVal !== '') {
      const matched = this.phoneInputService.findCountry(countries, currentVal);
      if (matched) {
        this.selectedCountry.set(matched);
        if (cCtrl && cCtrl.value !== matched.id) {
          cCtrl.setValue(matched.id, { emitEvent: false });
        }
        this.resolvedPhoneControl?.updateValueAndValidity({ emitEvent: false });
        return;
      }
    }

    // 2. Empty / new value -> default dynamically to India
    const india = this.phoneInputService.findIndia(countries) || countries[0];
    if (india) {
      this.selectedCountry.set(india);
      if (cCtrl && (currentVal === null || currentVal === undefined || currentVal === '')) {
        cCtrl.setValue(india.id, { emitEvent: false });
      }
      this.resolvedPhoneControl?.updateValueAndValidity({ emitEvent: false });
    }
  }

  onCountrySelect(country: CountryPhoneOption | null): void {
    if (!country) return;
    this.selectedCountry.set(country);

    const cCtrl = this.resolvedCountryControl;
    if (cCtrl) {
      cCtrl.setValue(country.id);
      cCtrl.markAsDirty();
      cCtrl.markAsTouched();
    }

    // Update phone control validation with selected country's phone length
    const pCtrl = this.resolvedPhoneControl;
    if (pCtrl) {
      pCtrl.updateValueAndValidity();
    }
  }

  onPhoneInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    let digits = inputEl.value.replace(/\D/g, '');
    const maxLen = this.selectedCountry()?.maxMobileLength;

    if (typeof maxLen === 'number' && maxLen > 0 && digits.length > maxLen) {
      digits = digits.slice(0, maxLen);
    }

    inputEl.value = digits;
    this.phoneValue.set(digits);

    const pCtrl = this.resolvedPhoneControl;
    if (pCtrl) {
      pCtrl.setValue(digits);
      pCtrl.markAsDirty();
    }
  }

  onPhoneBlur(): void {
    const pCtrl = this.resolvedPhoneControl;
    if (pCtrl) {
      pCtrl.markAsTouched();
    }
    const cCtrl = this.resolvedCountryControl;
    if (cCtrl) {
      cCtrl.markAsTouched();
    }
  }

  onFlagError(event: Event, country: CountryPhoneOption): void {
    const target = event.target as HTMLElement | null;
    if (target) {
      target.style.display = 'none';
      const fallback = target.nextElementSibling as HTMLElement | null;
      if (fallback) {
        fallback.style.display = 'inline-block';
      }
    }
  }
}
