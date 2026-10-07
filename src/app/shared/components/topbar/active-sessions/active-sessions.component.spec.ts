import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AuthService, SessionStore } from '@core';
import { TranslationService } from '@/core/i18n';
import { ActiveSessionsComponent, normalizeSessionItem } from './active-sessions.component';

describe('ActiveSessionsComponent', () => {
  let fixture: ComponentFixture<ActiveSessionsComponent>;
  let component: ActiveSessionsComponent;
  let authServiceMock: {
    getActiveSessions: ReturnType<typeof vi.fn>;
    logoutSession: ReturnType<typeof vi.fn>;
    logoutAllSessions: ReturnType<typeof vi.fn>;
  };
  let sessionStore: SessionStore;
  let confirmationService: ConfirmationService;

  beforeEach(async () => {
    authServiceMock = {
      getActiveSessions: vi.fn().mockReturnValue(
        of({
          status: 'success',
          data: [
            {
              id: 'sess-1',
              ipAddress: '192.168.1.10',
              userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
              createdAt: '2026-10-07 10:00:00',
              isCurrent: true,
            },
            {
              id: 'sess-2',
              ipAddress: '192.168.1.20',
              userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) Safari/604.1',
              createdAt: '2026-10-07 09:00:00',
              isCurrent: false,
            },
          ],
        }),
      ),
      logoutSession: vi.fn().mockReturnValue(of({ status: 'success' })),
      logoutAllSessions: vi.fn().mockReturnValue(of({ status: 'success' })),
    };

    await TestBed.configureTestingModule({
      imports: [ActiveSessionsComponent],
      providers: [
        SessionStore,
        ConfirmationService,
        MessageService,
        TranslationService,
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compileComponents();

    sessionStore = TestBed.inject(SessionStore);
    confirmationService = TestBed.inject(ConfirmationService);
    fixture = TestBed.createComponent(ActiveSessionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and normalize active sessions', () => {
    component.onShow();
    expect(authServiceMock.getActiveSessions).toHaveBeenCalled();
    const list = component.sessions();
    expect(list.length).toBe(2);
    expect(list[0].id).toBe('sess-1');
    expect(list[0].browser).toBe('Chrome');
    expect(list[0].os).toBe('Windows');
    expect(list[0].isCurrent).toBe(true);

    expect(list[1].id).toBe('sess-2');
    expect(list[1].os).toBe('iOS');
    expect(list[1].browser).toBe('Safari');
    expect(list[1].isCurrent).toBe(false);
  });

  it('should enable canRevokeAll only when all sessions are selected', () => {
    component.onShow();
    expect(component.canRevokeAll()).toBe(false);

    // Select 1 session
    component.selectedSessions.set([component.sessions()[0]]);
    expect(component.canRevokeAll()).toBe(false);

    // Select all sessions
    component.selectedSessions.set([...component.sessions()]);
    expect(component.canRevokeAll()).toBe(true);
  });

  it('should prompt confirmation and revoke an individual session', () => {
    component.onShow();
    const confirmSpy = vi.spyOn(confirmationService, 'confirm').mockImplementation((conf: any) => {
      conf.accept();
      return confirmationService;
    });

    const targetSession = component.sessions()[1];
    component.onRevokeSession(targetSession);

    expect(confirmSpy).toHaveBeenCalled();
    expect(authServiceMock.logoutSession).toHaveBeenCalledWith('sess-2');
  });

  it('should prompt confirmation and terminate all sessions when all are selected', () => {
    component.onShow();
    component.selectedSessions.set([...component.sessions()]);

    const confirmSpy = vi.spyOn(confirmationService, 'confirm').mockImplementation((conf: any) => {
      conf.accept();
      return confirmationService;
    });

    component.onRevokeAllSessions();

    expect(confirmSpy).toHaveBeenCalled();
    expect(authServiceMock.logoutAllSessions).toHaveBeenCalled();
  });

  it('normalizeSessionItem should handle missing and malformed session objects gracefully', () => {
    const fallback = normalizeSessionItem(null);
    expect(fallback.id).toBe('');
    expect(fallback.ipAddress).toBe('—');
    expect(fallback.browser).toBe('Unknown');
  });
});
