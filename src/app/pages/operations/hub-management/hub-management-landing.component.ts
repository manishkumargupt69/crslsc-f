import { Component, inject } from '@angular/core';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-hub-management-landing',
  standalone: true,
  template: `
    <div class="hub-landing">
      <h1>{{ t('info.hubWelcome', 'Welcome to Hub Management') }}</h1>
      <p>{{ t('info.hubSelectProcess', 'Select a process from the navigation above to get started.') }}</p>
      <ul>
        <li>{{ t('info.hubProcessList', 'Receipt, Loading, Inventory, Freight Conversion, Bay Transfer, Collection Summary, Failed Delivery') }}</li>
      </ul>
    </div>
  `,
  styles: [`
    .hub-landing {
      max-width: 600px;
      margin: 4rem auto;
      padding: 2rem 2.5rem;
      background: #f4f8fb;
      border-radius: 12px;
      box-shadow: 0 2px 8px 0 rgba(44, 62, 80, 0.06);
      text-align: center;
    }
    .hub-landing h1 {
      color: #2980b9;
      font-size: 2rem;
      margin-bottom: 1rem;
    }
    .hub-landing p {
      color: #34495e;
      font-size: 1.1rem;
      margin-bottom: 1.5rem;
    }
    .hub-landing ul {
      color: #555;
      font-size: 1rem;
      list-style: disc inside;
      margin: 0 auto;
      padding: 0;
    }
  `]
})
export class HubManagementLandingComponent {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
}