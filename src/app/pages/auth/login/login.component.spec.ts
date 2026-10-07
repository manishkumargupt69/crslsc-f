import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@/core/auth';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { LayoutService } from '@layout';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let authServiceMock: {
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
  };
  let activatedRouteMock: {
    snapshot: {
      queryParamMap: ReturnType<typeof convertToParamMap>;
    };
  };

  beforeEach(async () => {
    authServiceMock = {
      login: vi.fn(),
      logout: vi.fn(),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
    };
    activatedRouteMock = {
      snapshot: {
        queryParamMap: convertToParamMap({}),
      },
    };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        LayoutService,
        SessionStore,
        TranslationService,
        { provide: AuthService, useValue: authServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with an empty, invalid form', () => {
    expect(component).toBeTruthy();
    expect(component.loginForm.valid).toBe(false);
    expect(component.isSubmitting()).toBe(false);
    expect(component.errorMessage()).toBeNull();
    expect(component.showPassword()).toBe(false);
  });

  it('should mark all controls as touched and avoid login if form is invalid', () => {
    component.onSubmit();

    expect(component.loginForm.touched).toBe(true);
    expect(component.usernameControl?.touched).toBe(true);
    expect(component.passwordControl?.touched).toBe(true);
    expect(authServiceMock.login).not.toHaveBeenCalled();
  });

  it('should toggle password visibility signal', () => {
    expect(component.showPassword()).toBe(false);
    component.togglePasswordVisibility();
    expect(component.showPassword()).toBe(true);
    component.togglePasswordVisibility();
    expect(component.showPassword()).toBe(false);
  });

  it('should call authService.login and redirect to "/" upon successful login', () => {
    const mockAuthResponse = {
      user: { id: '1', name: 'Admin', email: 'admin@clsrc.com' },
      token: 'jwt_sample',
    };
    authServiceMock.login.mockReturnValue(of(mockAuthResponse));

    component.loginForm.setValue({
      username: 'admin',
      password: 'password123',
      rememberMe: true,
    });

    component.onSubmit();

    expect(authServiceMock.login).toHaveBeenCalledWith({
      username: 'admin',
      password: 'password123',
      rememberMe: true,
    });
    expect(component.isSubmitting()).toBe(false);
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });

  it('should redirect to returnUrl when provided in query parameters', () => {
    activatedRouteMock.snapshot.queryParamMap = convertToParamMap({
      returnUrl: '/masters/clients',
    });

    authServiceMock.login.mockReturnValue(of({ token: 'test' }));

    component.loginForm.setValue({
      username: 'admin',
      password: 'adminPassword',
      rememberMe: false,
    });

    component.onSubmit();

    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/clients');
  });

  it('should display error message and reset submitting state when login fails', () => {
    const errorResponse = {
      error: { message: 'Invalid credentials provided' },
    };
    authServiceMock.login.mockReturnValue(throwError(() => errorResponse));

    component.loginForm.setValue({
      username: 'wrongUser',
      password: 'wrongPassword',
      rememberMe: false,
    });

    component.onSubmit();

    expect(component.isSubmitting()).toBe(false);
    expect(component.errorMessage()).toBe('Invalid credentials provided');
    expect(routerMock.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should toggle dark mode via layoutService', () => {
    const toggleSpy = vi.spyOn(component.layoutService, 'toggleDarkMode');
    component.onToggleDarkMode();
    expect(toggleSpy).toHaveBeenCalled();
  });
});
