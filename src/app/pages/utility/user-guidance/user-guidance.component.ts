import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, SecurityContext, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { finalize } from 'rxjs/operators';
import * as mammoth from 'mammoth';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { AiUtilityService, UserGuidePayload } from '@/pages/utility/aiUtility.service';

@Component({
  selector: 'app-user-guidance',
  standalone: true,
  imports: [CommonModule, primeNgModules],
  templateUrl: './user-guidance.component.html',
  styleUrl: './user-guidance.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})

export class UserGuidanceComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly aiUtilityService = inject(AiUtilityService);
  private readonly utilityService = inject(UtilityService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly cdr = inject(ChangeDetectorRef);

  isLoading = false;
  isDownloading = false;
  userGuide: UserGuidePayload | null = null;
  renderedContent: SafeHtml | '' = '';

  ngOnInit(): void {
    this.loadUserGuide();
  }

  loadUserGuide(): void {
    this.isLoading = true;
    this.renderedContent = '';
    this.userGuide = null;

    this.aiUtilityService
      .getUserGuide()
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        })

      )
      .subscribe({
        next: (response) => {
          this.userGuide = response?.data ?? null;

          if (!this.userGuide?.url) {
            this.utilityService.showWarn('No user guide file is available right now.');
            this.cdr.markForCheck();
            return;
          }

          this.loadDocxPreview(this.userGuide.url);
        },
        error: (error) => {
          this.userGuide = null;
          this.renderedContent = '';
          this.utilityService.showError(error?.error?.message || 'Failed to fetch user guide.');
          this.cdr.markForCheck();
        }
      });
  }

  downloadGuide(): void {
    if (!this.userGuide?.url) {
      this.utilityService.showWarn('No user guide file is available to download.');
      return;
    }

    window.open(this.userGuide.url, '_blank', 'noopener,noreferrer');
  }

  private loadDocxPreview(url: string): void {
    this.aiUtilityService.downloadUserGuide(url).subscribe({
      next: async (response) => {
        const blob = response.body;

        if (!blob) {
          this.renderedContent = '';
          this.utilityService.showWarn('No user guide content is available to preview.');
          this.cdr.markForCheck();
          return;
        }

        try {
          const arrayBuffer = await blob.arrayBuffer();
          const result = await mammoth.convertToHtml({ arrayBuffer });

          const html = this.sanitizer.sanitize(SecurityContext.HTML, result.value) || '';
          this.renderedContent = this.sanitizer.bypassSecurityTrustHtml(html);

          if (result.messages?.length) {
            console.info('User guide preview warnings:', result.messages);
          }
        } catch {
          this.renderedContent = '';
          this.utilityService.showError('Failed to preview user guide.');
        } finally {
          this.cdr.markForCheck();
        }
      },
      error: (error) => {
        this.renderedContent = '';
        this.utilityService.showError(error?.error?.message || 'Failed to load user guide preview.');
        this.cdr.markForCheck();
      }
    });
  }
}




