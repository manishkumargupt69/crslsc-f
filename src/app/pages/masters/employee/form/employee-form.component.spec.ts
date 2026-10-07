import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { EmployeeFormComponent } from './employee-form.component';
import { EmployeeService } from '../employee.service';

describe('EmployeeFormComponent', () => {
  let fixture: ComponentFixture<EmployeeFormComponent>;
  let component: EmployeeFormComponent;
  let employeeServiceMock: {
    createEmployee: ReturnType<typeof vi.fn>;
    updateEmployee: ReturnType<typeof vi.fn>;
    getEmployeeById: ReturnType<typeof vi.fn>;
    getDepartments: ReturnType<typeof vi.fn>;
    getRoles: ReturnType<typeof vi.fn>;
    getDesignations: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    employeeServiceMock = {
      createEmployee: vi.fn().mockReturnValue(of({ status: 'success' })),
      updateEmployee: vi.fn().mockReturnValue(of({ status: 'success' })),
      getEmployeeById: vi.fn().mockReturnValue(of(null)),
      getDepartments: vi.fn().mockReturnValue(
        of([{ id: 'dept-1', name: 'Logistics Operations' }]),
      ),
      getRoles: vi.fn().mockReturnValue(
        of([{ id: 'role-1', name: 'Operations Executive' }]),
      ),
      getDesignations: vi.fn().mockReturnValue(
        of([{ id: 'des-1', name: 'Team Lead' }]),
      ),
    };

    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: '/masters/employee',
            initialValue: null,
          },
        },
      }),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [EmployeeFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: EmployeeService, useValue: employeeServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: MessageService, useValue: messageServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => null },
              queryParamMap: { get: () => null },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EmployeeFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with add mode and load lookups', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.departments().length).toBe(1);
    expect(component.roles().length).toBe(1);
    expect(component.designations().length).toBe(1);
  });

  it('should toggle employeeCode disabled state based on autoCodeGenerated', () => {
    const codeCtrl = component.form.get('employeeCode');
    const autoCtrl = component.form.get('autoCodeGenerated');

    // Default: autoCodeGenerated is true -> employeeCode disabled
    expect(autoCtrl?.value).toBe(true);
    expect(codeCtrl?.disabled).toBe(true);

    // Uncheck autoCodeGenerated -> employeeCode becomes enabled and required
    autoCtrl?.setValue(false);
    expect(codeCtrl?.enabled).toBe(true);
    expect(codeCtrl?.hasError('required')).toBe(true);

    // Re-check autoCodeGenerated -> employeeCode disabled and valid
    autoCtrl?.setValue(true);
    expect(codeCtrl?.disabled).toBe(true);
  });

  it('should automatically compute full name when firstName, middleName, or lastName changes', () => {
    component.form.get('firstName')?.setValue('John');
    expect(component.form.get('fullName')?.value).toBe('John');

    component.form.get('middleName')?.setValue('Robert');
    expect(component.form.get('fullName')?.value).toBe('John Robert');

    component.form.get('lastName')?.setValue('Doe');
    expect(component.form.get('fullName')?.value).toBe('John Robert Doe');
  });

  it('should submit employee creation and navigate back on Save and Exit', () => {
    component.form.patchValue({
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane.smith@clsrc.com',
      phoneNumber: '9876543210',
      dob: new Date('1990-05-15'),
      doj: new Date('2024-01-10'),
      departmentId: 'dept-1',
      roleId: 'role-1',
      designationId: 'des-1',
      isActive: true,
    });

    component.onSave(true);

    expect(employeeServiceMock.createEmployee).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Jane',
        lastName: 'Smith',
        email: 'jane.smith@clsrc.com',
        phoneNumber: '9876543210',
        departmentId: 'dept-1',
        roleId: 'role-1',
        designationId: 'des-1',
      }),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/employee');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should submit employee creation and stay on page on Save (Save and Stay)', () => {
    component.form.patchValue({
      firstName: 'Rahul',
      lastName: 'Verma',
      email: 'rahul.verma@clsrc.com',
      phoneNumber: '9811122334',
      dob: new Date('1992-08-20'),
      doj: new Date('2023-06-01'),
      departmentId: 'dept-1',
      roleId: 'role-1',
      designationId: 'des-1',
      isActive: true,
    });

    component.onSave(false);

    expect(employeeServiceMock.createEmployee).toHaveBeenCalled();
    expect(routerMock.navigateByUrl).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
    expect(component.form.get('firstName')?.value).toBe('');
  });

  it('should update employee in edit mode and navigate back', () => {
    component.mode.set('edit');
    component.itemId.set('emp-100');

    component.form.patchValue({
      firstName: 'Updated',
      lastName: 'Employee',
      email: 'updated@clsrc.com',
      phoneNumber: '9876543210',
      dob: new Date('1990-01-01'),
      doj: new Date('2022-01-01'),
      departmentId: 'dept-1',
      roleId: 'role-1',
      designationId: 'des-1',
      isActive: true,
    });

    component.onSave(true);

    expect(employeeServiceMock.updateEmployee).toHaveBeenCalledWith(
      'emp-100',
      expect.objectContaining({
        firstName: 'Updated',
        lastName: 'Employee',
        designationId: 'des-1',
      }),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/employee');
  });

  it('should invalidate form when designationId is missing', () => {
    component.form.patchValue({
      firstName: 'Test',
      lastName: 'User',
      email: 'test.user@clsrc.com',
      phoneNumber: '9876543210',
      dob: new Date('1990-01-01'),
      doj: new Date('2022-01-01'),
      departmentId: 'dept-1',
      roleId: 'role-1',
      designationId: null,
      isActive: true,
    });

    expect(component.form.get('designationId')?.valid).toBe(false);
    expect(component.form.get('designationId')?.hasError('required')).toBe(true);
  });

  it('should reject date of birth if employee is younger than 18 years old', () => {
    const today = new Date();
    const sixteenYearsAgo = new Date(today.getFullYear() - 16, today.getMonth(), today.getDate());

    component.form.get('dob')?.setValue(sixteenYearsAgo);
    expect(component.form.get('dob')?.hasError('minAge')).toBe(true);

    const twentyYearsAgo = new Date(today.getFullYear() - 20, today.getMonth(), today.getDate());
    component.form.get('dob')?.setValue(twentyYearsAgo);
    expect(component.form.get('dob')?.hasError('minAge')).toBe(false);
  });

  it('should reject date of joining if it is on or before date of birth', () => {
    component.form.patchValue({
      dob: new Date('2000-01-01'),
      doj: new Date('1999-01-01'),
    });

    expect(component.form.hasError('dojBeforeDob')).toBe(true);

    component.form.patchValue({
      dob: new Date('2000-01-01'),
      doj: new Date('2022-01-01'),
    });

    expect(component.form.hasError('dojBeforeDob')).toBe(false);
  });

  it('should capitalize names when building payload', () => {
    component.form.patchValue({
      autoCodeGenerated: false,
      employeeCode: 'emp-007',
      firstName: 'john',
      middleName: 'robert',
      lastName: 'doe',
      email: 'JOHN.DOE@CLSRC.COM',
      phoneNumber: '9876543210',
      dob: new Date('1990-05-15'),
      doj: new Date('2024-01-10'),
      departmentId: 'dept-1',
      roleId: 'role-1',
      designationId: 'des-1',
    });

    const payload = (component as any).buildPayload();

    expect(payload.employeeCode).toBe('EMP-007');
    expect(payload.firstName).toBe('John');
    expect(payload.middleName).toBe('Robert');
    expect(payload.lastName).toBe('Doe');
    expect(payload.fullName).toBe('John Robert Doe');
    expect(payload.email).toBe('john.doe@clsrc.com');
  });

  it('should hydrate employee details in edit/view mode and seed lookups', () => {
    const mockDetail = {
      id: 'emp-50',
      employeeCode: 'EMP50',
      autoCodeGenerated: false,
      firstName: 'Alice',
      middleName: 'M.',
      lastName: 'Wonderland',
      fullName: 'Alice M. Wonderland',
      email: 'alice@clsrc.com',
      countryId: 'country-india-id',
      phoneNumber: '9876543210',
      dob: '1995-12-01T00:00:00.000Z',
      doj: '2021-03-15T00:00:00.000Z',
      departmentId: 'dept-999',
      department: { id: 'dept-999', nameCode: 'Aviation Dept' },
      roleId: 'role-999',
      role: { id: 'role-999', nameCode: 'Chief Pilot' },
      designationId: 'des-999',
      designation: { id: 'des-999', codeValue: 'Captain' },
      isActive: true,
    };

    (component as any).patchEmployeeData(mockDetail);

    expect(component.form.get('firstName')?.value).toBe('Alice');
    expect(component.form.get('middleName')?.value).toBe('M.');
    expect(component.form.get('lastName')?.value).toBe('Wonderland');
    expect(component.form.get('email')?.value).toBe('alice@clsrc.com');
    expect(component.form.get('countryId')?.value).toBe('country-india-id');
    expect(component.form.get('phoneNumber')?.value).toBe('9876543210');
    expect(component.form.get('employeeCode')?.value).toBe('EMP50');
    expect(component.form.get('designationId')?.value).toBe('des-999');

    // Check that seeded lookups contain the record's relation labels
    expect(component.departments().some((d) => d.id === 'dept-999')).toBe(true);
    expect(component.roles().some((r) => r.id === 'role-999')).toBe(true);
    expect(component.designations().some((d) => d.id === 'des-999')).toBe(true);
  });

  it('should reset form values on onReset in add mode', () => {
    component.form.get('firstName')?.setValue('Test');
    component.form.get('email')?.setValue('test@clsrc.com');

    component.onReset();

    expect(component.form.get('firstName')?.value).toBe('');
    expect(component.form.get('email')?.value).toBe('');
    expect(component.form.get('autoCodeGenerated')?.value).toBe(true);
  });
});
