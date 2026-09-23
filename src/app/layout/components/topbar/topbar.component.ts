import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { LanguageOption } from '../../layout.models';
import { LayoutService } from '../../layout.service';

/**
 * Global Application Topbar Component.
 * Enforces AGENTS.md Rule 2 (SessionStore Single Source of Truth) and Rule 6 (Multilingual).
 */
@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    SelectModule,
    ButtonModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopbarComponent {
  readonly layoutService = inject(LayoutService);
  readonly sessionStore = inject(SessionStore);
  readonly translationService = inject(TranslationService);
  private readonly router = inject(Router);

  // ── Reactive State ──────────────────────────────────────────────────────────
  readonly isDark = computed(() => this.layoutService.darkMode());
  readonly currentLanguage = computed(() => this.translationService.languageCode());
  readonly user = computed(() => this.sessionStore.user());

  readonly userName = computed(() => {
    const u = this.user();
    return u ? u.name : 'Admin User';
  });

  readonly userEmail = computed(() => this.user()?.email || 'admin@csrlsc.com');
  readonly userRole = computed(() => {
    const u = this.user();
    return u?.role || u?.roles?.[0] || 'Administrator';
  });

  readonly userInitials = computed(() => {
    const name = this.userName();
    const parts = name.split(' ');
    return parts
      .map((p) => p[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  });

  readonly companies = signal<Array<{ id: string; name: string }>>([
    { id: 'comp-1', name: 'CSRLSC Logistics' },
    { id: 'comp-2', name: 'Global Relocations' },
  ]);

  readonly branches = signal<Array<{ id: string; name: string }>>([
    { id: 'br-1', name: 'Main HQ' },
    { id: 'br-2', name: 'North Hub' },
  ]);

  readonly selectedCompanyId = computed(
    () => this.sessionStore.activeCompany()?.id || 'comp-1',
  );

  readonly selectedBranchId = computed(
    () => this.sessionStore.activeBranch()?.id || 'br-1',
  );

  readonly isUserMenuOpen = signal<boolean>(false);

  readonly languages: LanguageOption[] = [
    { code: 'en', label: 'English', nativeName: 'English' },
    { code: 'hi', label: 'Hindi', nativeName: 'हिंदी' },
  ];

  // ── Actions ─────────────────────────────────────────────────────────────────

  onToggleSidebar(): void {
    this.layoutService.toggleSidebar();
  }

  onToggleDarkMode(): void {
    this.layoutService.toggleDarkMode();
  }

  onLanguageChange(code: string): void {
    void this.translationService.setLanguage(code);
  }

  onCompanyChange(companyId: string): void {
    const found = this.companies().find((c) => c.id === companyId);
    if (found) {
      this.sessionStore.setActiveCompany({
        id: found.id,
        name: found.name,
      });
    }
  }

  onBranchChange(branchId: string): void {
    const found = this.branches().find((b) => b.id === branchId);
    if (found) {
      this.sessionStore.setActiveBranch({
        id: found.id,
        name: found.name,
      });
    }
  }

  onLogout(): void {
    this.isUserMenuOpen.set(false);
    this.sessionStore.clearSession();
    void this.router.navigate(['/auth/login']);
  }
}
