import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Navigation, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { MessageService } from 'primeng/api';
import { TranslationService } from '@/core/i18n';
import { formAccessGuard } from './form-access.guard';

describe('formAccessGuard', () => {
  let router: Router;
  let currentNavigationMock: Partial<Navigation> | null = null;

  beforeEach(() => {
    currentNavigationMock = null;

    TestBed.configureTestingModule({
      providers: [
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
            getCurrentNavigation: () => currentNavigationMock,
            createUrlTree: vi.fn((commands: string[]) => ({ commands }) as unknown as UrlTree),
          },
        },
      ],
    });

    router = TestBed.inject(Router);
  });

  it('should allow activation when navigation has extras.info with form mode', () => {
    currentNavigationMock = {
      extras: {
        info: { mode: 'add', returnUrl: '/masters/clients' },
      },
    };

    const mockRoute = {} as ActivatedRouteSnapshot;
    const mockState = { url: '/masters/clients/add' } as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(() => formAccessGuard(mockRoute, mockState));
    expect(result).toBe(true);
  });

  it('should allow activation when navigation has extras.state with initialValue', () => {
    currentNavigationMock = {
      extras: {
        state: { mode: 'edit', initialValue: { id: 'c-101', name: 'Acme Corp' } },
      },
    };

    const mockRoute = {} as ActivatedRouteSnapshot;
    const mockState = { url: '/masters/clients/edit/c-101' } as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(() => formAccessGuard(mockRoute, mockState));
    expect(result).toBe(true);
  });

  it('should prevent direct URL entry and redirect to parent route when state is missing', () => {
    currentNavigationMock = null;

    const mockRoute = {} as ActivatedRouteSnapshot;
    const mockState = { url: '/masters/clients/add' } as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(() => formAccessGuard(mockRoute, mockState));

    expect(router.createUrlTree).toHaveBeenCalledWith(['/masters/clients']);
    expect(result).toBeTruthy();
  });
});
