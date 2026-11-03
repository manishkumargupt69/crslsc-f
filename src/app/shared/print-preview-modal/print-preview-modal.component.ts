import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ViewChild,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { PrintPreviewService, PrintConfig } from '@/shared/services/print-preview.service';
import { TranslationService } from '@/core/i18n/translation.service';

/**
 * Self-contained Print Preview modal.
 *
 * Hand it a `PrintConfig` + the selected `row` object, open it, and the
 * component handles everything: ID resolution, API fetch, loading state,
 * iframe preview, Print dialog, and file Download.
 *
 * ── Minimal usage (inside any component) ────────────────────────────────────
 *
 * ```ts
 * // component.ts
 * showPreview = false;
 * printConfig: PrintConfig = {
 *   endPoint: apiEndPoint.jobSheet.print,
 *   print: true,
 *   download: true,
 * };
 * ```
 *
 * ```html
 * <!-- component.html -->
 * <button (click)="showPreview = true">Preview</button>
 *
 * <app-print-preview-modal
 *   [(visible)]="showPreview"
 *   [config]="printConfig"
 *   [row]="selectedRow">
 * </app-print-preview-modal>
 * ```
 *
 * ── With idResolver ──────────────────────────────────────────────────────────
 *
 * ```ts
 * printConfig: PrintConfig = {
 *   endPoint: apiEndPoint.jobSheet.print,
 *   print: true,
 *   download: false,
 *   idResolver: async (row) => row.jobSheetNo,
 * };
 * ```
 *
 * ── Without a row (full URL already in endPoint) ─────────────────────────────
 *
 * ```ts
 * printConfig: PrintConfig = {
 *   endPoint: apiEndPoint.report.monthly,  // already the full URL
 *   print: true,
 *   appendId: false,                       // skip appending any ID
 * };
 * ```
 */
@Component({
  selector: 'app-print-preview-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    DialogModule,
    ButtonModule,
    TooltipModule,
    ProgressSpinnerModule,
  ],
  template: `
    <p-dialog
      [(visible)]="visible"
      (visibleChange)="onDialogVisibleChange($event)"
      [modal]="true"
      [style]="{ width: '100vw', height: '100vh', margin: '0' }"
      [contentStyle]="{ padding: '0', overflow: 'hidden' }"
      styleClass="print-preview-dialog"
      maskStyleClass="print-preview-mask"
      [draggable]="false"
      [resizable]="false"
      appendTo="body"
    >
      <!-- ── Custom Header with Actions ── -->
      <ng-template pTemplate="header">
        <div class="print-preview-header">
          <span class="print-preview-title">{{ config?.dialogHeader ?? (t('buttons.print', 'Print') + ' ' + 'Preview') }}</span>
          <div class="print-preview-actions">
            <button
              *ngIf="config?.print"
              pButton
              type="button"
              icon="pi pi-print"
              [label]="t('buttons.print', 'Print')"
              class="p-button-sm p-button-primary"
              [pTooltip]="t('tooltips.sendToPrinter', 'Send to printer')"
              tooltipPosition="bottom"
              [disabled]="loading || !htmlContent"
              (click)="doPrint()"
            ></button>

            <button
              *ngIf="config?.download"
              pButton
              type="button"
              icon="pi pi-download"
              [label]="t('buttons.download', 'Download')"
              class="p-button-sm p-button-outlined"
              [pTooltip]="t('tooltips.downloadHtml', 'Download as HTML file')"
              tooltipPosition="bottom"
              [disabled]="loading || !htmlContent"
              (click)="doDownload()"
            ></button>
          </div>
        </div>
      </ng-template>

      <!-- ── Body ── -->
      <div class="print-preview-body">

        <!-- Loading -->
        <div *ngIf="loading" class="print-preview-loader">
          <p-progressSpinner
            styleClass="print-preview-spinner"
            strokeWidth="4"
            animationDuration=".8s"
          ></p-progressSpinner>
          <span class="print-preview-loader-text">{{ t('info.loadingPreview', 'Loading preview...') }}</span>
        </div>

        <!-- Preview iframe -->
        <iframe
          *ngIf="!loading && htmlContent"
          #previewFrame
          class="print-preview-iframe"
          sandbox="allow-same-origin allow-scripts allow-modals"
          title="Document preview"
        ></iframe>

        <!-- Empty / error state -->
        <div *ngIf="!loading && !htmlContent" class="print-preview-empty">
          <i class="pi pi-file-excel print-preview-empty-icon"></i>
          <p>{{ t('info.noPreviewAvailable', 'No preview available.') }}</p>
        </div>

      </div>
    </p-dialog>
  `,
  styles: [`
    ::ng-deep .print-preview-mask {
      z-index: 200000 !important;
    }

    ::ng-deep .print-preview-dialog.p-dialog {
      z-index: 200001 !important;
      max-height: 100vh !important;
      height: 100vh !important;
      max-width: 100vw !important;
      width: 100vw !important;
      border-radius: 0 !important;
      margin: 0 !important;
      top: 0 !important;
      left: 0 !important;
    }

    ::ng-deep .print-preview-dialog .p-dialog-content {
      padding: 0 !important;
      overflow: hidden !important;
      height: calc(100vh - 46px) !important; /* height minus header */
      flex-grow: 1;
    }

    @media (min-width: 768px) {
      ::ng-deep .print-preview-dialog.p-dialog {
        max-width: 95vw !important;
        width: 750px !important;
        max-height: 100vh !important;
        height: 100vh !important;
        border-radius: 6px !important;
        top: auto !important;
        left: auto !important;
        margin: auto !important;
      }

      ::ng-deep .print-preview-dialog .p-dialog-content {
        height: calc(100vh - 46px) !important;
      }
    }

    ::ng-deep .print-preview-dialog .p-dialog-header {
      padding: 0.4rem 1rem;
      border-bottom: 1px solid var(--surface-border, #e2e8f0);
      display: flex;
      align-items: center;
    }

    .print-preview-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding-right: 2.5rem; /* leave space for the built-in close icon */
    }

    .print-preview-title {
      font-weight: 600;
      font-size: 1rem;
      color: var(--text-color, #1e293b);
    }

    .print-preview-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .print-preview-body {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #f8fafc;
      overflow: hidden;
    }

    /* Loading */
    .print-preview-loader {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      height: 100%;
    }

    ::ng-deep .print-preview-spinner {
      width: 48px !important;
      height: 48px !important;
    }

    .print-preview-loader-text {
      font-size: 0.9rem;
      color: #64748b;
    }

    /* iframe */
    .print-preview-iframe {
      flex: 1 1 auto;
      width: 100%;
      height: 100%;
      border: none;
      background: #fff;
    }

    /* Empty */
    .print-preview-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      height: 100%;
      color: #94a3b8;
    }

    .print-preview-empty-icon {
      font-size: 3rem;
      opacity: 0.4;
    }
  `],
})
export class PrintPreviewModalComponent implements OnChanges {
  private printService = inject(PrintPreviewService);
  private cdr = inject(ChangeDetectorRef);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  // ── Inputs ───────────────────────────────────────────────────────────────

  /**
   * Full print configuration: endpoint, idResolver, which buttons to show, etc.
   * When this or `row` changes while the dialog is open the preview is refreshed.
   */
  @Input() config?: PrintConfig;

  /**
   * The selected data row. The component will derive the ID from
   * `config.idResolver(row)` → falls back to `row?.id`.
   * Pass `null` when the endpoint already includes the full path
   * and `config.appendId` is false.
   */
  @Input() row?: any;

  /**
   * If provided, the modal skips the API call and uses this raw HTML string for the preview.
   */
  @Input() rawHtml?: string;

  /** Controls dialog open/close (two-way bindable with `[(visible)]`). */
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();

  /**
   * If true (or if config.autoPrint is true), automatically opens the system
   * print dialog once the preview content is loaded.
   */
  @Input() autoPrint = false;

  // ── Internal state ───────────────────────────────────────────────────────

  loading = false;
  htmlContent = '';
  private hasAutoPrinted = false;

  @ViewChild('previewFrame') private previewFrame?: ElementRef<HTMLIFrameElement>;

  // ── Lifecycle ────────────────────────────────────────────────────────────

  ngOnChanges(changes: SimpleChanges): void {
    const visibleOpened =
      changes['visible'] &&
      changes['visible'].currentValue === true &&
      changes['visible'].previousValue !== true;

    if (visibleOpened) {
      this.hasAutoPrinted = false;
    }

    const configChanged = changes['config'] && !changes['config'].firstChange &&
      JSON.stringify(changes['config'].currentValue) !== JSON.stringify(changes['config'].previousValue);

    const rowChanged = changes['row'] && !changes['row'].firstChange &&
      JSON.stringify(changes['row'].currentValue) !== JSON.stringify(changes['row'].previousValue);

    const rawHtmlChanged = changes['rawHtml'] && !changes['rawHtml'].firstChange &&
      changes['rawHtml'].currentValue !== changes['rawHtml'].previousValue;

    // Fetch whenever the dialog is newly opened OR config/row/rawHtml updates while open
    if (visibleOpened || ((configChanged || rowChanged || rawHtmlChanged) && this.visible)) {
      this.fetchPreview();
    }
  }

  // ── Public helpers (can be called imperatively if needed) ─────────────────

  doPrint(): void {
    const frame = this.previewFrame?.nativeElement;
    const frameWin = frame?.contentWindow;
    const frameDoc = frame?.contentDocument || frameWin?.document;

    if (frameWin && frameDoc && this.htmlContent) {
      const images = Array.from(frameDoc.images || []);
      const allLoaded = images.length === 0 || images.every((img) => img.complete && img.naturalWidth > 0);

      const triggerDirectPrint = () => {
        try {
          frameWin.focus();
          frameWin.print();
        } catch (e) {
          this.printService.printHtml(this.htmlContent);
        }
      };

      if (allLoaded) {
        triggerDirectPrint();
      } else {
        const promises = images.map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          });
        });
        const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, 3000));
        Promise.race([Promise.all(promises), timeoutPromise]).then(() => {
          setTimeout(() => triggerDirectPrint(), 150);
        });
      }
    } else if (this.htmlContent) {
      this.printService.printHtml(this.htmlContent);
    }
  }

  doDownload(): void {
    if (this.htmlContent) {
      this.printService.downloadHtml(this.htmlContent);
    }
  }

  close(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  onDialogVisibleChange(isOpen: boolean): void {
    this.visible = isOpen;
    this.visibleChange.emit(isOpen);
    // Clean up state when dialog is dismissed via the X button
    if (!isOpen) {
      this.htmlContent = '';
      this.loading = false;
      this.hasAutoPrinted = false;
    }
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private async fetchPreview(): Promise<void> {
    if (!this.config && !this.rawHtml) return;

    this.loading = true;
    this.htmlContent = '';
    this.cdr.markForCheck();

    let html: string | null = null;
    if (this.rawHtml) {
      html = this.rawHtml;
    } else if (this.config && this.config.endPoint) {
      const endpoint = await this.resolveEndpoint();
      html = await this.printService.fetchHtml(endpoint, this.config.payload);
    }

    this.loading = false;
    this.htmlContent = html ?? '';
    this.cdr.markForCheck();

    // Write into the iframe on the next tick (DOM must render the <iframe> first)
    if (this.htmlContent) {
      setTimeout(() => this.writeToIframe(), 0);
    }
  }

  private async resolveEndpoint(): Promise<string> {
    const cfg = this.config!;

    // If caller explicitly said not to append an ID, use the endPoint as-is
    if (cfg.appendId === false) {
      return cfg.endPoint || '';
    }

    const row = this.row;
    if (!row) return cfg.endPoint || '';

    const resolvedId = cfg.idResolver
      ? await Promise.resolve(cfg.idResolver(row))
      : (Array.isArray(row) ? row[0]?.id : row?.id);

    return resolvedId != null
      ? `${cfg.endPoint}/${resolvedId}`
      : cfg.endPoint || '';
  }

  private writeToIframe(): void {
    const iframe = this.previewFrame?.nativeElement;
    if (!iframe) {
      setTimeout(() => this.writeToIframe(), 50);
      return;
    }
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(this.htmlContent);
    doc.close();
    this.cdr.markForCheck();

    if ((this.autoPrint || this.config?.autoPrint) && !this.hasAutoPrinted) {
      this.hasAutoPrinted = true;
      const images = Array.from(doc.images || []);
      if (images.length === 0) {
        setTimeout(() => this.doPrint(), 250);
      } else {
        const promises = images.map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          });
        });
        const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, 3000));
        Promise.race([Promise.all(promises), timeoutPromise]).then(() => {
          setTimeout(() => this.doPrint(), 200);
        });
      }
    }
  }
}
