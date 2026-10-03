import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { AuthService } from '@/core/auth';
import { SessionStore } from '@core';
import { LanguageOption, LayoutService } from '@layout';
import { MenuService } from '@/pages/main/menu.service';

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
  private readonly authService = inject(AuthService);
  private readonly menuService = inject(MenuService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef);

  constructor() {
    const currentLang = this.sessionStore.language();
    if (currentLang && currentLang !== 'en') {
      void this.onLanguageChange(currentLang);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isUserMenuOpen()) {
      const clickedInside = this.elementRef.nativeElement.contains(event.target as Node);
      if (!clickedInside) {
        this.isUserMenuOpen.set(false);
      }
    }
  }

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

  readonly companies = computed(() => {
    const user = this.sessionStore.user();
    const list = user?.userCompany;
    if (Array.isArray(list) && list.length > 0) {
      return list.map((c: any) => ({
        id: c.companyId || c.id,
        name: c.company?.name || c.name || 'Company',
      }));
    }
    const currentCompany = this.sessionStore.activeCompany();
    if (currentCompany?.id) {
      return [{ id: currentCompany.id, name: currentCompany.name }];
    }
    return [
      { id: 'comp-1', name: 'CSRLSC Logistics' },
      { id: 'comp-2', name: 'Global Relocations' },
    ];
  });

  readonly selectedCompanyId = computed(
    () => this.sessionStore.activeCompany()?.id || '',
  );

  readonly branches = computed<Array<{ id: string; name: string }>>(() => {
    const user = this.sessionStore.user();
    const list = user?.userCompany;
    const selectedCId = this.selectedCompanyId();
    if (Array.isArray(list) && list.length > 0) {
      const compObj = list.find((c: any) => (c.companyId || c.id) === selectedCId) || list[0];
      if (compObj && Array.isArray(compObj.userBranch) && compObj.userBranch.length > 0) {
        return compObj.userBranch.map((b: any) => ({
          id: b.branchId || b.id,
          name: b.branch?.branchName || b.branch?.branchCode || b.name || 'Branch',
        }));
      }
    }
    const currentBranch = this.sessionStore.activeBranch();
    if (currentBranch?.id) {
      return [{ id: currentBranch.id, name: currentBranch.name }];
    }
    return [
      { id: 'br-1', name: 'Main HQ' },
      { id: 'br-2', name: 'North Hub' },
    ];
  });

  readonly selectedBranchId = computed(
    () => this.sessionStore.activeBranch()?.id || '',
  );

  readonly roles = computed<Array<{ id: string; name: string }>>(() => {
    const user = this.sessionStore.user();
    const list = user?.userCompany;
    const selectedCId = this.selectedCompanyId();
    if (Array.isArray(list) && list.length > 0) {
      const compObj = list.find((c: any) => (c.companyId || c.id) === selectedCId) || list[0];
      if (compObj && Array.isArray(compObj.userRole) && compObj.userRole.length > 0) {
        return compObj.userRole.map((r: any) => ({
          id: r.roleId || r.id,
          name: r.role?.roleName || r.name || 'Role',
        }));
      }
    }
    const currentRole = this.sessionStore.activeRole();
    if (currentRole?.id) {
      return [{ id: currentRole.id, name: currentRole.name }];
    }
    return [];
  });

  readonly selectedRoleId = computed(
    () => this.sessionStore.activeRole()?.id || '',
  );

  readonly isUserMenuOpen = signal<boolean>(false);

  readonly languages: LanguageOption[] = [
    { code: 'en', label: 'English', nativeName: 'English' },
    { code: 'hi', label: 'Hindi', nativeName: 'हिंदी' },
  ];

  // ── Actions ─────────────────────────────────────────────────────────────────

  onToggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 992) {
      this.layoutService.toggleMobileSidebar();
    } else {
      this.layoutService.toggleSidebar();
    }
  }

  onToggleDarkMode(): void {
    this.layoutService.toggleDarkMode();
  }

  async onLanguageChange(code: string): Promise<void> {
    const selectedCode = (code || 'en').toLowerCase();

    // 1. Immediately switch language in session and translation service
    await this.translationService.setLanguage(selectedCode);

    // 2. If 'en', reset menu to default
    if (selectedCode === 'en') {
      this.menuService.resetToDefaultMenu();
    }

    // 3. Fetch language bundle from backend API matching reference TMS frontend
    try {
      const response: any = await firstValueFrom(
        this.authService.changeLanguage({ langCode: selectedCode }).pipe(catchError(() => of(null)))
      );
      if (response && (response.status === 'success' || response.status === 200) && response.data) {
        const uiLabels = response.data.uiLabels ?? {};
        const translatedMenu = response.data.menu || response.data.roleComponent || null;

        // Apply backend UI labels
        if (uiLabels && Object.keys(uiLabels).length > 0) {
          await this.translationService.applyRemoteTranslations(selectedCode, uiLabels);
        }

        // Apply translated menu to MenuService
        if (Array.isArray(translatedMenu) && translatedMenu.length > 0) {
          this.menuService.applyTranslatedMenu(translatedMenu);
        }
      }
    } catch {
      // Non-critical: built-in translations already active
    }
  }

  onCompanyChange(companyId: string): void {
    const user = this.sessionStore.user();
    const list = user?.userCompany;
    const compObj = Array.isArray(list)
      ? list.find((c: any) => (c.companyId || c.id) === companyId)
      : null;
    const foundFallback = this.companies().find((c) => c.id === companyId);
    const companyName = compObj?.company?.name || compObj?.name || foundFallback?.name || '';

    this.sessionStore.setActiveCompany({ id: companyId, name: companyName });

    // Update branch for this company
    const branchList = compObj?.userBranch;
    if (Array.isArray(branchList) && branchList.length > 0) {
      const defBranchId = compObj.defaultBranchId || branchList[0].branchId || branchList[0].id;
      const defBranch = branchList.find((b: any) => (b.branchId || b.id) === defBranchId) || branchList[0];
      const bName = defBranch.branch?.branchName || defBranch.branch?.branchCode || defBranch.name || '';
      this.sessionStore.setActiveBranch({ id: defBranchId, name: bName });
    }

    // Update role for this company
    const roleList = compObj?.userRole;
    if (Array.isArray(roleList) && roleList.length > 0) {
      const defRoleId = compObj.defaultRoleId || roleList[0].roleId || roleList[0].id;
      const defRole = roleList.find((r: any) => (r.roleId || r.id) === defRoleId) || roleList[0];
      const rName = defRole.role?.roleName || defRole.name || '';
      this.sessionStore.setActiveRole({ id: defRoleId, name: rName });
    }
  }

  onBranchChange(branchId: string): void {
    const found = this.branches().find((b: { id: string; name: string }) => b.id === branchId);
    if (found) {
      this.sessionStore.setActiveBranch({
        id: found.id,
        name: found.name,
      });
    }
  }

  onRoleChange(roleId: string): void {
    const found = this.roles().find((r: { id: string; name: string }) => r.id === roleId);
    if (found) {
      this.sessionStore.setActiveRole({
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
