import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { CompanyFormComponent } from './company-form.component';
import { CompanyService } from '../company.service';

describe('CompanyFormComponent', () => {
  let component: CompanyFormComponent;
  let fixture: ComponentFixture<CompanyFormComponent>;
  let companyServiceMock: {
    getStates: ReturnType<typeof vi.fn>;
    getCities: ReturnType<typeof vi.fn>;
    getPostalCodes: ReturnType<typeof vi.fn>;
    createCompany: ReturnType<typeof vi.fn>;
    updateCompany: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    companyServiceMock = {
      getStates: vi.fn().mockReturnValue(
        of([
          { id: 'state-1', name: 'Maharashtra', nameCode: 'MH', stateCode: '27' },
          { id: 'state-2', name: 'Delhi', nameCode: 'DL', stateCode: '07' },
        ]),
      ),
      getCities: vi.fn().mockReturnValue(of([{ id: 'city-1', name: 'Mumbai', stateId: 'state-1' }])),
      getPostalCodes: vi.fn().mockReturnValue(of([{ id: 'p-1', code: '400001', cityId: 'city-1' }])),
      createCompany: vi.fn().mockReturnValue(
        of({ status: 'success', message: 'Created successfully', data: { id: 'comp-1' } }),
      ),
      updateCompany: vi.fn().mockReturnValue(
        of({ status: 'success', message: 'Updated successfully', data: { id: 'comp-1' } }),
      ),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [CompanyFormComponent],
      providers: [
        provideRouter([]),
        SessionStore,
        TranslationService,
        { provide: CompanyService, useValue: companyServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CompanyFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with invalid empty form in add mode', () => {
    expect(component.mode()).toBe('add');
    expect(component.form.valid).toBe(false);
  });

  it('should validate mandatory fields', () => {
    const form = component.form;
    expect(form.get('name')?.hasError('required')).toBe(true);
    expect(form.get('phone')?.hasError('required')).toBe(true);
    expect(form.get('email')?.hasError('required')).toBe(true);
    expect(form.get('address1')?.hasError('required')).toBe(true);
    expect(form.get('stateId')?.hasError('required')).toBe(true);
  });

  it('should patch existing company data and GST child table details', () => {
    component.patchFormValues({
      id: 'comp-1',
      name: 'Logistics Corp',
      legalName: 'Logistics India Pvt Ltd',
      phone: '9876543210',
      email: 'info@logistics.com',
      address1: '100 Marine Drive',
      stateId: 'state-1',
      cityId: 'city-1',
      postalCodeId: 'p-1',
      isActive: true,
      gstDetail: [
        {
          id: 'gst-1',
          address1: 'Mumbai Branch',
          stateId: 'state-1',
          gstNo: '27AAAAA0000A1Z5',
        },
      ],
    });

    expect(component.form.get('name')?.value).toBe('Logistics Corp');
    expect(component.gstDetails().length).toBe(1);
    expect(component.gstDetails()[0].gstNo).toBe('27AAAAA0000A1Z5');
  });

  it('should add a GST row to the child table', () => {
    component.openAddGstDialog();
    component.gstForm.patchValue({
      address1: 'Delhi Office',
      address2: 'Suite 200',
      stateId: 'state-2',
      gstNo: '07AAAAA0000A1Z5',
    });

    component.saveGstRow();

    expect(component.gstDetails().length).toBe(1);
    expect(component.gstDetails()[0].gstNo).toBe('07AAAAA0000A1Z5');
    expect(component.gstDetails()[0].stateName).toBe('DL');
    expect(component.isGstDialogOpen()).toBe(false);
  });

  it('should delete a GST row from the child table', () => {
    component.gstDetails.set([
      { address1: 'Addr 1', stateId: 'state-1', gstNo: '27AAAAA0000A1Z5' },
      { address1: 'Addr 2', stateId: 'state-2', gstNo: '07AAAAA0000A1Z5' },
    ]);

    component.deleteGstRow(0);

    expect(component.gstDetails().length).toBe(1);
    expect(component.gstDetails()[0].gstNo).toBe('07AAAAA0000A1Z5');
  });

  it('should submit valid payload including packed GST details', () => {
    component.form.patchValue({
      name: 'Acme Logistics',
      legalName: 'Acme Pvt Ltd',
      phone: '9876543210',
      email: 'acme@test.com',
      address1: '123 Test St',
      stateId: 'state-1',
      cityId: 'city-1',
      postalCodeId: 'p-1',
      isActive: true,
    });

    component.gstDetails.set([
      { address1: 'Depot 1', stateId: 'state-1', gstNo: '27AAAAA0000A1Z5' },
    ]);

    component.onSave(false);

    expect(companyServiceMock.createCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Acme Logistics',
        gstDetail: [
          expect.objectContaining({
            address1: 'Depot 1',
            gstNo: '27AAAAA0000A1Z5',
          }),
        ],
      }),
    );
  });

  it('should keep tax fields optional by default and validate format patterns when entered', () => {
    // 1. Optional by default
    const panControl = component.form.get('panNo');
    const tanControl = component.form.get('tanNo');
    expect(panControl?.validator ? panControl.validator(panControl)?.['required'] : undefined).toBeFalsy();
    expect(tanControl?.validator ? tanControl.validator(tanControl)?.['required'] : undefined).toBeFalsy();

    // 2. PAN valid and invalid
    panControl?.setValue('ABCDE1234F');
    expect(panControl?.valid).toBe(true);

    panControl?.setValue('ABCDE1234'); // 9 chars
    expect(panControl?.hasError('pattern')).toBe(true);

    panControl?.setValue('12345ABCDE'); // wrong format
    expect(panControl?.hasError('pattern')).toBe(true);

    // 3. TAN valid and invalid
    tanControl?.setValue('ABCD12345E');
    expect(tanControl?.valid).toBe(true);

    tanControl?.setValue('ABCD12345'); // 9 chars
    expect(tanControl?.hasError('pattern')).toBe(true);

    // 4. GST valid and invalid in child dialog
    const gstControl = component.gstForm.get('gstNo');
    gstControl?.setValue('27ABCDE1234F1Z5');
    expect(gstControl?.valid).toBe(true);

    gstControl?.setValue('27ABCDE1234F1Z'); // 14 chars
    expect(gstControl?.hasError('pattern')).toBe(true);
  });

  it('should automatically convert lowercase PAN, TAN, and GST input values to uppercase', () => {
    component.form.get('panNo')?.setValue('abcde1234f');
    expect(component.form.get('panNo')?.value).toBe('ABCDE1234F');

    component.form.get('tanNo')?.setValue('abcd12345e');
    expect(component.form.get('tanNo')?.value).toBe('ABCD12345E');

    component.gstForm.get('gstNo')?.setValue('27abcde1234f1z5');
    expect(component.gstForm.get('gstNo')?.value).toBe('27ABCDE1234F1Z5');
  });

  it('should autofill GST prefix when state and valid PAN are present, without overwriting existing 15-character GST', () => {
    // Set valid PAN on company form
    component.form.get('panNo')?.setValue('ABCDE1234F');

    // Select state in GST form -> should autofill stateCode (27) + PAN (ABCDE1234F) = 27ABCDE1234F
    component.gstForm.get('stateId')?.setValue('state-1');
    expect(component.gstForm.get('gstNo')?.value).toBe('27ABCDE1234F');

    // If user enters a full 15-character GST number
    component.gstForm.get('gstNo')?.setValue('27ABCDE1234F1Z5');

    // Changing state or re-running autofill should NOT overwrite 15-char GST
    (component as any).autofillGstPrefix();
    expect(component.gstForm.get('gstNo')?.value).toBe('27ABCDE1234F1Z5');
  });
});
