import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { MessageService } from 'primeng/api';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { permissionGuard } from './permission.guard';

describe('permissionGuard', () => {
  let sessionStore: SessionStore;
  let router: Router;
  let messageService: MessageService;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        SessionStore,
        MessageService,
        {
          provide: TranslationService,
          useValue: {
            translate: vi.fn((key: string, fallback?: string) => fallback ?? key),
          },
        },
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
    messageService = TestBed.inject(MessageService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should allow access when route has no permissions or roles specified', () => {
    const mockRoute = { data: {} } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(mockRoute, {} as RouterStateSnapshot),
    );
    expect(result).toBe(true);
  });

  it('should allow access when user possesses the required role', () => {
    sessionStore.setUser({
      id: 'u1',
      name: 'Admin',
      email: 'admin@clsrc.com',
      role: 'ADMIN',
    });

    const mockRoute = {
      data: { roles: ['ADMIN', 'MANAGER'] },
    } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(mockRoute, {} as RouterStateSnapshot),
    );
    expect(result).toBe(true);
  });

  it('should deny access and redirect when user lacks required role', () => {
    sessionStore.setUser({
      id: 'u2',
      name: 'Viewer',
      email: 'viewer@clsrc.com',
      role: 'VIEWER',
    });

    const mockRoute = {
      data: { roles: ['ADMIN', 'SUPER_USER'] },
    } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(mockRoute, {} as RouterStateSnapshot),
    );

    expect(router.createUrlTree).toHaveBeenCalledWith(['/dashboard']);
    expect(result).toBeTruthy();
  });

  it('should allow access when user has any of the required permissions by default', () => {
    sessionStore.setPermissions(['CLIENTS_VIEW', 'CLIENTS_EXPORT']);

    const mockRoute = {
      data: { permissions: ['CLIENTS_CREATE', 'CLIENTS_VIEW'] },
    } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(mockRoute, {} as RouterStateSnapshot),
    );
    expect(result).toBe(true);
  });

  it('should require all permissions when requireAll is set to true', () => {
    sessionStore.setPermissions(['CLIENTS_VIEW']);

    const mockRoute = {
      data: { permissions: ['CLIENTS_VIEW', 'CLIENTS_DELETE'], requireAll: true },
    } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(mockRoute, {} as RouterStateSnapshot),
    );

    expect(router.createUrlTree).toHaveBeenCalledWith(['/dashboard']);
    expect(result).toBeTruthy();
  });
});
