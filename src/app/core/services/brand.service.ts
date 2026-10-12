import { Injectable, inject, signal, computed } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { BRAND_CONFIG } from '@/core/config/brand.config';

@Injectable({
  providedIn: 'root'
})
export class BrandService {
  private titleService = inject(Title);

  // Reactive signals for Approach 1: Frontend Single Source of Truth
  readonly appName = signal<string>(BRAND_CONFIG.appName);
  readonly appFullName = signal<string>(BRAND_CONFIG.appFullName);
  readonly tagline = signal<string>(BRAND_CONFIG.tagline);
  readonly logoUrl = signal<string>(BRAND_CONFIG.logoUrl);
  readonly poweredBy = signal<string>(BRAND_CONFIG.poweredBy);
  readonly year = signal<number>(BRAND_CONFIG.year);

  // Computed helper for whether an image logo is provided or glass template should show
  readonly hasLogo = computed<boolean>(() => !!this.logoUrl() && this.logoUrl().trim().length > 0);

  constructor() {
    this.updateBrowserIdentity();
  }

  setLogoUrl(url: string): void {
    this.logoUrl.set(url);
  }

  setAppName(name: string): void {
    this.appName.set(name);
    this.updateBrowserIdentity();
  }

  private updateBrowserIdentity(): void {
    const title = this.appName()
      ? (this.appFullName() ? `${this.appName()} - ${this.appFullName()}` : this.appName())
      : 'Logistics & Supply Chain Platform';
    this.titleService.setTitle(title);
    if (BRAND_CONFIG.faviconUrl) {
      const favicon = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
      if (favicon) {
        favicon.href = BRAND_CONFIG.faviconUrl;
      }
    }
  }
}
