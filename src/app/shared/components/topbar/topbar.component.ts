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
import { RoleManagementService } from '@/core/services/role-management.service';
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
  readonly roleManagementService = inject(RoleManagementService);
  private readonly authService = inject(AuthService);
  private readonly menuService = inject(MenuService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef);

  constructor() {
    const currentLang = this.sessionStore.language();
    if (currentLang && currentLang !== 'en') {
      void this.onLanguageChange(currentLang);
    }

    // Auto-initialize active company and branch if not already set (matching TMS FetchCompany)
    const activeCId = this.sessionStore.companyId();
    if (!activeCId) {
      const avail = this.companies();
      if (avail.length > 0 && avail[0].id) {
        this.onCompanyChange(avail[0].id);
      }
    }

    // Auto-initialize active role if not already selected
    const availableRoles = this.roles();
    const currentRId = this.selectedRoleId();
    if (!currentRId && availableRoles.length > 0 && availableRoles[0].id) {
      this.onRoleChange(availableRoles[0].id);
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
    return u?.name || '';
  });

  readonly userEmail = computed(() => this.user()?.email || '');
  readonly userRole = computed(() => {
    const u = this.user();
    return u?.role || u?.roles?.[0] || '';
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
    return [];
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
    return [];
  });

  readonly selectedBranchId = computed(
    () => this.sessionStore.activeBranch()?.id || '',
  );

  readonly roles = computed<Array<{ id: string; name: string }>>(() => {
    const user = this.sessionStore.user();
    const fallbackName =
      (user?.defaultRoleName && user.defaultRoleName.toLowerCase() !== 'role'
        ? user.defaultRoleName
        : '') ||
      (this.sessionStore.activeRole()?.name && this.sessionStore.activeRole()?.name.toLowerCase() !== 'role'
        ? this.sessionStore.activeRole()?.name
        : '') ||
      'Client Admin';

    // 1. Selected company roles (matching TMS setRolesForSelectedCompany)
    const list = user?.userCompany;
    const selectedCId = this.selectedCompanyId();
    if (Array.isArray(list) && list.length > 0) {
      const compObj = list.find((c: any) => String(c.companyId || c.id) === String(selectedCId)) || list[0];
      if (compObj && Array.isArray(compObj.userRole) && compObj.userRole.length > 0) {
        const compRoles = compObj.userRole
          .filter((r: any) => !!(r.roleId || r.id || r.role?.roleId || r.role?.id))
          .map((r: any) => {
            const id = String(r.roleId || r.id || r.role?.roleId || r.role?.id || '');
            let name = r.role?.roleName || r.roleName || r.name || '';
            if (!name || name.toLowerCase() === 'role') {
              name = compObj.defaultRoleName || fallbackName;
            }
            return { id, name };
          });
        if (compRoles.length > 0) {
          return compRoles;
        }
      }
    }

    // 2. Roles maintained in RoleManagementService
    const managed = this.roleManagementService.userRoles();
    if (managed.length > 0) {
      return managed.map((r) => {
        let name = r.roleName;
        if (!name || name.toLowerCase() === 'role') {
          name = fallbackName;
        }
        return {
          id: String(r.roleId),
          name,
        };
      });
    }

    const currentRole = this.sessionStore.activeRole();
    if (currentRole?.id) {
      const name =
        currentRole.name && currentRole.name.toLowerCase() !== 'role'
          ? currentRole.name
          : fallbackName;
      return [{ id: String(currentRole.id), name }];
    }
    return [];
  });

  readonly selectedRoleId = computed(
    () =>
      String(
        this.roleManagementService.currentRoleObject()?.roleId ||
          this.sessionStore.activeRole()?.id ||
          '',
      ),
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

    // 2. If 'en', reset menu to active role's English baseline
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

        // Apply translated menu to MenuService (updates visible labels without mutating permission IDs)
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
      ? list.find((c: any) => String(c.companyId || c.id) === String(companyId))
      : null;
    const foundFallback = this.companies().find((c) => String(c.id) === String(companyId));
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
      const defRoleId = compObj.defaultRoleId || roleList[0].roleId || roleList[0].id || roleList[0].role?.roleId || roleList[0].role?.id;
      const defRole = roleList.find((r: any) => (r.roleId || r.id || r.role?.roleId || r.role?.id) === defRoleId) || roleList[0];
      const rId = String(defRoleId);
      let rName = defRole.role?.roleName || defRole.roleName || defRole.name || compObj.defaultRoleName || '';
      if (!rName || rName.toLowerCase() === 'role') {
        rName = (this.sessionStore.user()?.defaultRoleName as string) || 'Client Admin';
      }
      this.sessionStore.setActiveRole({ id: rId, name: rName });
      this.onRoleChange(rId);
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
    const id = String(roleId || '').trim();
    if (!id) return;

    const user = this.sessionStore.user();
    const fallbackName =
      (user?.defaultRoleName && user.defaultRoleName.toLowerCase() !== 'role'
        ? user.defaultRoleName
        : '') ||
      'Client Admin';

    const targetRole = this.roles().find((r) => String(r.id) === id);
    let roleName = targetRole?.name || fallbackName;
    if (roleName.toLowerCase() === 'role') {
      roleName = fallbackName;
    }

    // Synchronize local state immediately for instant feedback
    this.sessionStore.setActiveRole({ id, name: roleName });
    this.roleManagementService.switchRole(id);

    // Call backend switch-role API and ensure component hierarchy is fetched
    this.authService.switchRole(id).subscribe({
      next: (response: any) => {
        const data = response?.data ?? response;
        if (data && Array.isArray(data.roleComponent) && data.roleComponent.length > 0) {
          this.roleManagementService.switchRole(id, data);
        } else {
          const curr = this.roleManagementService.currentRoleObject();
          if (!curr || !Array.isArray(curr.roleComponent) || curr.roleComponent.length === 0) {
            this.roleManagementService.fetchRoleComponents(id);
          }
        }
      },
      error: () => {
        this.roleManagementService.fetchRoleComponents(id);
      },
    });
  }

  onLogout(): void {
    this.isUserMenuOpen.set(false);
    this.authService.logout().subscribe();
  }
}

