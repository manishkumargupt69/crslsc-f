import { Injectable, NgZone, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MessageService } from 'primeng/api';
import { Router } from '@angular/router';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type Messaging,
  type MessagePayload,
} from 'firebase/messaging';
import { ApiClientService } from '@/core/api/api-client.service';
import { SessionFacade } from '@/core/session/session.facade';
import { PUSH_NOTIFICATION_ENDPOINTS } from '@/apiEndPoint';
import { FcmConfigService } from './fcm-config.service';
import { FcmForegroundPayload, FcmToastSeverity } from './fcm-config.model';

type Unsubscribe = () => void;

@Injectable({ providedIn: 'root' })
export class FcmMessagingService {
  private readonly configService = inject(FcmConfigService);
  private readonly messageService = inject(MessageService);
  private readonly apiClient = inject(ApiClientService);
  private readonly sessionFacade = inject(SessionFacade);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);

  private firebaseApp: FirebaseApp | null = null;
  private messaging: Messaging | null = null;
  private initPromise: Promise<void> | null = null;
  private unsubscribeOnMessage: Unsubscribe | null = null;

  async enableForLoggedInUser(): Promise<void> {
    if (!this.sessionFacade.isAuthenticated()) {
      return;
    }

    this.initPromise ??= this.initInternal().catch((err) => {
      console.warn('FCM init failed, will retry on next login.', err);
      this.initPromise = null;
    });
    return this.initPromise;
  }

  private async initInternal(): Promise<void> {
    const config = await firstValueFrom(this.configService.getConfig());
    if (!config?.enabled) {
      return;
    }

    try {
      this.firebaseApp ??= initializeApp(config.firebaseConfig);
      this.messaging ??= getMessaging(this.firebaseApp);
    } catch (err) {
      console.warn('FCM messaging is not supported in this browser.', err);
      return;
    }

    this.listenForegroundMessages();
    void this.ensureToken(config.vapidKey);
  }

  private async ensureToken(vapidKey: string): Promise<void> {
    if (!this.messaging) {
      return;
    }

    const token = await getToken(this.messaging, {
      vapidKey,
    }).catch((err) => {
      console.warn('FCM token get failed.', err);
      return null;
    });

    if (!token) {
      return;
    }

    const cacheKey = 'fcm.webToken';
    const previousToken = localStorage.getItem(cacheKey);
    if (previousToken === token) {
      return;
    }

    localStorage.setItem(cacheKey, token);
    await this.registerTokenWithBackend(token);
  }

  private async registerTokenWithBackend(token: string): Promise<void> {
    const userId = this.commonFunctionService.getCurrentUserId();
    const path = PUSH_NOTIFICATION_ENDPOINTS?.REGISTER_WEB_TOKEN + '/' + userId;
    if (!path || !userId) {
      return;
    }

    try {
      await firstValueFrom(this.apiClient.put(path, { fcmToken: token }));
    } catch (err) {
      localStorage.removeItem('fcm.webToken');
      console.warn('FCM token registration API failed.', err);
    }
  }

  private listenForegroundMessages(): void {
    if (!this.messaging || this.unsubscribeOnMessage) {
      return;
    }

    this.unsubscribeOnMessage = onMessage(this.messaging, (payload: MessagePayload) => {
      this.zone.run(() => this.showToastFromPayload(payload as unknown as FcmForegroundPayload));
    });
  }

  private showToastFromPayload(payload: FcmForegroundPayload): void {
    const title = (payload?.notification?.title || payload?.data?.title || '').trim();
    const body = (payload?.notification?.body || payload?.data?.body || '').trim();
    const image = (payload?.data?.image || payload?.notification?.image || '').trim() || null;
    const url = (payload?.data?.url || '').trim() || null;
    const severity = this.normalizeSeverity(payload?.data?.severity);

    if (!title && !body) {
      return;
    }

    this.messageService.add({
      key: 'fcm',
      severity,
      summary: title || body,
      detail: title ? body : '',
      life: 8000,
      data: {
        image,
        url,
      },
    });
  }

  navigateTo(url: string): void {
    const trimmed = (url || '').trim();
    if (!trimmed) {
      return;
    }

    if (/^https?:\/\//i.test(trimmed)) {
      window.open(trimmed, '_blank', 'noopener');
      return;
    }

    void this.router.navigateByUrl(trimmed);
  }

  openImage(imageUrl: string): void {
    const trimmed = (imageUrl || '').trim();
    if (!trimmed) {
      return;
    }

    window.open(trimmed, '_blank', 'noopener');
  }

  private normalizeSeverity(value?: string): FcmToastSeverity {
    const normalized = (value || '').trim().toLowerCase();
    switch (normalized) {
      case 'success':
        return 'success';
      case 'warn':
      case 'warning':
        return 'warn';
      case 'error':
      case 'danger':
        return 'error';
      case 'info':
      default:
        return 'info';
    }
  }
}