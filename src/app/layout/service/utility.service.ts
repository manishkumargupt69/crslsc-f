import { computed, inject, Injectable, signal } from '@angular/core';
import { MessageService } from 'primeng/api';

type ToastSeverity = 'success' | 'info' | 'warn' | 'error';

@Injectable({
  providedIn: 'root'
})
export class UtilityService {
  private messageService = inject(MessageService);
  private readonly defaultSummary: Record<ToastSeverity, string> = {
    success: 'Success',
    info: 'Info',
    warn: 'Warning',
    error: 'Error'
  };

  private apkFiles: Record<string, string> = {
    logimind: '1fTccsRfH7jIBRpWIOsr3kgVe_pZNXzsZ',
    staging: '17XqvRS6r53X9MmOj-s0MsVSFTA9SyFFL',
    production: '1ffj0lTUvUQp05PW5L7GTCsElS_rqwC24'
  };

  getApkDownloadUrl(key: string): string {
    const fileId = this.apkFiles[key];
    return `https://drive.usercontent.google.com/download?id=${fileId}&export=download&authuser=0&confirm=t`;
  }

  defaultLife = 5000; // Default life for toast messages in milliseconds

  downloadApkFile(key: string, filename: string): void {
    const url = this.getApkDownloadUrl(key);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.target = '_blank';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  private showToast(severity: ToastSeverity, message: string, summary?: string, life: number = this.defaultLife): void {
    this.messageService.clear();
    this.messageService.add({
      severity,
      summary: summary || this.defaultSummary[severity],
      detail: message || (severity === 'success' ? 'Operation successful' : 'Message is not defined'),
      ...(severity === 'success' || severity === 'info' || severity === 'error' || severity === 'warn' ? { life } : { sticky: true })
    });
  }

  private normalizeSeverity(value?: string | null): ToastSeverity | null {
    if (!value) {
      return null;
    }

    switch (value.trim().toLowerCase()) {
      case 'success':
        return 'success';
      case 'info':
        return 'info';
      case 'warn':
      case 'warning':
        return 'warn';
      case 'error':
      case 'danger':
        return 'error';
      default:
        return null;
    }
  }

  private inferSeverity(message: string): ToastSeverity {
    const normalizedMessage = (message || '').trim().toLowerCase();

    if (!normalizedMessage) {
      return 'success';
    }

    const errorPatterns = [
      /\berror\b/,
      /\bfailed\b/,
      /\bfailure\b/,
      /\bunable\b/,
      /\bunauthorized\b/,
      /\bforbidden\b/,
      /\bdenied\b/,
      /\bexception\b/
    ];

    const warnPatterns = [
      /^(please|select|enter|choose|fill|provide|add)\b/,
      /\bat least one\b/,
      /\bexactly one\b/,
      /\brequired\b/,
      /\bmandatory\b/,
      /\binvalid\b/,
      /\bnot allowed\b/,
      /\bcannot\b/,
      /\bcan't\b/,
      /\balready\b/,
      /\bduplicate\b/,
      /\bmissing\b/,
      /\bnot found\b/,
      /\bno valid\b/
    ];

    const infoPatterns = [
      /^no\b.*\bfound\b/,
      /\bno data\b/
    ];

    if (errorPatterns.some(pattern => pattern.test(normalizedMessage))) {
      return 'error';
    }

    if (warnPatterns.some(pattern => pattern.test(normalizedMessage))) {
      return 'warn';
    }

    if (infoPatterns.some(pattern => pattern.test(normalizedMessage))) {
      return 'info';
    }

    return 'success';
  }

  showSuccess(message: string, summary = '', life: number = this.defaultLife): void {
    const explicitSeverity = this.normalizeSeverity(summary);
    const severity = explicitSeverity || this.inferSeverity(message);
    const resolvedSummary = explicitSeverity ? this.defaultSummary[severity] : summary;
    this.showToast(severity, message, resolvedSummary, life);
  }

  showInfo(message: string, summary = 'Info', life: number = this.defaultLife): void {
    this.showToast('info', message, summary, life);
  }

  showWarn(message: string, summary = 'Warning', life: number = this.defaultLife): void {
    this.showToast('warn', message, summary, life);
  }

  showError(message: string, summary = 'Error', life: number = this.defaultLife): void {
    this.showToast('error', message, summary, life);
  }

  // ── Excel error dialog (tabular upload errors) ─────────────────────────────

  private readonly _excelErrorVisible = signal(false);
  private readonly _excelErrorHeading = signal('');
  private readonly _excelErrorMessage = signal('');
  private readonly _excelErrorData = signal<Record<string, unknown>[]>([]);

  readonly excelErrorVisible = this._excelErrorVisible.asReadonly();
  readonly excelErrorHeading = this._excelErrorHeading.asReadonly();
  readonly excelErrorMessage = this._excelErrorMessage.asReadonly();
  readonly excelErrorData = this._excelErrorData.asReadonly();

  readonly excelErrorColumns = computed(() => {
    const data = this._excelErrorData();
    if (!data?.length) return [];
    return Object.keys(data[0] ?? {});
  });

  /**
   * Opens the tabular error dialog for Excel upload validation errors.
   * @param errors   Array of row-error objects; keys become column headers.
   * @param heading  Dialog title / heading shown above the table.
   * @param message  Optional descriptive message shown above the table rows.
   */
  showExcelErrors(errors: Record<string, unknown>[], heading: string, message = ''): void {
    this._excelErrorData.set(errors);
    this._excelErrorHeading.set(heading);
    this._excelErrorMessage.set(message);
    this._excelErrorVisible.set(true);
  }

  closeExcelErrors(): void {
    this._excelErrorVisible.set(false);
    this._excelErrorData.set([]);
    this._excelErrorHeading.set('');
    this._excelErrorMessage.set('');
  }

}
