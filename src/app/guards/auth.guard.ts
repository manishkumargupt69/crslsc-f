import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { SessionFacade } from '@/core/session/session.facade';

export const authCanMatch: CanMatchFn = () => {
  const sessionFacade = inject(SessionFacade);
  const router = inject(Router);
  return sessionFacade.isAuthenticated() ? true : router.createUrlTree(['/auth/login']);
};

export const authCanActivate: CanActivateFn = () => {
  const sessionFacade = inject(SessionFacade);
  const router = inject(Router);
  return sessionFacade.isAuthenticated() ? true : router.createUrlTree(['/auth/login']);
};
