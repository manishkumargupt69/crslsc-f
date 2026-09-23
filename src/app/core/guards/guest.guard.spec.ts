import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  ParamMap,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { SessionStore } from '@/core/session';
import { guestGuard } from './guest.guard';

describe('guestGuard', () => {
  let sessionStore: SessionStore;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        SessionStore,
        {
          provide: Router,
          useValue: {
            createUrlTree: vi.fn((commands: string[]) => ({ commands }) as unknown as UrlTree),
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

  it('should allow access to public auth pages when user is unauthenticated', () => {
    sessionStore.clearSession();
    const mockRoute = { queryParamMap: { get: () => null } } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      guestGuard(mockRoute, {} as RouterStateSnapshot),
    );
    expect(result).toBe(true);
  });

  it('should redirect authenticated users to /dashboard by default', () => {
    sessionStore.setToken('valid-token');
    const mockRoute = { queryParamMap: { get: () => null } } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      guestGuard(mockRoute, {} as RouterStateSnapshot),
    );

    expect(router.createUrlTree).toHaveBeenCalledWith(['/dashboard']);
    expect(result).toBeTruthy();
  });

  it('should redirect authenticated users to returnUrl query param when provided', () => {
    sessionStore.setToken('valid-token');
    const mockRoute = {
      queryParamMap: {
        get: (param: string) => (param === 'returnUrl' ? '/masters/clients' : null),
      } as unknown as ParamMap,
    } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      guestGuard(mockRoute, {} as RouterStateSnapshot),
    );

    expect(router.createUrlTree).toHaveBeenCalledWith(['/masters/clients']);
    expect(result).toBeTruthy();
  });
});
