import {
  Component, EventEmitter, Output, ChangeDetectionStrategy,
  ChangeDetectorRef, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { PdfExtractionStateService } from '../pdf-extraction-state.service';

@Component({
  selector: 'app-ext-js-pdf-upload-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, primeNgModules],
  templateUrl: './pdf-upload-modal.component.html',
})
export class ExtJsPdfUploadModalComponent {
  private cdr      = inject(ChangeDetectorRef);
  private utility  = inject(UtilityService);
  private ts       = inject(TranslationService);
  readonly t       = this.ts.translate.bind(this.ts);
  readonly pdfState = inject(PdfExtractionStateService);

  /** Emits when user closes/cancels the modal */
  @Output() closed = new EventEmitter<void>();

  visible        = false;
  selectedFile: File | null = null;
  templateName   = '';

  // ── Public API ────────────────────────────────────────────────────────────
  open(): void {
    this.selectedFile = null;
    this.templateName = '';
    this.visible      = true;
    this.cdr.markForCheck();
  }

  close(): void {
    this.visible = false;
    this.cdr.markForCheck();
    this.closed.emit();
  }

  // ── File Selection ────────────────────────────────────────────────────────
  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file  = input?.files?.[0] ?? null;
    if (file && file.type !== 'application/pdf') {
      this.utility.showWarn(this.t('errorMessages.pdfOnly', 'Please select a valid PDF file.'));
      return;
    }
    this.selectedFile = file;
    this.cdr.markForCheck();
  }

  // ── Trigger extraction ────────────────────────────────────────────────────
  processUpload(): void {
    if (!this.selectedFile) {
      this.utility.showWarn(this.t('errorMessages.noFileSelected', 'Please select a PDF file first.'));
      return;
    }
    if (!this.templateName?.trim()) {
      this.utility.showWarn(this.t('errorMessages.templateNameRequired', 'Please enter the Vendor / Dealer Name.'));
      return;
    }

    // Hand off to the global state service and close the modal immediately
    this.pdfState.startExtraction(this.selectedFile, this.templateName.trim());
    this.close();
  }

  // ── Helper ────────────────────────────────────────────────────────────────
  get canSubmit(): boolean {
    return !!this.selectedFile && !!this.templateName?.trim();
  }
}
