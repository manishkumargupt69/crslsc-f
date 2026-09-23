import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Route,
  Router,
  RouterStateSnapshot,
  UrlSegment,
  UrlTree,
} from '@angular/router';
import { SessionStore } from '@/core/session';
import { authCanMatchGuard, authGuard } from './auth.guard';

describe('authGuard', () => {
  let sessionStore: SessionStore;
  let router: Router;

  const mockRoute = {} as ActivatedRouteSnapshot;
  const mockState = { url: '/protected/resource' } as RouterStateSnapshot;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        SessionStore,
        {
          provide: Router,
          useValue: {
            createUrlTree: vi.fn(
              (commands: string[], extras?: { queryParams?: Record<string, unknown> }) =>
                ({ commands, extras }) as unknown as UrlTree,
            ),
          },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    sessionStore = TestBed.inject(SessionStore);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should allow navigation when user is authenticated', () => {
    sessionStore.setToken('valid-jwt-token');

    const result = TestBed.runInInjectionContext(() => authGuard(mockRoute, mockState));
    expect(result).toBe(true);
  });

  it('should redirect to /auth/login with returnUrl when user is unauthenticated', () => {
    sessionStore.clearSession();

    const result = TestBed.runInInjectionContext(() => authGuard(mockRoute, mockState));

    expect(router.createUrlTree).toHaveBeenCalledWith(['/auth/login'], {
      queryParams: {
        returnUrl: '/protected/resource',
      },
    });
    expect(result).toBeTruthy();
  });

  it('should allow route matching in authCanMatchGuard when authenticated', () => {
    sessionStore.setToken('valid-jwt-token');
    const mockSegments = [{ path: 'protected' }, { path: 'resource' }] as UrlSegment[];

    const result = TestBed.runInInjectionContext(() =>
      authCanMatchGuard({} as Route, mockSegments, {} as any),
    );
    expect(result).toBe(true);
  });

  it('should redirect to login in authCanMatchGuard when unauthenticated', () => {
    sessionStore.clearSession();
    const mockSegments = [{ path: 'protected' }, { path: 'resource' }] as UrlSegment[];

    const result = TestBed.runInInjectionContext(() =>
      authCanMatchGuard({} as Route, mockSegments, {} as any),
    );

    expect(router.createUrlTree).toHaveBeenCalledWith(['/auth/login'], {
      queryParams: {
        returnUrl: '/protected/resource',
      },
    });
    expect(result).toBeTruthy();
  });
});
