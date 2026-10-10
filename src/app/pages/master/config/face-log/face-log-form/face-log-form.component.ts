import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { SkeletonModule } from 'primeng/skeleton';
import { Subject, takeUntil } from 'rxjs';
import { ConfigService } from '../../config.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-face-log-form',
  standalone: true,
  imports: [CommonModule, ButtonModule, TagModule, CardModule, DividerModule, SkeletonModule],
  templateUrl: './face-log-form.component.html',
  styleUrl: './face-log-form.component.scss'
})
export class FaceLogFormComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private configService = inject(ConfigService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();

  detail: any = null;
  loading = true;
  error: string | null = null;

  registeredImgError = false;
  verifyImgError = false;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error = this.t('errorMessages.invalidRecordId', 'Invalid record ID.');
      this.loading = false;
      return;
    }
    this.fetchDetail(id);
  }

  fetchDetail(id: string): void {
    this.loading = true;
    this.error = null;
    this.configService.getFaceLogDetail(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.detail = res?.data?.data ?? res?.data ?? res;
          this.loading = false;
        },
        error: (err) => {
          this.error = err?.error?.message;
          this.loading = false;
        }
      });
  }

  formatAction(action: string): string {
    if (!action) return '—';
    return action.replace(/_/g, ' ');
  }

  onImageError(type: 'registered' | 'verify'): void {
    if (type === 'registered') this.registeredImgError = true;
    else this.verifyImgError = true;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}