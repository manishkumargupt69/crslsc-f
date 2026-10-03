import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SessionStore } from '@/core/session';

/** Custom header used to bypass auth and context header injection. */
export const INTERCEPTOR_SKIP_HEADER = 'X-Skip-Interceptor';

/**
 * Resolves the client system timezone safely.
 */
function getSystemTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Modern Angular 22 Functional Interceptor.
 *
 * Responsibilities:
 *  - Strips and respects the X-Skip-Interceptor control header.
 *  - Injects global headers (Authorization, companyId, clientId, branchId, Language, Timezone)
 *    directly from SessionStore signals (per AGENTS.md Rules 1, 2, & 4).
 *  - Handles 401 Unauthorized responses: purges SessionStore, displays an alert,
 *    and redirects to the login route.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.headers.has(INTERCEPTOR_SKIP_HEADER)) {
    const cleanReq = req.clone({
      headers: req.headers.delete(INTERCEPTOR_SKIP_HEADER),
    });
    return next(cleanReq);
  }

  const sessionStore = inject(SessionStore);
  const router = inject(Router);
  const messageService = inject(MessageService, { optional: true });

  // Read loginInfo / localStorage as fallback in case signals haven't finished hydrating
  let storedLoginInfo: any = null;
  let storedRoleObj: any = null;
  if (typeof localStorage !== 'undefined') {
    try {
      const rawInfo = localStorage.getItem('loginInfo');
      if (rawInfo) storedLoginInfo = JSON.parse(rawInfo);
      const rawRole = localStorage.getItem('selectedRole');
      if (rawRole) storedRoleObj = JSON.parse(rawRole);
    } catch {
      // ignore
    }
  }

  const token =
    sessionStore.token() ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null) ||
    storedLoginInfo?.token;

  const company =
    sessionStore.companyId() ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('selectCompanyId') : null) ||
    storedLoginInfo?.userData?.defaultCompanyId ||
    storedLoginInfo?.userData?.userCompany?.[0]?.companyId;

  const branch =
    sessionStore.branchId() ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('selectBranchId') : null) ||
    storedLoginInfo?.userData?.defaultBranchId ||
    storedLoginInfo?.userData?.userCompany?.[0]?.defaultBranchId ||
    storedLoginInfo?.userData?.userCompany?.[0]?.userBranch?.[0]?.branchId;

  const roleId =
    sessionStore.roleId() ||
    storedRoleObj?.roleId ||
    storedLoginInfo?.userData?.defaultRoleId ||
    storedLoginInfo?.userData?.defaultRole?.roleId ||
    storedLoginInfo?.userData?.userCompany?.[0]?.defaultRoleId ||
    storedLoginInfo?.userData?.userCompany?.[0]?.userRole?.[0]?.roleId;

  const year =
    sessionStore.year() ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('selectedYear') : null) ||
    '2026-27';

  const language =
    sessionStore.language() ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('selectedLanguageCode') : null) ||
    'en';

  const clientId = sessionStore.clientId() || storedLoginInfo?.userData?.clientId;
  const timezone = getSystemTimeZone();

  const headersToSet: Record<string, string> = {
    Timezone: String(timezone || 'UTC'),
  };

  if (token) {
    const rawToken = String(token).startsWith('Bearer ') ? String(token).slice(7).trim() : String(token).trim();
    headersToSet['Authorization'] = rawToken;
  }
  if (company) {
    headersToSet['Company'] = String(company);
    headersToSet['companyId'] = String(company);
  }
  if (branch) {
    headersToSet['Branch'] = String(branch);
    headersToSet['branchId'] = String(branch);
  }
  if (roleId) {
    headersToSet['Role'] = String(roleId);
    headersToSet['role'] = String(roleId);
    headersToSet['roleId'] = String(roleId);
  }
  if (clientId) {
    headersToSet['clientId'] = String(clientId);
  }
  if (year) {
    headersToSet['Year'] = String(year);
  }
  if (language) {
    headersToSet['Language'] = String(language);
  }

  const clonedReq = req.clone({
    setHeaders: headersToSet,
  });

  return next(clonedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        sessionStore.clearSession();
        messageService?.add({
          severity: 'warn',
          summary: 'Session Expired',
          detail: 'Your session has expired. Please sign in again.',
        });
        void router.navigate(['/auth/login']);
      }

      return throwError(() => error);
    }),
  );
};

/**
 * Class-based adapter for environments requiring DI-based HttpInterceptor.
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return authInterceptor(req, (r) => next.handle(r));
  }
}
