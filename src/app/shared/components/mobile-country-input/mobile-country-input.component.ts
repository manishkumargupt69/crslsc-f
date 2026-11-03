import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { OperationService } from '@/pages/masterData/operation/operation.service';

interface CountryOption {
  id: string | null;
  name: string;
  code: string;
  callingCode: string;
  maxMobileLength: number | null;
  label: string;
  searchText: string;
  flagCode: string;
}

@Component({
  selector: 'app-mobile-country-input',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, primeNgModules],
  templateUrl: './mobile-country-input.component.html',
  styleUrl: './mobile-country-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})

export class MobileCountryInputComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  @Input({ required: true }) formGroup!: FormGroup;
  @Input() mobileControlName = 'mobile';
  @Input() countryControlName = 'countryId';
  @Input() labelKey = 'label.mobile';
  @Input() labelFallback = 'Mobile';
  @Input() countryPlaceholderKey = 'placeholder.selectCountry';
  @Input() countryPlaceholderFallback = 'Select country';
  @Input() mobilePlaceholderKey = 'placeholder.enterMobile';
  @Input() mobilePlaceholderFallback = 'Enter mobile number';
  @Input() required = true;

  countries: CountryOption[] = [];
  loadingCountries = false;
  selectedCountry: CountryOption | null = null;

  private readonly geoService = inject(OperationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  private readonly mobileRequiredValidator = Validators.required;
  private readonly countryRequiredValidator = Validators.required;
  private mobileLengthValidators: ValidatorFn[] = [];
  private companyWatcherId: number | null = null;
  private lastSelectedCompanyId: string | null = null;

  ngOnInit(): void {
    this.bindCountrySelection();
    this.applyRequiredValidators();
    this.loadCountries();
    this.watchSelectedCompany();
  }

  ngOnDestroy(): void {
    if (this.companyWatcherId !== null) {
      window.clearInterval(this.companyWatcherId);
    }
  }

  get mobileControl(): FormControl<string | null> {
    return this.getControl(this.mobileControlName);
  }

  get countryControl(): FormControl<string | null> {
    return this.getControl(this.countryControlName);
  }

  get maxMobileLength(): number | null {
    return this.selectedCountry?.maxMobileLength ?? null;
  }

  get inputId(): string {
    return `${this.mobileControlName}-input`;
  }

  get surfaceClass(): string {
    const hasCountryError = this.hasCountryError();
    const hasMobileError = this.hasMobileError();
    return hasCountryError || hasMobileError
      ? 'mobile-country-field__surface mobile-country-field__surface--invalid'
      : 'mobile-country-field__surface';
  }

  onMobileInput(event: Event): void {
    const control = this.mobileControl;
    const input = event.target as HTMLInputElement | null;

    if (!input) {
      return;
    }

    const digitsOnly = input.value.replace(/\D/g, '');
    const nextValue = this.maxMobileLength
      ? digitsOnly.slice(0, this.maxMobileLength)
      : digitsOnly;

    if (control.value !== nextValue) {
      control.setValue(nextValue);
    }

    if (input.value !== nextValue) {
      input.value = nextValue;
    }
  }

  hasCountryError(errorKey?: string): boolean {
    return this.controlHasError(this.countryControl, errorKey);
  }

  hasMobileError(errorKey?: string): boolean {
    return this.controlHasError(this.mobileControl, errorKey);
  }

  getMobileErrorMessage(): string {
    if (this.hasMobileError('required')) {
      return this.t('errorMessages.mobileRequired', 'Mobile number is required');
    }

    if (this.hasMobileError('minlength') || this.hasMobileError('maxlength')) {
      return this.maxMobileLength
        ? this.t('errorMessages.mobileLengthExact', `Mobile number must be ${this.maxMobileLength} digits`)
        : this.t('errorMessages.mobileInvalid', 'Enter a valid mobile number');
    }

    if (this.hasMobileError('pattern')) {
      return this.t('errorMessages.phonePattern', 'Phone number must start with 6, 7, 8, or 9 and have 10 digits');
    }

    return this.t('errorMessages.mobileInvalid', 'Enter a valid mobile number');
  }

  trackByCountryCode(_: number, country: CountryOption): string {
    return country.code;
  }

  private bindCountrySelection(): void {
    this.countryControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((countryValue: string | null) => {
        this.syncSelectedCountry(countryValue);
        this.cdr.markForCheck();
      });
  }

  private loadCountries(): void {
    this.loadingCountries = true;

    this.geoService.getCountry({
      page: 1,
      limit: 500,
      sortBy: 'name',
      sortOrder: 'asc',
      select: { name: true, code: true, callingCode: true, maxMobileLength: true, id: true }
    })

      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: any) => {
          this.loadingCountries = false;
          this.countries = (response?.data?.data || [])
            .map((item: any) => this.normalizeCountry(item))
            .filter((country: CountryOption) => !!country.id && !!country.code);
          this.applySelectedCompanyCountry();
          this.syncSelectedCountry(this.countryControl.value ?? null);
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingCountries = false;
          this.countries = [];
          this.syncSelectedCountry(this.countryControl.value ?? null);
          this.cdr.markForCheck();
        }
      });
  }

  private normalizeCountry(item: any): CountryOption {
    const id = item?.id != null ? `${item.id}` : null;
    const code = `${item?.code || ''}`.trim().toUpperCase();
    const name = `${item?.name || ''}`.replace(/\s+/g, ' ').trim();
    const callingCode = `${item?.callingCode || ''}`.trim();
    const parsedMaxMobileLength = Number(item?.maxMobileLength);
    const maxMobileLength = Number.isFinite(parsedMaxMobileLength) && parsedMaxMobileLength > 0
      ? parsedMaxMobileLength
      : null;

    return {
      id,
      name,
      code,
      callingCode,
      maxMobileLength,
      label: `${name} (${code})`,
      searchText: `${name} ${code} ${callingCode}`.trim(),
      flagCode: code.toLowerCase()
    };
  }

  private syncSelectedCountry(countryValue: string | null): void {
    const companyCountry = this.getSelectedCompanyCountry();
    // Use company country only as a default when no explicit country value is provided.
    // If the user (or a form binding) has already set a country, honour that selection
    // instead of overriding it with the company country every time valueChanges fires.
    const matchedCountry = (!countryValue && companyCountry)
      ? this.findCountryByCompanyCountry(companyCountry)
      : this.findCountry(countryValue);

    this.selectedCountry = matchedCountry;

    if (matchedCountry?.id && this.countryControl.value !== matchedCountry.id) {
      this.countryControl.setValue(matchedCountry.id, { emitEvent: false });
    }

    this.applyRequiredValidators();
    this.applyMobileLengthValidators();
    this.cdr.markForCheck();
  }

  private findCountry(countryValue: string | null): CountryOption | null {
    if (!countryValue) {
      return null;
    }

    const normalizedValue = `${countryValue}`.trim();
    const normalizedCode = normalizedValue.toUpperCase();
    const normalizedCallingCode = normalizedValue.replace(/^\+/, '');

    return this.countries.find((country) => {
      const countryCallingCode = country.callingCode.replace(/^\+/, '');

      return country.id === normalizedValue
        || country.code === normalizedCode
        || country.callingCode === normalizedValue
        || countryCallingCode === normalizedCallingCode;
    }) || null;
  }

  private findCountryByCompanyCountry(companyCountry: any): CountryOption | null {
    if (!companyCountry) {
      return null;
    }

    const companyCode = `${companyCountry?.code || ''}`.trim().toUpperCase();
    const companyName = `${companyCountry?.name || ''}`.trim().toLowerCase();
    const companyCallingCode = `${companyCountry?.callingCode || ''}`.trim().replace(/^\+/, '');
    const parsedMaxMobileLength = Number(companyCountry?.maxMobileLength);
    const companyMaxMobileLength = Number.isFinite(parsedMaxMobileLength) && parsedMaxMobileLength > 0
      ? parsedMaxMobileLength
      : null;

    const matchedCountry = this.countries.find((country) => {
      const countryCallingCode = country.callingCode.replace(/^\+/, '');
      return (companyCode && country.code === companyCode) ||
        (companyName && country.name.toLowerCase() === companyName) ||
        (companyCallingCode && countryCallingCode === companyCallingCode);
    });

    if (!matchedCountry) {
      return null;
    }

    return {
      ...matchedCountry,
      callingCode: companyCountry?.callingCode || matchedCountry.callingCode,
      maxMobileLength: companyMaxMobileLength ?? matchedCountry.maxMobileLength,
      searchText: `${matchedCountry.name} ${matchedCountry.code} ${companyCountry?.callingCode || matchedCountry.callingCode}`.trim()
    };
  }

  private watchSelectedCompany(): void {
    this.lastSelectedCompanyId = localStorage.getItem('selectCompanyId');

    this.companyWatcherId = window.setInterval(() => {
      const currentCompanyId = localStorage.getItem('selectCompanyId');
      if (currentCompanyId !== this.lastSelectedCompanyId) {
        this.lastSelectedCompanyId = currentCompanyId;
        this.applySelectedCompanyCountry();
      }
    }, 1000);
  }

  private applySelectedCompanyCountry(): void {
    const companyCountry = this.getSelectedCompanyCountry();
    const matchedCountry = this.findCountryByCompanyCountry(companyCountry);

    if (!matchedCountry) {
      return;
    }

    this.selectedCountry = matchedCountry;

    if (matchedCountry.id && this.countryControl.value !== matchedCountry.id) {
      this.countryControl.setValue(matchedCountry.id, { emitEvent: false });
    }

    this.applyRequiredValidators();
    this.applyMobileLengthValidators();
    this.cdr.markForCheck();
  }

  private getSelectedCompanyCountry(): any | null {
    const selectedCompanyId = localStorage.getItem('selectCompanyId');
    const userData = this.readUserDataFromStorage();
    const userCompanies = Array.isArray(userData?.userCompany) ? userData.userCompany : [];

    if (!selectedCompanyId || !userCompanies.length) {
      return null;
    }

    const selectedCompany = userCompanies.find((companyItem: any) => companyItem?.companyId === selectedCompanyId);
    return selectedCompany?.company?.state?.country || null;
  }

  private readUserDataFromStorage(): any {
    const storageValue = localStorage.getItem('userData') || sessionStorage.getItem('userData');
    if (!storageValue) {
      return null;
    }

    try {
      return JSON.parse(storageValue);
    } catch {
      return null;
    }
  }

  private applyRequiredValidators(): void {
    if (this.required) {
      this.countryControl.addValidators(this.countryRequiredValidator);
    } else {
      this.countryControl.removeValidators(this.countryRequiredValidator);
    }
    this.countryControl.updateValueAndValidity({ emitEvent: false });

    if (this.required) {
      this.mobileControl.addValidators(this.mobileRequiredValidator);
    } else {
      this.mobileControl.removeValidators(this.mobileRequiredValidator);
    }
    this.mobileControl.updateValueAndValidity({ emitEvent: false });
  }

  private applyMobileLengthValidators(): void {
    const control = this.mobileControl;

    if (this.mobileLengthValidators.length) {
      control.removeValidators(this.mobileLengthValidators);
    }

    this.mobileLengthValidators = [];

    if (this.maxMobileLength) {
      this.mobileLengthValidators = [
        Validators.minLength(this.maxMobileLength),
        Validators.maxLength(this.maxMobileLength)
      ];
      control.addValidators(this.mobileLengthValidators);
    }

    const normalizedValue = `${control.value ?? ''}`.replace(/\D/g, '');
    const trimmedValue = this.maxMobileLength
      ? normalizedValue.slice(0, this.maxMobileLength)
      : normalizedValue;

    if (`${control.value ?? ''}` !== trimmedValue) {
      control.setValue(trimmedValue, { emitEvent: false });
    }

    control.updateValueAndValidity({ emitEvent: false });
  }

  private getControl(controlName: string): FormControl<string | null> {
    return this.formGroup.get(controlName) as FormControl<string | null>;
  }

  private controlHasError(control: AbstractControl | null, errorKey?: string): boolean {
    if (!control || !(control.touched || control.dirty)) {
      return false;
    }

    return errorKey ? !!control.errors?.[errorKey] : control.invalid;
  }
}



