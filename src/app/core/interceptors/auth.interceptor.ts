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

  const token = sessionStore.token();
  const companyId = sessionStore.companyId();
  const clientId = sessionStore.clientId();
  const branchId = sessionStore.branchId();
  const language = sessionStore.language();
  const timezone = getSystemTimeZone();

  const headersToSet: Record<string, string> = {
    Timezone: timezone,
  };

  if (token) {
    headersToSet['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }
  if (companyId) {
    headersToSet['companyId'] = companyId;
  }
  if (clientId) {
    headersToSet['clientId'] = clientId;
  }
  if (branchId) {
    headersToSet['branchId'] = branchId;
  }
  if (language) {
    headersToSet['Language'] = language;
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
