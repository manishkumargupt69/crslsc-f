import { inject, Injectable } from '@angular/core';
import { MessageService } from 'primeng/api';
import { TranslationService } from './translation.service';

export type NotifySeverity = 'success' | 'error' | 'warn' | 'info';

export interface NotifyOptions {
  summaryKey?: string;
  fallback?: string;
  params?: Record<string, string | number | boolean | null | undefined>;
  life?: number;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly messageService = inject(MessageService);
  private readonly translation = inject(TranslationService);

  success(detailKey: string, options: NotifyOptions = {}): void {
    this.show('success', detailKey, {
      summaryKey: options.summaryKey ?? 'common.success',
      fallback: options.fallback,
      params: options.params,
      life: options.life,
    });
  }

  error(detailKey: string, options: NotifyOptions = {}): void {
    this.show('error', detailKey, {
      summaryKey: options.summaryKey ?? 'common.error',
      fallback: options.fallback,
      params: options.params,
      life: options.life,
    });
  }

  warning(detailKey: string, options: NotifyOptions = {}): void {
    this.show('warn', detailKey, {
      summaryKey: options.summaryKey ?? 'common.warning',
      fallback: options.fallback,
      params: options.params,
      life: options.life,
    });
  }

  info(detailKey: string, options: NotifyOptions = {}): void {
    this.show('info', detailKey, {
      summaryKey: options.summaryKey ?? 'common.info',
      fallback: options.fallback,
      params: options.params,
      life: options.life,
    });
  }

  clear(key?: string): void {
    this.messageService.clear(key);
  }

  private show(severity: NotifySeverity, detailKey: string, options: NotifyOptions): void {
    const summary = this.translation.translate(options.summaryKey ?? 'common.info');
    const detail = this.translation.translate(
      detailKey,
      options.fallback,
      options.params,
    );

    this.messageService.add({
      severity,
      summary,
      detail,
      life: options.life,
    });
  }
}
