import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AUTH_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { SessionStore } from '@/core/session';
import { AuthResponse } from './auth.models';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let sessionStore: SessionStore;
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    apiClientMock = {
      post: vi.fn(),
    };
    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        SessionStore,
        { provide: ApiClientService, useValue: apiClientMock },
        { provide: Router, useValue: routerMock },
      ],
    });

    service = TestBed.inject(AuthService);
    sessionStore = TestBed.inject(SessionStore);
  });

  afterEach(() => {
    sessionStore.clearSession();
  });

  it('should authenticate and hydrate sessionStore on successful API response', () => {
    const mockApiResponse: AuthResponse = {
      user: {
        id: 'usr-99',
        name: 'Jane Doe',
        email: 'jane@clsrc.com',
        role: 'Operations Lead',
      },
      token: 'valid_jwt_token',
      refreshToken: 'valid_refresh_token',
      company: { id: 'comp-10', name: 'Global Movers' },
      branch: { id: 'br-20', name: 'East Depot' },
      permissions: ['QUICK_CODE_VIEW', 'CLIENT_VIEW'],
    };

    apiClientMock.post.mockReturnValue(of(mockApiResponse));

    let emitted: AuthResponse | undefined;
    service
      .login({ username: 'jane@clsrc.com', password: 'secretPassword' })
      .subscribe((res) => {
        emitted = res;
      });

    expect(apiClientMock.post).toHaveBeenCalledWith(AUTH_ENDPOINTS.LOGIN, {
      username: 'jane@clsrc.com',
      password: 'secretPassword',
    });
    expect(emitted?.token).toBe('valid_jwt_token');
    expect(sessionStore.isAuthenticated()).toBe(true);
    expect(sessionStore.user()?.name).toBe('Jane Doe');
    expect(sessionStore.activeCompany()?.id).toBe('comp-10');
    expect(sessionStore.hasPermission('QUICK_CODE_VIEW')).toBe(true);
  });

  it('should provide resilient mock fallback when backend is offline (status 404)', () => {
    apiClientMock.post.mockReturnValue(
      throwError(() => ({ status: 404, message: 'Not Found' })),
    );

    let emitted: AuthResponse | undefined;
    service
      .login({ username: 'admin', password: 'admin' })
      .subscribe((res) => {
        emitted = res;
      });

    expect(emitted).toBeTruthy();
    expect(sessionStore.isAuthenticated()).toBe(true);
    expect(sessionStore.user()?.role).toBe('Administrator');
    expect(sessionStore.token()).toContain('mock_jwt_');
  });

  it('should propagate errors when credentials are invalid and not falling back', () => {
    const apiError = { status: 401, error: { message: 'Invalid credentials' } };
    apiClientMock.post.mockReturnValue(throwError(() => apiError));

    let errorReceived: unknown;
    service
      .login({ username: 'unknown_user', password: 'wrongPassword' })
      .subscribe({
        next: () => expect.unreachable('Should have failed'),
        error: (err) => {
          errorReceived = err;
        },
      });

    expect(errorReceived).toEqual(apiError);
    expect(sessionStore.isAuthenticated()).toBe(false);
  });

  it('should clear sessionStore and navigate to /auth/login on logout', () => {
    apiClientMock.post.mockReturnValue(of(undefined));
    sessionStore.setToken('existing_token');

    service.logout().subscribe();

    expect(apiClientMock.post).toHaveBeenCalledWith(AUTH_ENDPOINTS.LOGOUT);
    expect(sessionStore.isAuthenticated()).toBe(false);
    expect(routerMock.navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});
