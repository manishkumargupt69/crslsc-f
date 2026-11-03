import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@/core/api/api-client.service';
import { UtilityService } from '@/layout/service/utility.service';
import { firstValueFrom, fromEvent } from 'rxjs';
import { take } from 'rxjs/operators';

/**
 * Configuration passed to `<app-print-preview-modal>` (or the service directly).
 *
 * ── Minimal example ──────────────────────────────────────────────────────────
 *
 * ```ts
 * printConfig: PrintConfig = {
 *   endPoint: apiEndPoint.jobSheet.print,
 *   print: true,
 *   download: true,
 * };
 * ```
 *
 * ── With custom ID resolver ──────────────────────────────────────────────────
 *
 * ```ts
 * printConfig: PrintConfig = {
 *   endPoint: apiEndPoint.jobSheet.print,
 *   print: true,
 *   idResolver: async (row) => row.jobSheetNo,
 * };
 * ```
 *
 * ── Full URL (no ID appended) ────────────────────────────────────────────────
 *
 * ```ts
 * printConfig: PrintConfig = {
 *   endPoint: apiEndPoint.report.monthly,
 *   print: true,
 *   appendId: false,
 * };
 * ```
 */
export interface PrintConfig {
  /** Base API endpoint. The resolved ID is appended as `{endPoint}/{id}` unless `appendId` is false. */
  endPoint?: string;

  /** Show the **Print** button in the preview modal footer. */
  print?: boolean;

  /** Show the **Download** button in the preview modal footer. */
  download?: boolean;

  /**
   * Automatically open the system print dialog when the preview loads.
   */
  autoPrint?: boolean;

  /**
   * Set to `false` to use `endPoint` as the complete URL — no ID segment will
   * be appended. Useful when the endpoint already encodes all required params.
   * Defaults to `true`.
   */
  appendId?: boolean;

  /** Extra request body merged into the default `{ print: true }` payload. */
  payload?: any;

  /**
   * Optional async resolver to derive the ID (or any key segment) from the
   * selected row object. The resolved value is appended to `endPoint`.
   *
   * When omitted the component falls back to `row?.id`.
   *
   * @example
   *   idResolver: async (row) => row.jobSheetNo
   */
  idResolver?: (row: any) => Promise<string | number> | string | number;

  /**
   * Optional header text for the preview dialog.
   * Defaults to `'Print Preview'`.
   */
  dialogHeader?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PrintPreviewService {
  private apiClient = inject(ApiClientService);
  private utilityService = inject(UtilityService);
  private currentIframe: HTMLIFrameElement | null = null;

  cleanup(): void {
    if (this.currentIframe) {
      if (document.body.contains(this.currentIframe)) {
        document.body.removeChild(this.currentIframe);
      }
      this.currentIframe = null;
    }
  }

  /**
   * Fetch the HTML string from the API for the given endpoint.
   * Returns `null` on error (error toast is shown internally).
   */
  async fetchHtml(endPoint: string, payload?: any): Promise<string | null> {
    const body = payload || { print: true };
    try {
      const response = await firstValueFrom(
        this.apiClient.post<string>(endPoint, body, 'api', { responseType: 'text' } as any)
      );

      // Detect JSON error payloads disguised as text responses
      if (response && response.trim().startsWith('{') && response.trim().endsWith('}')) {
        try {
          const json = JSON.parse(response);
          if (json.status === 'error' || json.error || json.message) {
            this.utilityService.showError(
              json.message || json.error || 'Failed to generate print/download content'
            );
            return null;
          }
        } catch {
          // Not JSON — treat as HTML
        }
      }

      return response;
    } catch (error: any) {
      console.error('Error fetching print/download content:', error);
      let errorMessage = 'An error occurred while fetching the document.';
      if (error?.error) {
        if (typeof error.error === 'string') {
          try {
            const parsed = JSON.parse(error.error);
            errorMessage = parsed.message || parsed.error || errorMessage;
          } catch {
            errorMessage = error.error;
          }
        } else if (error.error.message) {
          errorMessage = error.error.message;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      this.utilityService.showError(errorMessage);
      return null;
    }
  }

  /**
   * Open the system print dialog for the given HTML string using a hidden
   * iframe. The iframe is cleaned up automatically after the print dialog closes.
   */
  printHtml(htmlContent: string): void {
    this.cleanup();

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    this.currentIframe = iframe;

    const doc = iframe.contentWindow?.document;
    if (doc) {
      let printed = false;
      const triggerPrint = () => {
        if (printed) return;
        printed = true;
        const win = iframe.contentWindow;
        if (win) {
          fromEvent(win, 'afterprint').pipe(take(1)).subscribe(() => {
            this.cleanup();
          });
          win.focus();
          win.print();
        }
      };

      doc.open();
      doc.write(htmlContent);
      doc.close();

      const images = Array.from(doc.images || []);
      if (images.length === 0) {
        setTimeout(() => triggerPrint(), 150);
      } else {
        const imagePromises = images.map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise<void>((resolve) => {
            let done = false;
            const onDone = () => {
              if (done) return;
              done = true;
              if (img.decode) {
                img.decode().catch(() => {}).then(() => resolve());
              } else {
                resolve();
              }
            };
            img.addEventListener('load', onDone, { once: true });
            img.addEventListener('error', () => {
              if (done) return;
              done = true;
              resolve();
            }, { once: true });
          });
        });

        // Safety timeout so print dialog is never blocked indefinitely
        const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, 3000));

        Promise.race([Promise.all(imagePromises), timeoutPromise]).then(() => {
          setTimeout(() => triggerPrint(), 150);
        });
      }
    } else {
      this.cleanup();
    }
  }

  /**
   * Trigger a browser download of the HTML string as a `.html` file.
   */
  downloadHtml(content: string, filename = 'document.html'): void {
    const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();

    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
}
