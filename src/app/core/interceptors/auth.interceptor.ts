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

  // 1. Token resolution
  let token = sessionStore.token();
  if (!token && typeof localStorage !== 'undefined') {
    token = localStorage.getItem('token') || localStorage.getItem('clsrc_token');
    if (!token) {
      try {
        const loginInfo = JSON.parse(localStorage.getItem('loginInfo') || '{}');
        token = loginInfo?.token || null;
      } catch {}
    }
  }

  // 2. Company resolution
  let company = sessionStore.companyId();
  if (!company && typeof localStorage !== 'undefined') {
    company =
      localStorage.getItem('selectCompanyId') ||
      localStorage.getItem('selectedCompanyId') ||
      null;
    if (!company) {
      try {
        const userData = JSON.parse(
          sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}'
        );
        company = userData?.defaultCompanyId || userData?.userCompany?.[0]?.companyId || null;
      } catch {}
    }
  }

  // 3. Branch resolution
  let branch = sessionStore.branchId();
  if (!branch && typeof localStorage !== 'undefined') {
    branch =
      localStorage.getItem('selectBranchId') ||
      localStorage.getItem('selectedBranchId') ||
      null;
    if (!branch) {
      try {
        const userData = JSON.parse(
          sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}'
        );
        branch = userData?.defaultBranchId || userData?.userCompany?.[0]?.defaultBranchId || null;
      } catch {}
    }
  }

  // 4. Role resolution
  let roleId = sessionStore.roleId();
  if (!roleId && typeof localStorage !== 'undefined') {
    try {
      const storedRole = localStorage.getItem('selectedRole');
      const parsed = storedRole ? JSON.parse(storedRole) : null;
      roleId = parsed?.roleId || '';
    } catch {}
    if (!roleId) {
      try {
        const userData = JSON.parse(
          sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}'
        );
        roleId = userData?.defaultRoleId || userData?.defaultRole?.roleId || userData?.userCompany?.[0]?.userRole?.[0]?.roleId || '';
      } catch {}
    }
  }

  // 5. Year resolution
  let year = sessionStore.year();
  if (!year && typeof localStorage !== 'undefined') {
    year = localStorage.getItem('selectedYear') || '';
  }

  const language = sessionStore.language() || 'en';
  const timezone = getSystemTimeZone();

  const headersToSet: Record<string, string> = {
    Timezone: String(timezone || 'UTC'),
  };

  if (token) {
    const rawToken = String(token).startsWith('Bearer ') ? String(token).slice(7).trim() : String(token).trim();
    headersToSet['Authorization'] = rawToken;
    headersToSet['token'] = rawToken;
  }
  if (!req.headers.has('Company') && !req.headers.has('company') && company && String(company).trim()) {
    const cleanCompany = String(company).trim();
    headersToSet['Company'] = cleanCompany;
    headersToSet['company'] = cleanCompany;
  }
  if (!req.headers.has('Branch') && !req.headers.has('branch') && branch && String(branch).trim()) {
    const cleanBranch = String(branch).trim();
    headersToSet['Branch'] = cleanBranch;
    headersToSet['branch'] = cleanBranch;
  }
  if (roleId && String(roleId).trim()) {
    const cleanRoleId = String(roleId).trim();
    headersToSet['Role'] = cleanRoleId;
    headersToSet['role'] = cleanRoleId;
  }
  if (year && String(year).trim()) {
    const cleanYear = String(year).trim();
    headersToSet['Year'] = cleanYear;
    headersToSet['year'] = cleanYear;
  }
  if (language && String(language).trim()) {
    const cleanLang = String(language).trim();
    headersToSet['Language'] = cleanLang;
    headersToSet['language'] = cleanLang;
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
