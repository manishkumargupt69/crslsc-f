import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { DEFAULT_LANGUAGE, TranslationService } from '../../../core/i18n';
import { GeoMastersService } from '../../../pages/masters/geo-masters.service';
import { PhoneInputComponent } from './phone-input.component';
import { PhoneInputService } from './phone-input.service';

describe('PhoneInputComponent', () => {
  let fixture: ComponentFixture<PhoneInputComponent>;
  let component: PhoneInputComponent;
  let geoMastersServiceMock: {
    searchCountries: ReturnType<typeof vi.fn>;
  };
  let translationServiceMock: {
    translate: ReturnType<typeof vi.fn>;
    currentLanguage: any;
    dictionary: any;
  };

  const mockCountries = [
    {
      id: 'geo-in-101',
      code: 'IN',
      name: 'India',
      callingCode: '+91',
      maxMobileLength: 10,
    },
    {
      id: 'geo-us-102',
      code: 'US',
      name: 'United States',
      callingCode: '+1',
      maxMobileLength: 10,
    },
    {
      id: 'geo-ae-103',
      code: 'AE',
      name: 'United Arab Emirates',
      callingCode: '+971',
      maxMobileLength: 9,
    },
    {
      id: 'geo-sg-104',
      code: 'SG',
      name: 'Singapore',
      callingCode: '+65',
      maxMobileLength: 8,
    },
  ];

  beforeEach(async () => {
    geoMastersServiceMock = {
      searchCountries: vi.fn().mockReturnValue(
        of({
          data: {
            data: mockCountries,
            total: mockCountries.length,
          },
        }),
      ),
    };

    translationServiceMock = {
      translate: vi.fn((key: string, fallback?: string) => fallback || key),
      currentLanguage: signal('en'),
      dictionary: signal(DEFAULT_LANGUAGE),
    };

    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, PhoneInputComponent],
      providers: [
        PhoneInputService,
        { provide: GeoMastersService, useValue: geoMastersServiceMock },
        { provide: TranslationService, useValue: translationServiceMock },
      ],
    }).compileComponents();
  });

  function createComponent(
    phoneCtrl: FormControl = new FormControl(''),
    countryCtrl: FormControl = new FormControl(''),
  ) {
    fixture = TestBed.createComponent(PhoneInputComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('phoneControl', phoneCtrl);
    fixture.componentRef.setInput('countryControl', countryCtrl);
    fixture.detectChanges();
    return { fixture, component, phoneCtrl, countryCtrl };
  }

  it('1. should select India after country lookup for a new record with an empty country control', () => {
    const phoneCtrl = new FormControl('');
    const countryCtrl = new FormControl('');
    const { component } = createComponent(phoneCtrl, countryCtrl);

    expect(component.selectedCountry()).toBeTruthy();
    expect(component.selectedCountry()?.code).toBe('IN');
    expect(component.selectedCountry()?.name).toBe('India');
    expect(component.selectedCountry()?.callingCode).toBe('+91');

    // Asserts actual database ID from Geo Master is populated, not hardcoded 'IN'
    expect(countryCtrl.value).toBe('geo-in-101');
  });

  it('2. should preserve and match existing country value (e.g. from saved record) after lookup', () => {
    const phoneCtrl = new FormControl('2025550143');
    const countryCtrl = new FormControl('geo-us-102'); // Pre-set saved US database ID
    const { component } = createComponent(phoneCtrl, countryCtrl);

    expect(component.selectedCountry()?.id).toBe('geo-us-102');
    expect(component.selectedCountry()?.code).toBe('US');
    expect(component.selectedCountry()?.callingCode).toBe('+1');
    expect(countryCtrl.value).toBe('geo-us-102');
  });

  it('3. should not overwrite explicit user country selection with late lookups or defaults', () => {
    const phoneCtrl = new FormControl('');
    const countryCtrl = new FormControl('');
    const { component } = createComponent(phoneCtrl, countryCtrl);

    // Initial state is India
    expect(component.selectedCountry()?.code).toBe('IN');

    // User explicitly switches country to United Arab Emirates
    const uae = component.countryOptions().find((c) => c.code === 'AE');
    expect(uae).toBeTruthy();
    component.onCountrySelect(uae!);

    expect(component.selectedCountry()?.code).toBe('AE');
    expect(component.selectedCountry()?.callingCode).toBe('+971');
    expect(countryCtrl.value).toBe('geo-ae-103');
    expect(countryCtrl.dirty).toBe(true);

    // Re-triggering initial resolution or async lookup does not overwrite user choice
    (component as any).resolveInitialCountry(component.countryOptions());
    expect(component.selectedCountry()?.code).toBe('AE');
    expect(countryCtrl.value).toBe('geo-ae-103');
  });

  it('4. should keep phone number and country ID separate in the expected API shape', () => {
    const form = new FormGroup({
      contactPhone: new FormControl(''),
      countryId: new FormControl(''),
    });

    const { component } = createComponent(
      form.controls.contactPhone,
      form.controls.countryId,
    );

    // Enter phone digits
    const mockInputEvent = {
      target: { value: '9876543210' } as HTMLInputElement,
    } as unknown as Event;
    component.onPhoneInput(mockInputEvent);

    // The controls remain distinct and calling code is not prepended to the phone string
    expect(form.value.contactPhone).toBe('9876543210');
    expect(form.value.countryId).toBe('geo-in-101');
    expect(form.value.contactPhone).not.toContain('+91');
  });

  it('5. should strip non-digit characters from the phone input', () => {
    const phoneCtrl = new FormControl('');
    const countryCtrl = new FormControl('');
    const { component } = createComponent(phoneCtrl, countryCtrl);

    const mockInputEvent = {
      target: { value: '+91 (987) 654-3210 ext 44' } as HTMLInputElement,
    } as unknown as Event;
    component.onPhoneInput(mockInputEvent);

    // Only clean digits remain, capped to country maxMobileLength (10 for India)
    expect(phoneCtrl.value).toBe('9198765432');
    expect(component.phoneValue()).toBe('9198765432');
  });

  it('6. should enforce country-specific phone length validation when length metadata is available', () => {
    const phoneCtrl = new FormControl('');
    const countryCtrl = new FormControl('');
    const { component } = createComponent(phoneCtrl, countryCtrl);

    // Switch to Singapore (maxMobileLength = 8)
    const sg = component.countryOptions().find((c) => c.code === 'SG');
    component.onCountrySelect(sg!);

    // Partial input (5 digits) -> fails dynamic length validator
    phoneCtrl.setValue('91234');
    expect(phoneCtrl.errors).toEqual({
      phoneLength: { requiredLength: 8, actualLength: 5 },
    });

    // Exactly 8 digits -> valid
    phoneCtrl.setValue('91234567');
    expect(phoneCtrl.errors).toBeNull();
  });

  it('7. should preserve optionality for optional phone fields when blank', () => {
    const phoneCtrl = new FormControl(''); // No Validators.required
    const countryCtrl = new FormControl('');
    createComponent(phoneCtrl, countryCtrl);

    // Empty field should have null errors (not fail phoneLength or required)
    phoneCtrl.setValue('');
    expect(phoneCtrl.errors).toBeNull();
    expect(phoneCtrl.valid).toBe(true);

    phoneCtrl.setValue(null);
    expect(phoneCtrl.errors).toBeNull();
    expect(phoneCtrl.valid).toBe(true);
  });

  it('8. should disable both country selector and phone input in view/read-only mode', () => {
    const phoneCtrl = new FormControl('9876543210');
    const countryCtrl = new FormControl('geo-in-101');
    fixture = TestBed.createComponent(PhoneInputComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('phoneControl', phoneCtrl);
    fixture.componentRef.setInput('countryControl', countryCtrl);
    fixture.componentRef.setInput('isReadOnly', true);
    fixture.detectChanges();

    expect(component.isReadOnly()).toBe(true);
    expect(component.isDisabled()).toBe(true);

    const compiled = fixture.nativeElement as HTMLElement;
    const phoneGroup = compiled.querySelector('.phone-input-group');
    expect(phoneGroup?.classList.contains('p-disabled')).toBe(true);
    expect(phoneGroup?.classList.contains('p-readonly')).toBe(true);

    const input = compiled.querySelector('input.phone-number-input') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.disabled).toBe(true);
  });

  it('9. should handle lookup network errors gracefully by falling back to default India configuration', () => {
    // Override searchCountries to simulate network error
    geoMastersServiceMock.searchCountries.mockReturnValue(
      throwError(() => new Error('500 Internal Server Error')),
    );

    const phoneCtrl = new FormControl('');
    const countryCtrl = new FormControl('');
    const { component } = createComponent(phoneCtrl, countryCtrl);

    expect(component.selectedCountry()).toBeTruthy();
    expect(component.selectedCountry()?.code).toBe('IN');
    expect(component.selectedCountry()?.callingCode).toBe('+91');
    expect(component.loading()).toBe(false);
  });
});
