import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { UsersFormComponent } from './users-form.component';
import { UsersService } from './users.service';

describe('UsersFormComponent', () => {
  let fixture: ComponentFixture<UsersFormComponent>;
  let component: UsersFormComponent;
  let usersServiceMock: {
    createUser: ReturnType<typeof vi.fn>;
    updateUser: ReturnType<typeof vi.fn>;
    getUserById: ReturnType<typeof vi.fn>;
  };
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

  it('should submit user create and navigate back', () => {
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

    component.onSubmit();

    expect(usersServiceMock.createUser).toHaveBeenCalled();
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/settings/users');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });
});
