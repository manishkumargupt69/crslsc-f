import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LOGIN_ENDPOINTS, LOGOUT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { SessionStore } from '@/core/session';
import { AuthResponse } from './auth.models';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let sessionStore: SessionStore;
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    apiClientMock = {
      post: vi.fn(),
      get: vi.fn(),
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
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should authenticate and hydrate sessionStore on successful API response', () => {
    const mockApiResponse: any = {
      status: 'success',
      data: {
        token: 'valid_jwt_token',
        refreshToken: 'valid_refresh_token',
        userData: {
          id: 'usr-99',
          name: 'Jane Doe',
          email: 'jane@clsrc.com',
          defaultRoleName: 'Operations Lead',
          company: { id: 'comp-10', name: 'Global Movers' },
          branch: { id: 'br-20', name: 'East Depot' },
          permissions: ['QUICK_CODE_VIEW', 'CLIENT_VIEW'],
        },
      },
    };

    apiClientMock.post.mockReturnValue(of(mockApiResponse));

    let emitted: AuthResponse | undefined;
    service
      .login({ username: 'jane@clsrc.com', password: 'secretPassword' })
      .subscribe((res) => {
        emitted = res;
      });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      LOGIN_ENDPOINTS.LOGIN,
      expect.objectContaining({
        userId: 'jane@clsrc.com',
        detail: true,
      }),
    );
    expect(emitted?.token).toBe('valid_jwt_token');
    expect(sessionStore.isAuthenticated()).toBe(true);
    expect(sessionStore.user()?.name).toBe('Jane Doe');
    expect(sessionStore.activeCompany()?.id).toBe('comp-10');
    expect(sessionStore.hasPermission('QUICK_CODE_VIEW')).toBe(true);
  });

  it('should propagate errors when credentials are invalid', () => {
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

    expect(apiClientMock.post).toHaveBeenCalledWith(LOGOUT_ENDPOINTS.LOGOUT);
    expect(sessionStore.isAuthenticated()).toBe(false);
    expect(routerMock.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should fetch user profile details from GET_USER_PROFILE_DETAILS', () => {
    apiClientMock.get.mockReturnValue(of({ data: { id: 'usr-1' } }));
    service.getUserProfileDetails().subscribe((res) => {
      expect(res).toEqual({ data: { id: 'usr-1' } });
    });
    expect(apiClientMock.get).toHaveBeenCalledWith(LOGIN_ENDPOINTS.GET_USER_PROFILE_DETAILS);
  });
});
