import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { UsersFormComponent } from './users-form.component';
import { UsersService } from './users.service';

describe('UsersFormComponent', () => {
  let fixture: ComponentFixture<UsersFormComponent>;
  let component: UsersFormComponent;
  let usersServiceMock: any;
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    usersServiceMock = {
      createUser: vi.fn().mockReturnValue(
        of({
          id: 'usr-new',
          username: 'rahul.verma',
          fullName: 'Rahul Verma',
          email: 'rahul.verma@clsrc.com',
          assignedRole: 'Operations Executive',
          assignedBranch: 'Delhi Regional Hub',
          isActive: true,
        }),
      ),
      updateUser: vi.fn().mockReturnValue(
        of({
          id: 'usr-1',
          username: 'admin',
          fullName: 'System Administrator',
          email: 'admin@clsrc.com',
          assignedRole: 'Administrator',
          assignedBranch: 'Delhi Regional Hub',
          isActive: true,
        }),
      ),
      getUserById: vi.fn().mockReturnValue(of(null)),
      getCompanies: vi.fn().mockReturnValue(of([])),
      getDepartments: vi.fn().mockReturnValue(of([])),
      getStates: vi.fn().mockReturnValue(of([])),
      getParties: vi.fn().mockReturnValue(of([])),
      getBranches: vi.fn().mockReturnValue(of([])),
      getRoles: vi.fn().mockReturnValue(of([])),
      getCities: vi.fn().mockReturnValue(of([])),
      getPostalCodes: vi.fn().mockReturnValue(of([])),
      getPartyDetail: vi.fn().mockReturnValue(of({})),
      checkUserIdAvailability: vi.fn().mockReturnValue(of(true)),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: '/settings/users',
            initialValue: null,
          },
        },
      }),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [UsersFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: UsersService, useValue: usersServiceMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => null },
              queryParamMap: { get: () => null },
            },
          },
        },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UsersFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with add mode', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe('/settings/users');
  });

  it('should allow deactivation when form is pristine', () => {
    expect(component.canDeactivate()).toBe(true);
  });

  it('should open suggestion panel on focus and generate suggestions when name is provided', () => {
    component.form.patchValue({ name: 'Rahul Verma' });
    component.onUserIdFocus();

    expect(component.showSuggestionPanel()).toBe(true);
    expect(usersServiceMock.checkUserIdAvailability).toHaveBeenCalled();
  });

  it('should generate candidate IDs using name and DOB patterns', () => {
    const checkedCandidates: string[] = [];
    usersServiceMock.checkUserIdAvailability.mockImplementation((cand: string) => {
      checkedCandidates.push(cand);
      return of(true);
    });

    component.form.patchValue({
      name: 'Rahul Verma',
      dob: new Date('1995-05-12'),
    });

    component.generateUserIdSuggestions();

    // Verify candidate patterns: slug + DDMM, slug + YY, initials + DDMMYY, slug + MMDD, slug + YYYY
    expect(checkedCandidates).toContain('rahulverma1205');
    expect(checkedCandidates).toContain('rahulverma95');
    expect(checkedCandidates).toContain('rv120595');
    expect(component.userIdSuggestions().length).toBeLessThanOrEqual(3);
    expect(component.form.get('userId')?.value).toBe('rahulverma1205');
  });

  it('should generate predictable fallback candidate IDs when DOB is absent without producing undefined or NaN', () => {
    const checkedCandidates: string[] = [];
    usersServiceMock.checkUserIdAvailability.mockImplementation((cand: string) => {
      checkedCandidates.push(cand);
      return of(true);
    });

    component.form.patchValue({
      name: 'Pooja Sharma',
      dob: null,
    });

    component.generateUserIdSuggestions();

    expect(checkedCandidates.length).toBeGreaterThan(0);
    checkedCandidates.forEach((c) => {
      expect(c).not.toContain('undefined');
      expect(c).not.toContain('NaN');
      expect(c).not.toContain('null');
      expect(c).toMatch(/^[a-z0-9]+$/);
    });
    expect(checkedCandidates).toContain('poojasharma');
    expect(component.userIdSuggestions().length).toBeLessThanOrEqual(3);
    expect(component.form.get('userId')?.value).toBe('poojasharma');
  });

  it('should filter availability, try numbered suffix on duplicate conflict, and cap suggestions at 3', () => {
    const takenSet = new Set(['rahulverma', 'rahulverma1']);
    usersServiceMock.checkUserIdAvailability.mockImplementation((cand: string) => {
      return of(!takenSet.has(cand));
    });

    component.form.patchValue({
      name: 'Rahul Verma',
      dob: null,
    });

    component.generateUserIdSuggestions();

    const suggestions = component.userIdSuggestions();
    expect(suggestions.length).toBeLessThanOrEqual(3);
    expect(suggestions).not.toContain('rahulverma');
    expect(suggestions).not.toContain('rahulverma1');
    // First available should be auto-selected
    expect(component.form.get('userId')?.value).toBe(suggestions[0]);
    expect(component.userIdAvailabilityStatus()).toBe('available');
  });

  it('should initially select first available suggestion, and update selection when another suggestion is clicked', () => {
    usersServiceMock.checkUserIdAvailability.mockReturnValue(of(true));
    component.form.patchValue({ name: 'Vikram Singh', dob: null });
    component.generateUserIdSuggestions();

    expect(component.form.get('userId')?.value).toBe(component.userIdSuggestions()[0]);

    // Select second suggestion
    const secondSug = component.userIdSuggestions()[1];
    component.selectUserIdSuggestion(secondSug);

    expect(component.form.get('userId')?.value).toBe(secondSug);
    expect(component.isCustomUserId()).toBe(false);
    expect(component.showSuggestionPanel()).toBe(false);
  });

  it('should customize by yourself, make input editable, clear auto-suggested value, and close panel', () => {
    usersServiceMock.checkUserIdAvailability.mockReturnValue(of(true));
    component.form.patchValue({ name: 'Vikram Singh', dob: null });
    component.generateUserIdSuggestions();

    expect(component.form.get('userId')?.value).toBeTruthy();

    component.customizeUserId();

    expect(component.isCustomUserId()).toBe(true);
    expect(component.showSuggestionPanel()).toBe(false);
    expect(component.form.get('userId')?.value).toBe('');
    expect(component.userIdAvailabilityStatus()).toBe('idle');
  });

  it('should invalidate suggestions when name or DOB changes', () => {
    usersServiceMock.checkUserIdAvailability.mockReturnValue(of(true));
    component.form.patchValue({ name: 'Anil Kumar', dob: null });
    component.generateUserIdSuggestions();

    expect(component.userIdSuggestions().length).toBeGreaterThan(0);

    // Change name
    component.form.patchValue({ name: 'Sunil Kumar' });
    expect(component.userIdSuggestions()).toEqual([]);
    expect(component.form.get('userId')?.value).toBe('');

    // Regenerate and change DOB
    component.generateUserIdSuggestions();
    expect(component.userIdSuggestions().length).toBeGreaterThan(0);

    component.form.patchValue({ dob: new Date('1990-01-01') });
    expect(component.userIdSuggestions()).toEqual([]);
    expect(component.form.get('userId')?.value).toBe('');
  });

  it('should verify custom User ID availability with debounce and mark userIdTaken on conflict', async () => {
    usersServiceMock.checkUserIdAvailability.mockImplementation((cand: string) => {
      return of(cand !== 'alreadytaken');
    });

    component.customizeUserId();
    component.form.get('userId')?.setValue('alreadytaken');
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(usersServiceMock.checkUserIdAvailability).toHaveBeenCalledWith('alreadytaken');
    expect(component.userIdAvailabilityStatus()).toBe('taken');
    expect(component.form.get('userId')?.hasError('userIdTaken')).toBe(true);
  });

  it('should handle API errors safely without treating unverified ID as available', async () => {
    usersServiceMock.checkUserIdAvailability.mockReturnValue(
      throwError(() => new Error('Server error')),
    );

    component.customizeUserId();
    component.form.get('userId')?.setValue('newuser123');
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(component.userIdAvailabilityStatus()).toBe('error');
    expect(component.form.get('userId')?.hasError('userIdCheckFailed')).toBe(true);
  });

  it('should preserve existing User ID in edit mode and treat it as available', () => {
    component.mode.set('edit');
    const existingUser = {
      id: 'usr-42',
      userId: 'existing.admin',
      name: 'Existing Admin',
      email: 'admin@clsrc.com',
      mobile: '9811122334',
      userType: 'EMPLOYEE' as const,
      employeeId: 'emp-1',
      isActive: true,
    };

    (component as any).patchUserData(existingUser);

    expect(component.form.get('userId')?.value).toBe('existing.admin');
    expect(component.userIdAvailabilityStatus()).toBe('available');
    expect(component.form.get('userId')?.errors).toBeNull();
  });

  it('should correctly extract relation IDs from nested userCompany and userVendor objects', () => {
    component.mode.set('edit');
    const complexUser = {
      id: 'usr-99',
      userId: 'complex.user',
      name: 'Complex User',
      email: 'complex@clsrc.com',
      mobile: '9811122334',
      userType: 'EMPLOYEE' as const,
      userVendor: [{ vendorId: 'v-10' }],
      userCustomer: [{ customerId: 'c-20' }],
      userCompany: [
        {
          companyId: 'comp-100',
          userBranch: [{ branchId: 'br-50', branch: { id: 'br-50' } }],
          userRole: [{ roleId: 'ro-60', role: { id: 'ro-60' } }],
        },
      ],
      isActive: true,
    };

    (component as any).patchUserData(complexUser);

    expect(component.userCompanyArray.length).toBe(1);
    const firstGroup = component.userCompanyArray.at(0);
    expect(firstGroup.get('companyId')?.value).toBe('comp-100');
    expect(firstGroup.get('userBranch')?.value).toEqual(['br-50']);
    expect(firstGroup.get('userRole')?.value).toEqual(['ro-60']);
    expect(component.form.get('userVendor')?.value).toEqual(['v-10']);
    expect(component.form.get('userCustomer')?.value).toEqual(['c-20']);
  });

  it('should block submission if User ID is missing, taken, check failed, or checking', () => {
    component.form.patchValue({
      userType: 'EMPLOYEE',
      employeeId: 'emp-1',
      name: 'Test User',
      email: 'test@clsrc.com',
      mobile: '9811122334',
      pwdHash: 'password123',
      userId: '',
    });

    // 1. Missing User ID
    component.onSubmit();
    expect(usersServiceMock.createUser).not.toHaveBeenCalled();
    expect(component.form.get('userId')?.hasError('required')).toBe(true);

    // 2. User ID Taken
    component.form.get('userId')?.setValue('takenuser');
    component.userIdAvailabilityStatus.set('taken');
    component.onSubmit();
    expect(usersServiceMock.createUser).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );

    // 3. User ID Check Failed
    component.userIdAvailabilityStatus.set('error');
    component.onSubmit();
    expect(usersServiceMock.createUser).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );

    // 4. Checking in progress
    component.userIdAvailabilityStatus.set('checking');
    component.isCheckingUserId.set(true);
    component.onSubmit();
    expect(usersServiceMock.createUser).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn' }),
    );
  });

  it('should submit user create and navigate back when User ID is available and valid', () => {
    component.form.patchValue({
      userType: 'EMPLOYEE',
      employeeId: 'emp-1',
      name: 'Rahul Verma',
      email: 'rahul.verma@clsrc.com',
      mobile: '9811122334',
      userId: 'rahul.verma',
      pwdHash: 'password123',
      departmentId: 'dept-1',
      stateId: 'state-1',
      cityId: 'city-1',
      postalCodeId: 'post-1',
      isActive: true,
    });
    component.userCompanyArray.at(0).patchValue({ companyId: 'comp-1' });
    component.userIdAvailabilityStatus.set('available');

    component.onSubmit();

    expect(usersServiceMock.createUser).toHaveBeenCalled();
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/settings/users');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should trigger state -> city -> postal-code cascade and map postal codes to dropdown', () => {
    const mockCities = [
      { id: 'city-101', name: 'New Delhi', nameCode: 'DEL' },
    ];
    const mockPostalCodes = [
      { id: 'post-201', code: '110001', name: '110001 - Connaught Place', cityId: 'city-101' },
      { id: 'post-202', code: '110002', name: '110002 - Daryaganj', cityId: 'city-101' },
    ];

    usersServiceMock.getCities.mockReturnValue(of(mockCities));
    usersServiceMock.getPostalCodes.mockReturnValue(of(mockPostalCodes));

    // Initially select state
    component.form.get('stateId')?.setValue('state-10');

    expect(usersServiceMock.getCities).toHaveBeenCalledWith('state-10');
    expect(component.cities()).toEqual(mockCities);
    expect(component.form.get('cityId')?.value).toBeNull();
    expect(component.form.get('postalCodeId')?.value).toBeNull();
    expect(component.postalCodes()).toEqual([]);

    // Select city
    component.form.get('cityId')?.setValue('city-101');

    expect(usersServiceMock.getPostalCodes).toHaveBeenCalledWith('city-101');
    expect(component.postalCodes()).toEqual(mockPostalCodes);
    expect(component.form.get('postalCodeId')?.value).toBeNull();

    // Changing state again clears city and postal code
    component.form.get('postalCodeId')?.setValue('post-201');
    component.form.get('stateId')?.setValue('state-20');

    expect(component.form.get('cityId')?.value).toBeNull();
    expect(component.form.get('postalCodeId')?.value).toBeNull();
    expect(component.postalCodes()).toEqual([]);
  });

  it('should hydrate user detail in edit mode without clearing state, city, or postal-code', () => {
    const userDetail = {
      id: 'usr-edit-1',
      userId: 'alex.smith',
      name: 'Alex Smith',
      email: 'alex.smith@clsrc.com',
      mobile: '9876543210',
      userType: 'EMPLOYEE',
      departmentId: 'dept-1',
      stateId: 'state-10',
      cityId: 'city-101',
      postalCodeId: 'post-201',
      state: { id: 'state-10', nameCode: 'Delhi', stateCode: 'DL' },
      city: { id: 'city-101', name: 'New Delhi' },
      postalCode: { id: 'post-201', code: '110001', areaName: 'Connaught Place' },
      isActive: true,
      userCompany: [],
    };

    const mockCities = [{ id: 'city-101', name: 'New Delhi', nameCode: 'DEL' }];
    const mockPostalCodes = [
      { id: 'post-201', code: '110001', name: '110001 - Connaught Place', cityId: 'city-101' },
    ];

    usersServiceMock.getCities.mockReturnValue(of(mockCities));
    usersServiceMock.getPostalCodes.mockReturnValue(of(mockPostalCodes));

    // Call private patchUserData directly for test verification
    (component as any).patchUserData(userDetail);

    expect(component.form.get('stateId')?.value).toBe('state-10');
    expect(component.form.get('cityId')?.value).toBe('city-101');
    expect(component.form.get('postalCodeId')?.value).toBe('post-201');
    expect(usersServiceMock.getCities).toHaveBeenCalledWith('state-10');
    expect(usersServiceMock.getPostalCodes).toHaveBeenCalledWith('city-101');
    expect(component.postalCodes()).toEqual(mockPostalCodes);
  });
});
