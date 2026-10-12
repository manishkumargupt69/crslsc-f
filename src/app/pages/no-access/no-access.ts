import { Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-no-access',
  standalone: true,
  imports: [RouterModule, ButtonModule, RippleModule],
  template: `
    <div class="no-access-page min-h-screen flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div class="overlay-shape"></div>
      <section class="content-card relative z-10 w-full lg:w-1/2 max-w-none rounded-3xl p-5 sm:p-7">
        <div class="badge inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold">
          <i class="pi pi-shield"></i>
          <span>{{ t('info.permissionDeniedBadge', 'Permission Check') }}</span>
        </div>

        <h1 class="mt-5 text-2xl sm:text-3xl font-bold leading-tight">
          {{ t('info.permissionDeniedTitle', 'You do not have permission to view this page.') }}
        </h1>

        <p class="mt-3 text-base leading-7 text-surface-700">
          {{ t('info.permissionDeniedMessage', 'Please contact your system admin if you believe this access should be available to your role.') }}
        </p>

        <div class="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            pButton
            pRipple
            severity="secondary"
            outlined="true"
            [label]="t('buttons.back', 'Back')"
            icon="pi pi-arrow-left"
            [routerLink]="['/']"
          ></button>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .no-access-page {
        position: relative;
        overflow: hidden;
        background:
          radial-gradient(circle at 20% 20%, rgba(14, 165, 233, 0.24), transparent 42%),
          radial-gradient(circle at 80% 80%, rgba(251, 191, 36, 0.24), transparent 45%),
          linear-gradient(130deg, #f8fafc 0%, #eef2ff 48%, #fef9c3 100%);
      }

      .overlay-shape {
        position: absolute;
        inset: auto -120px -160px auto;
        width: 360px;
        height: 360px;
        border-radius: 9999px;
        background: linear-gradient(135deg, rgba(2, 132, 199, 0.16), rgba(250, 204, 21, 0.22));
        filter: blur(2px);
      }

      .content-card {
        background: rgba(255, 255, 255, 0.86);
        border: 1px solid rgba(148, 163, 184, 0.25);
        box-shadow: 0 20px 45px rgba(15, 23, 42, 0.12);
        backdrop-filter: blur(6px);
      }

      .badge {
        color: #0f172a;
        background: rgba(14, 165, 233, 0.14);
        border: 1px solid rgba(14, 165, 233, 0.24);
      }
    `
  ]
})
export class NoAccess {
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
}
