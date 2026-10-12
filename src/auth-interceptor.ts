import { TranslationService } from '@/core/i18n/translation.service';
import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, finalize, tap } from 'rxjs/operators';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { AuthService } from '@/pages/auth/auth.service';
import { AuthSyncService } from '@/core/auth/auth-sync.service';
import { LoaderService } from './app/shared/loader/loader.service';
import { SessionContextService } from '@/core/session/session-context.service';

/** Custom header names used to control interceptor behaviour per-request. */
export const INTERCEPTOR_HEADERS = Object.freeze({
  /** Skip the entire interceptor (auth, loader, error handling). */
  SKIP: 'X-Skip-Interceptor',
  /** Suppress only the global loader — auth headers and error handling still apply. */
  NO_LOADER: 'X-No-Loader',
} as const);

/** Route prefixes that are fully public and must never receive auth headers. */
const PUBLIC_ROUTE_PREFIXES = ['/public-form'];

const HTTP_STATUS = Object.freeze({
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
  TOO_MANY_REQUESTS: 429
});

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(
    private utilityService: UtilityService,
    private auth: AuthService,
    private authSync: AuthSyncService,
    private loader: LoaderService,
    private translationService: TranslationService,
    private sessionCtx: SessionContextService
  ) { }

  t(key: string, fallback?: string): string {
    return this.translationService.translate(key, fallback);
  }

  private getSystemTimeZone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  private handleSuccessResponse(req: HttpRequest<any>, event: HttpResponse<any>): void {
    const skipMethods = ['GET', 'POST', 'PUT'];
    if (skipMethods.includes(req.method)) return;

    const body = event.body;
    if (body && body.status === 'success' && body.message) {
      this.utilityService.showSuccess(body.message);
    }
  }

  private handleHttpStatusMessage(status: number, message: string): void {
    const t = (key: string, fallback: string) =>
      message || this.t(key, fallback);

    switch (status) {
      case HTTP_STATUS.OK:
      case HTTP_STATUS.CREATED:
        this.utilityService.showSuccess(t('http.success', message));
        break;
      case HTTP_STATUS.BAD_REQUEST:
        this.utilityService.showWarn(t('http.badRequest', message));
        break;
      case HTTP_STATUS.UNPROCESSABLE_ENTITY:
        this.utilityService.showWarn(t('http.unprocessableEntity', message));
        break;
      case HTTP_STATUS.NOT_FOUND:
        this.utilityService.showInfo(t('http.notFound', message));
        break;
      case HTTP_STATUS.UNAUTHORIZED:
        this.utilityService.showError(t('http.unauthorized', message));
        break;
      case HTTP_STATUS.FORBIDDEN:
        this.utilityService.showError(t('http.forbidden', message));
        break;
      case HTTP_STATUS.TOO_MANY_REQUESTS:
        this.utilityService.showError(t('http.tooManyRequests', message));
        break;
      case HTTP_STATUS.INTERNAL_SERVER_ERROR:
        this.utilityService.showError(t('http.internalServerError', message));
        break;
      case HTTP_STATUS.SERVICE_UNAVAILABLE:
        this.utilityService.showError(t('http.serviceUnavailable', message));
        break;
      case HTTP_STATUS.GATEWAY_TIMEOUT:
        this.utilityService.showError(t('http.gatewayTimeout', message));
        break;
      default:
        this.utilityService.showError(t('http.unknownError', message));
        break;
    }
  }

  private readonly SKIP_URLS: string[] = [
    'api.olamaps.io',
  ];

  private shouldSkip(req: HttpRequest<any>): boolean {
    // skip by custom header (set manually on specific requests)
    if (req.headers.has('X-Skip-Interceptor')) return true;
    // skip by URL pattern (covers all Ola Maps API calls automatically)
    if (this.SKIP_URLS.some(url => req.url.includes(url))) return true;
    // skip for public-form routes — these are standalone flows with no auth context
    if (typeof window !== 'undefined' &&
        PUBLIC_ROUTE_PREFIXES.some(prefix => window.location.pathname.startsWith(prefix))) {
      return true;
    }
    return false;
  }

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (this.shouldSkip(req)) {
      // strip the skip header if present before forwarding
      const cleanReq = req.headers.has('X-Skip-Interceptor')
        ? req.clone({ headers: req.headers.delete('X-Skip-Interceptor') })
        : req;
      return next.handle(cleanReq);
    }

    // Suppress loader when the request carries X-No-Loader
    const suppressLoader = req.headers.has(INTERCEPTOR_HEADERS.NO_LOADER);

    const loginInfo = JSON.parse(localStorage?.getItem('loginInfo')!!);
    const token  = loginInfo?.token;
    // Read context from SessionContextService signals — always in sync across tabs.
    const company  = this.sessionCtx.companyId();
    const year     = this.sessionCtx.year();
    const language = this.sessionCtx.languageCode();
    const branch   = this.sessionCtx.branchId();
    const roleId   = this.sessionCtx.roleId() || loginInfo?.userData?.defaultRoleId || '';
    const timezone = this.getSystemTimeZone();

    const incomingHeaders: any = {};
    req.headers.keys().forEach(key => {
      const value = req.headers.get(key);
      if (value !== null) {
        incomingHeaders[key] = value;
      }
    });

    const headers = {
      ...(token && { 'Authorization': token }),
      ...(company && { 'Company': company }),
      ...(year && { 'Year': year }),
      ...(language && { 'Language': language }),
      ...(branch && { 'Branch': branch }),
      ...(roleId && { 'Role': roleId }),
      ...(timezone && { 'Timezone': timezone }),
      ...incomingHeaders,
    };

    const clonedRequest = req.clone({
      setHeaders: headers
    });

    if (!suppressLoader) this.loader?.show();
    return next.handle(clonedRequest).pipe(
      tap((event) => {
        if (event instanceof HttpResponse) {
          this.handleSuccessResponse(req, event);
        }
      }),
      catchError((error: HttpErrorResponse) => {
        const message = error?.error?.message || error?.message
          || this.t('http.unknownError', 'An error occurred');
        this.handleHttpStatusMessage(error.status, message);

        if (error.status === HTTP_STATUS.UNAUTHORIZED && this.auth.isLoggedIn()) {
          // Use the centralized logout — avoids making another API call that
          // would also 401 and recurse through the interceptor.
          this.authSync.logoutUser('unauthorized');
        }

        return throwError(() => error);
      }),
      finalize(() => {
        if (!suppressLoader) this.loader?.hide();
      })
    );
  }
}


