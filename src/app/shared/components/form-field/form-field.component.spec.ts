import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslationService } from '@/core/i18n';
import { FormFieldComponent } from './form-field.component';

@Component({
  standalone: true,
  imports: [FormFieldComponent, ReactiveFormsModule],
  template: `
    <app-form-field
      [control]="control"
      [label]="label()"
      [hint]="hint()"
      [forId]="forId()"
    >
      <input id="test-input" [formControl]="control" />
    </app-form-field>
  `,
})
class TestFieldHostComponent {
  control = new FormControl('', [Validators.required, Validators.email]);
  readonly label = signal('label.email');
  readonly hint = signal('Enter a valid business email');
  readonly forId = signal('test-input');
}

describe('FormFieldComponent', () => {
  let fixture: ComponentFixture<TestFieldHostComponent>;
  let host: TestFieldHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestFieldHostComponent],
      providers: [
        {
          provide: TranslationService,
          useValue: {
            translate: vi.fn((key: string, fallback?: string, params?: Record<string, unknown>) => {
              if (key === 'label.email') return 'Email Address';
              if (key === 'errorMessages.required') return `${params?.['field'] ?? 'Field'} is required`;
              if (key === 'errorMessages.email') return 'Please enter a valid email address';
              return fallback ?? key;
            }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TestFieldHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render translated label and projected control', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.form-field-label')?.textContent).toContain('Email Address');
    expect(compiled.querySelector('#test-input')).toBeTruthy();
  });

  it('should render red asterisk (*) when control has Validators.required', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const asterisk = compiled.querySelector('.required-asterisk');
    expect(asterisk).toBeTruthy();
    expect(asterisk?.textContent).toBe('*');
  });

  it('should not display error message while control is untouched', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.form-field-error')).toBeNull();
    expect(compiled.querySelector('.form-field-hint')?.textContent).toContain(
      'Enter a valid business email',
    );
  });

  it('should display required error message when touched and empty', async () => {
    host.control.markAsTouched();
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const errorEl = compiled.querySelector('.form-field-error');
    expect(errorEl).toBeTruthy();
    expect(errorEl?.textContent).toContain('Email Address is required');
  });

  it('should display email validation error when invalid email is typed', async () => {
    host.control.setValue('invalid-email');
    host.control.markAsTouched();
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const errorEl = compiled.querySelector('.form-field-error');
    expect(errorEl).toBeTruthy();
    expect(errorEl?.textContent).toContain('Please enter a valid email address');
  });

  it('should remove red asterisk when required validator is absent', async () => {
    host.control.clearValidators();
    host.control.updateValueAndValidity();
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.required-asterisk')).toBeNull();
  });
});
