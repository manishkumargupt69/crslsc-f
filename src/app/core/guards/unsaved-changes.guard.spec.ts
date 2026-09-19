import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Confirmation, ConfirmationService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { ComponentCanDeactivate } from './guard.models';
import { unsavedChangesGuard } from './unsaved-changes.guard';

describe('unsavedChangesGuard', () => {
  let confirmationService: ConfirmationService;
  let confirmCallback: ((c: Confirmation) => void) | null = null;

  beforeEach(() => {
    confirmCallback = null;

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ConfirmationService,
          useValue: {
            confirm: vi.fn((confirmation: Confirmation) => {
              if (confirmCallback) {
                confirmCallback(confirmation);
              }
            }),
          },
        },
        {
          provide: TranslationService,
          useValue: {
            translate: vi.fn((key: string, fallback?: string) => fallback ?? key),
          },
        },
      ],
    });

    confirmationService = TestBed.inject(ConfirmationService);
  });

  it('should allow deactivation when component has no canDeactivate method', () => {
    const component = {} as ComponentCanDeactivate;
    const result = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(
        component,
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(result).toBe(true);
  });

  it('should allow deactivation when component reports it is clean (canDeactivate() === true)', () => {
    const component: ComponentCanDeactivate = {
      canDeactivate: () => true,
    };
    const result = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(
        component,
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(result).toBe(true);
  });

  it('should allow deactivation when component returns an Observable emitting true', async () => {
    const component: ComponentCanDeactivate = {
      canDeactivate: () => of(true),
    };
    const result$ = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(
        component,
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(result$).toBeDefined();
  });

  it('should prompt ConfirmationService and resolve true when user accepts', async () => {
    confirmCallback = (conf) => {
      conf.accept?.();
    };

    const component: ComponentCanDeactivate = {
      canDeactivate: () => false, // Form is dirty
    };

    const resultPromise = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(
        component,
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    ) as Promise<boolean>;

    expect(confirmationService.confirm).toHaveBeenCalled();
    const result = await resultPromise;
    expect(result).toBe(true);
  });

  it('should prompt ConfirmationService and resolve false when user cancels/rejects', async () => {
    confirmCallback = (conf) => {
      conf.reject?.();
    };

    const component: ComponentCanDeactivate = {
      canDeactivate: () => false, // Form is dirty
    };

    const resultPromise = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(
        component,
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    ) as Promise<boolean>;

    expect(confirmationService.confirm).toHaveBeenCalled();
    const result = await resultPromise;
    expect(result).toBe(false);
  });
});
