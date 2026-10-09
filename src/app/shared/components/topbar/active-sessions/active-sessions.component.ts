import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  model,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { AuthService, SessionStore } from '@core';

export interface ActiveSessionItem {
  id: string;
  ipAddress: string;
  browser: string;
  os: string;
  device: string;
  loginTime: string;
  lastActive: string;
  isCurrent: boolean;
}

export function normalizeSessionItem(
  raw: any,
  currentToken?: string | null,
): ActiveSessionItem {
  if (!raw || typeof raw !== 'object') {
    return {
      id: '',
      ipAddress: '—',
      browser: 'Unknown',
      os: 'Unknown',
      device: 'Desktop',
      loginTime: '—',
      lastActive: '—',
      isCurrent: false,
    };
  }

  const id = String(raw.id ?? raw.sessionId ?? raw._id ?? '');
  const ipAddress = raw.ipAddress || raw.ip || raw.clientIp || '—';

  let browser = raw.browser || raw.clientBrowser || '';
  let os = raw.os || raw.operatingSystem || '';
  let device = raw.device || raw.deviceType || 'Desktop';
  const ua = raw.userAgent || raw.user_agent || '';

  if (ua && (!browser || !os)) {
    if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
    else if (ua.includes('Android')) os = 'Android';
    else if (ua.includes('Windows')) os = 'Windows';
    else if (ua.includes('Macintosh') || ua.includes('Mac OS')) os = 'macOS';
    else if (ua.includes('Linux')) os = 'Linux';

    if (ua.includes('Chrome') && !ua.includes('Edg/')) browser = 'Chrome';
    else if (ua.includes('Firefox')) browser = 'Firefox';
    else if (ua.includes('Safari') && !ua.includes('Chrome')) browser = 'Safari';
    else if (ua.includes('Edg/')) browser = 'Edge';
    else browser = 'Browser';
  }

  const loginTime = raw.loginTime || raw.createdAt || raw.createdDate || raw.timestamp || '—';
  const lastActive = raw.lastActive || raw.lastActivity || raw.updatedAt || loginTime;
  const isCurrent =
    raw.isCurrent === true ||
    raw.current === true ||
    (!!raw.token && !!currentToken && raw.token === currentToken);

  return {
    id,
    ipAddress,
    browser: browser || 'Browser',
    os: os || 'OS',
    device: device || 'Desktop',
    loginTime,
    lastActive,
    isCurrent,
  };
}

@Component({
  selector: 'app-active-sessions',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    TableModule,
    ButtonModule,
    TagModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './active-sessions.component.html',
  styleUrl: './active-sessions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActiveSessionsComponent {
  readonly visible = model<boolean>(false);

  private readonly authService = inject(AuthService);
  private readonly sessionStore = inject(SessionStore);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly router = inject(Router);

  readonly sessions = signal<ActiveSessionItem[]>([]);
  readonly selectedSessions = signal<ActiveSessionItem[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isRevoking = signal<boolean>(false);

  readonly allSelected = computed(() => {
    const list = this.sessions();
    const selected = this.selectedSessions();
    return list.length > 0 && selected.length === list.length;
  });

  readonly canRevokeAll = computed(() => {
    return this.sessions().length > 0 && this.allSelected();
  });

  onShow(): void {
    this.selectedSessions.set([]);
    this.loadSessions();
  }

  loadSessions(): void {
    this.isLoading.set(true);
    const token = this.sessionStore.token();

    this.authService.getActiveSessions().subscribe({
      next: (response: any) => {
        this.isLoading.set(false);
        const data = response?.data ?? response;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.sessions)
          ? data.sessions
          : Array.isArray(data?.data)
          ? data.data
          : [];

        const normalized = list.map((item: any) => normalizeSessionItem(item, token));
        this.sessions.set(normalized);
      },
      error: () => {
        this.isLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate(
            'errorMessages.serverError',
            'Failed to fetch active sessions',
          ),
        });
      },
    });
  }

  onRevokeSession(session: ActiveSessionItem): void {
    this.confirmationService.confirm({
      header: this.translationService.translate('navbar.terminateSession', 'Terminate Session'),
      message: this.translationService.translate(
        'navbar.terminateSessionConfirm',
        'Are you sure you want to terminate this session?',
      ),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { severity: 'danger', label: this.translationService.translate('buttons.confirm', 'Terminate') },
      rejectButtonProps: { label: this.translationService.translate('buttons.cancel', 'Cancel'), severity: 'secondary' },
      accept: () => {
        this.isRevoking.set(true);
        this.authService.logoutSession(session.id).subscribe({
          next: () => {
            this.isRevoking.set(false);
            if (session.isCurrent) {
              this.visible.set(false);
              this.sessionStore.clearSession();
              void this.router.navigate(['/auth/login']);
            } else {
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: this.translationService.translate(
                  'navbar.terminateSession',
                  'Session terminated successfully',
                ),
              });
              this.loadSessions();
            }
          },
          error: () => {
            this.isRevoking.set(false);
            this.messageService.add({
              severity: 'error',
              summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
              detail: this.translationService.translate(
                'errorMessages.serverError',
                'Failed to terminate session',
              ),
            });
          },
        });
      },
    });
  }

  onRevokeAllSessions(): void {
    if (!this.canRevokeAll()) return;

    this.confirmationService.confirm({
      header: this.translationService.translate('navbar.terminateAllSessions', 'Terminate All Sessions'),
      message: this.translationService.translate(
        'navbar.terminateAllConfirm',
        'Are you sure you want to terminate all active sessions? You will be signed out.',
      ),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { severity: 'danger', label: this.translationService.translate('buttons.confirm', 'Terminate All') },
      rejectButtonProps: { label: this.translationService.translate('buttons.cancel', 'Cancel'), severity: 'secondary' },
      accept: () => {
        this.isRevoking.set(true);
        this.authService.logoutAllSessions().subscribe({
          next: () => {
            this.isRevoking.set(false);
            this.visible.set(false);
          },
          error: () => {
            this.isRevoking.set(false);
            this.messageService.add({
              severity: 'error',
              summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
              detail: this.translationService.translate(
                'errorMessages.serverError',
                'Failed to terminate all sessions',
              ),
            });
          },
        });
      },
    });
  }
}
