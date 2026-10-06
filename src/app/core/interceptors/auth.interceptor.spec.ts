import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { SessionStore } from '@/core/session';
import { authInterceptor, INTERCEPTOR_SKIP_HEADER } from './auth.interceptor';

describe('authInterceptor', () => {
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;
  let sessionStore: SessionStore;
  let routerNavigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();

    const routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        SessionStore,
        MessageService,
        { provide: Router, useValue: routerMock },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
    sessionStore = TestBed.inject(SessionStore);
    routerNavigateSpy = routerMock.navigate;
  });

  afterEach(() => {
    httpTestingController.verify();
    localStorage.clear();
  });

  it('should attach Authorization and session context headers to outgoing requests without Year by default', () => {
    sessionStore.setSession({
      user: { id: 'u1', name: 'User 1', email: 'u1@example.com' },
      token: 'test-token-123',
      company: { id: 'cmp-10', name: 'Acme Corp' },
      client: { id: 'client-20', name: 'Client Corp' },
      branch: { id: 'br-30', name: 'Main Branch' },
      language: 'en',
    });

    httpClient.get('/api/test-endpoint').subscribe();

    const req = httpTestingController.expectOne('/api/test-endpoint');
    expect(req.request.headers.get('Authorization')).toBe('test-token-123');
    expect(req.request.headers.get('Company')).toBe('cmp-10');
    expect(req.request.headers.get('Branch')).toBe('br-30');
    expect(req.request.headers.get('Language')).toBe('en');
    expect(req.request.headers.has('Timezone')).toBe(true);
    // Crucial: No duplicate or extra clientId headers attached
    expect(req.request.headers.has('companyId')).toBe(false);
    expect(req.request.headers.has('clientId')).toBe(false);
    expect(req.request.headers.has('branchId')).toBe(false);
    // Crucial: No hardcoded Year header attached when year is unset
    expect(req.request.headers.has('Year')).toBe(false);

    req.flush({ success: true });
  });

  it('should attach Year header only when financial year is explicitly set', () => {
    sessionStore.setSession({
      user: { id: 'u1', name: 'User 1', email: 'u1@example.com' },
      token: 'test-token-123',
      year: '2024-25',
    });

    httpClient.get('/api/year-test-endpoint').subscribe();

    const req = httpTestingController.expectOne('/api/year-test-endpoint');
    expect(req.request.headers.get('Year')).toBe('2024-25');

    req.flush({ success: true });
  });

  it('should strip X-Skip-Interceptor and bypass auth headers when skip header is present', () => {
    sessionStore.setToken('test-token-123');

    httpClient
      .get('/api/external-endpoint', {
        headers: { [INTERCEPTOR_SKIP_HEADER]: 'true' },
      })
      .subscribe();

    const req = httpTestingController.expectOne('/api/external-endpoint');
    expect(req.request.headers.has(INTERCEPTOR_SKIP_HEADER)).toBe(false);
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.headers.has('Company')).toBe(false);

    req.flush({ success: true });
  });

  it('should clear session and redirect to login on 401 Unauthorized response', () => {
    sessionStore.setSession({
      user: { id: 'u1', name: 'User 1', email: 'u1@example.com' },
      token: 'expired-token',
    });
    expect(sessionStore.isAuthenticated()).toBe(true);

    let errorThrown = false;
    httpClient.get('/api/protected-resource').subscribe({
      error: () => {
        errorThrown = true;
      },
    });

    const req = httpTestingController.expectOne('/api/protected-resource');
    req.flush({ message: 'Token expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(errorThrown).toBe(true);
    expect(sessionStore.isAuthenticated()).toBe(false);
    expect(sessionStore.user()).toBeNull();
    expect(routerNavigateSpy).toHaveBeenCalledWith(['/auth/login']);
  });
});
