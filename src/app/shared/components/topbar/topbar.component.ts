import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { AuthService } from '@/core/auth';
import { RoleManagementService } from '@/core/services/role-management.service';
import { IndexedDbStoreService } from '@/core/i18n/indexeddb-store.service';
import { SessionStore } from '@core';
import { LayoutService } from '@/pages/main/layout.service';
import { MenuService } from '@/pages/main/menu.service';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { BranchService } from '@/pages/masters/branches/branches.service';
import { ActiveSessionsComponent } from './active-sessions/active-sessions.component';

export interface DropdownContextOption {
  id: string;
  name: string;
  code?: string;
}

export interface LanguageDropdownOption {
  code: string;
  label: string;
  nativeName?: string;
  flag?: string;
}

/**
 * Global Application Topbar Component.
 * Enforces AGENTS.md Rule 2 (SessionStore Single Source of Truth) and Rule 6 (Multilingual).
 * Matches TMS frontend architecture for Unified Account/Context menu and topbar controls.
 */
@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    SelectModule,
    ButtonModule,
    TooltipModule,
    TranslatePipe,
    ActiveSessionsComponent,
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
  private readonly indexedDbStore = inject(IndexedDbStoreService);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef);

  // ── Reactive State ──────────────────────────────────────────────────────────
  readonly isDark = computed(() => this.layoutService.darkMode());
  readonly currentLanguage = computed(() => this.translationService.languageCode());
  readonly user = computed(() => this.sessionStore.user());

  readonly userName = computed(() => {
    const u = this.user();
    return u?.name || 'User';
  });

  readonly userEmail = computed(() => this.user()?.email || '');
  readonly userRole = computed(() => {
    const u = this.user();
    return (
      this.sessionStore.activeRole()?.name ||
      u?.defaultRoleName ||
      u?.role ||
      u?.roles?.[0] ||
      'Client Admin'
    );
  });

  readonly userInitials = computed(() => {
    const name = this.userName().trim();
    if (!name) return 'U';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  });

  // ── Companies Context ───────────────────────────────────────────────────────
  readonly companies = computed<DropdownContextOption[]>(() => {
    const user = this.sessionStore.user();
    const list = user?.userCompany;
    if (Array.isArray(list) && list.length > 0) {
      return list.map((c: any) => ({
        id: String(c.companyId || c.id || ''),
        name: c.company?.name || c.name || 'Company',
      })).filter((c) => !!c.id);
    }
    const currentCompany = this.sessionStore.activeCompany();
    if (currentCompany?.id) {
      return [{ id: String(currentCompany.id), name: currentCompany.name }];
    }
    return [];
  });

  readonly selectedCompanyId = computed(
    () => String(this.sessionStore.activeCompany()?.id || ''),
  );

  readonly defaultCompanyId = computed(() => String(this.user()?.defaultCompanyId || ''));

  private readonly branchService = inject(BranchService, { optional: true });
  readonly remoteBranches = signal<DropdownContextOption[]>([]);

  // ── Branches Context ────────────────────────────────────────────────────────
  readonly branches = computed<DropdownContextOption[]>(() => {
    const user = this.sessionStore.user();
    const selectedCId = this.selectedCompanyId();
    const branchMap = new Map<string, DropdownContextOption>();

    const addBranch = (raw: any) => {
      if (!raw) return;
      if (typeof raw === 'string' || typeof raw === 'number') {
        const id = String(raw).trim();
        if (id && !branchMap.has(id)) {
          branchMap.set(id, { id, name: `Branch ${id}`, code: id });
        }
        return;
      }
      const id = String(
        raw.branchId ?? raw.id ?? raw.branch?.branchId ?? raw.branch?.id ?? '',
      ).trim();
      if (!id) return;

      const name =
        raw.branch?.branchName ||
        raw.branch?.name ||
        raw.branchName ||
        raw.name ||
        raw.branch?.branchCode ||
        raw.branchCode ||
        raw.code ||
        '';

      const code =
        raw.branch?.branchCode ||
        raw.branchCode ||
        raw.branch?.code ||
        raw.code ||
        '';

      if (!branchMap.has(id)) {
        branchMap.set(id, { id, name: name || code || id, code });
      }
    };

    // 1. Branches from selected company object in userCompany
    const list = user?.userCompany;
    if (Array.isArray(list) && list.length > 0) {
      const compObj =
        list.find((c: any) => String(c.companyId || c.id) === String(selectedCId)) || list[0];
      if (compObj) {
        const cBranches = compObj.userBranch || compObj.branches || compObj.company?.userBranch;
        if (Array.isArray(cBranches)) {
          for (const b of cBranches) {
            addBranch(b);
          }
        }
      }
    }

    // 2. Branches directly under user.userBranch (filtered by selected company if assigned)
    const userBranches = user?.userBranch;
    if (Array.isArray(userBranches)) {
      for (const b of userBranches) {
        const bCompId = String(b?.companyId || b?.branch?.companyId || '');
        if (!bCompId || !selectedCId || bCompId === selectedCId) {
          addBranch(b);
        }
      }
    }

    // 3. Branches from legacy loginInfo in localStorage (TMS pattern)
    if (typeof localStorage !== 'undefined') {
      try {
        const rawLogin = localStorage.getItem('loginInfo');
        if (rawLogin) {
          const parsed = JSON.parse(rawLogin);
          const legacyBranches = parsed?.userData?.userBranch;
          if (Array.isArray(legacyBranches)) {
            for (const b of legacyBranches) {
              const bCompId = String(b?.companyId || b?.branch?.companyId || '');
              if (!bCompId || !selectedCId || bCompId === selectedCId) {
                addBranch(b);
              }
            }
          }
          const legacyComps = parsed?.userData?.userCompany;
          if (Array.isArray(legacyComps)) {
            const cObj = legacyComps.find(
              (c: any) => String(c.companyId || c.id) === String(selectedCId),
            );
            if (cObj && Array.isArray(cObj.userBranch)) {
              for (const b of cObj.userBranch) {
                addBranch(b);
              }
            }
          }
        }
      } catch {
        // ignore parse error
      }
    }

    // 4. Remote branches fetched dynamically for this company
    for (const b of this.remoteBranches()) {
      addBranch(b);
    }

    return Array.from(branchMap.values());
  });

  readonly selectedBranchId = computed(
    () => String(this.sessionStore.activeBranch()?.id || ''),
  );

  readonly defaultBranchId = computed(() => String(this.user()?.defaultBranchId || ''));

  readonly branchSearchQuery = signal<string>('');

  readonly filteredBranches = computed(() => {
    const query = this.branchSearchQuery().toLowerCase().trim();
    const list = this.branches();
    if (!query) return list;
    return list.filter(
      (b) =>
        b.name.toLowerCase().includes(query) ||
        (b.code && b.code.toLowerCase().includes(query)),
    );
  });

  // ── Roles Context ───────────────────────────────────────────────────────────
  readonly roles = computed<DropdownContextOption[]>(() => {
    const user = this.sessionStore.user();
    const fallbackName =
      (user?.defaultRoleName && user.defaultRoleName.toLowerCase() !== 'role'
        ? user.defaultRoleName
        : '') ||
      (this.sessionStore.activeRole()?.name &&
      this.sessionStore.activeRole()?.name.toLowerCase() !== 'role'
        ? this.sessionStore.activeRole()?.name
        : '') ||
      '';

    // 1. Selected company roles (TMS setRolesForSelectedCompany)
    const list = user?.userCompany;
    const selectedCId = this.selectedCompanyId();
    if (Array.isArray(list) && list.length > 0) {
      const compObj =
        list.find((c: any) => String(c.companyId || c.id) === String(selectedCId)) || list[0];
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

  readonly selectedRoleId = computed(() =>
    String(
      this.roleManagementService.currentRoleObject()?.roleId ||
        this.sessionStore.activeRole()?.id ||
        '',
    ),
  );

  readonly defaultRoleId = computed(() => String(this.user()?.defaultRoleId || ''));

  // ── Financial Year Context ──────────────────────────────────────────────────
  readonly financialYears = computed<Array<{ code: string; name: string }>>(() => {
    const user = this.sessionStore.user();
    let rawList = (user?.['financialYear'] || user?.['financialYears']) as any[];
    if (!Array.isArray(rawList) || rawList.length === 0) {
      if (typeof localStorage !== 'undefined') {
        try {
          const raw = localStorage.getItem('loginInfo');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.financialYear)) {
              rawList = parsed.financialYear;
            }
          }
        } catch {}
      }
    }

    if (Array.isArray(rawList) && rawList.length > 0) {
      return rawList
        .map((y: any) => ({
          code: String(y.code || y.financialYear || y.year || '').trim(),
          name: y.name || y.code || '',
        }))
        .filter((y) => !!y.code);
    }
    return [];
  });

  readonly selectedYear = computed(() => this.sessionStore.year());

  // ── Language Choices ────────────────────────────────────────────────────────
  readonly languages = computed<LanguageDropdownOption[]>(() => {
    const list = this.sessionStore.languageData();
    if (Array.isArray(list) && list.length > 0) {
      return list
        .map((l: any) => {
          const code = String(l.langCode || l.code || '').toLowerCase().trim();
          return {
            code,
            label: l.name || l.label || l.langCode || l.code || '',
            nativeName: l.nativeName || l.name || l.label || '',
            flag: l.flag || l.icon || '',
          };
        })
        .filter((l) => !!l.code);
    }
    return [];
  });

  readonly isSwitchingLanguage = signal<boolean>(false);
  private languageRequestVersion = 0;

  // ── Overlay Dialog & Menu Visibility ────────────────────────────────────────
  readonly isUserMenuOpen = signal<boolean>(false);
  readonly isActiveSessionsOpen = signal<boolean>(false);
  readonly isSwitchingRole = signal<boolean>(false);
  readonly isSavingDefault = signal<boolean>(false);

  constructor() {
    // Auto-resolve company from authorized list (TMS FetchCompany)
    const availCompanies = this.companies();
    const activeCId = this.sessionStore.companyId();
    if (availCompanies.length > 0) {
      const isPresent = availCompanies.some((c) => c.id === activeCId);
      if (!isPresent) {
        const defaultCId = this.defaultCompanyId();
        const foundDefault = availCompanies.find((c) => c.id === defaultCId);
        const resolvedId = foundDefault?.id || availCompanies[0].id;
        this.onCompanyChange(resolvedId);
      }
    }

    // Auto-resolve financial year from authorized list
    const fyList = this.financialYears();
    const activeYr = this.sessionStore.year();
    if (fyList.length > 0) {
      const isPresent = fyList.some((y) => y.code === activeYr);
      if (!isPresent) {
        const now = new Date();
        const currYear = now.getFullYear();
        const currMonth = now.getMonth() + 1;
        const fyStart = currMonth >= 4 ? currYear : currYear - 1;
        const fyEnd = (fyStart + 1).toString().slice(-2);
        const computedFy = `${fyStart}-${fyEnd}`;

        const matched = fyList.find((y) => y.code === computedFy);
        const resolvedYr = matched?.code || fyList[0].code;
        this.sessionStore.setYear(resolvedYr);
      }
    }

    // Load branches for active company
    this.loadBranchesForActiveCompany();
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
    const selectedCode = (code || '').toLowerCase().trim();
    if (!selectedCode) return;

    const available = this.languages();
    if (available.length > 0 && !available.some((l) => l.code === selectedCode)) {
      return;
    }

    const requestVersion = ++this.languageRequestVersion;
    this.isSwitchingLanguage.set(true);

    try {
      const response: any = await firstValueFrom(
        this.authService.changeLanguage({ langCode: selectedCode })
      );

      // Race condition check: ignore out-of-order responses
      if (requestVersion !== this.languageRequestVersion) {
        return;
      }

      if (response && (response.status === 'success' || response.status === 200 || !response.status) && response.data) {
        const uiLabels = response.data.uiLabels ?? {};
        const translatedMenu =
          response.data.menu ||
          response.data.roleComponent ||
          response.data.defaultRole?.roleComponent ||
          response.data.userData?.defaultRole?.roleComponent ||
          null;

        // Apply backend UI labels FIRST without fallback
        if (uiLabels && Object.keys(uiLabels).length > 0) {
          await this.translationService.applyRemoteTranslations(selectedCode, uiLabels);
        }

        // Apply translated menu to MenuService and cache it role-scoped
        if (Array.isArray(translatedMenu) && translatedMenu.length > 0) {
          const currentRoleId = this.selectedRoleId();
          if (currentRoleId) {
            void this.translationService.saveMenuRoleScoped(selectedCode, currentRoleId, translatedMenu);
          }
          this.menuService.applyTranslatedMenu(translatedMenu);
        } else if (selectedCode === 'en') {
          this.menuService.resetToDefaultMenu();
        }

        // Update active language in translation service and session ONLY after backend succeeds
        await this.translationService.setLanguage(selectedCode);

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate(
            'navbar.languageChangeSuccess',
            'Language updated successfully'
          ),
        });
      } else {
        throw new Error('Invalid language change response');
      }
    } catch {
      if (requestVersion === this.languageRequestVersion) {
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate(
            'navbar.languageChangeFailed',
            'Failed to update language'
          ),
        });
      }
    } finally {
      if (requestVersion === this.languageRequestVersion) {
        this.isSwitchingLanguage.set(false);
      }
    }
  }

  onYearChange(year: string): void {
    const yr = (year || '').trim();
    if (!yr) return;
    const fyList = this.financialYears();
    const found = fyList.find((f) => f.code === yr);
    if (found) {
      this.sessionStore.setYear(found.code);
    }
  }

  onCompanyChange(companyId: string): void {
    const targetId = String(companyId || '').trim();
    if (!targetId) return;

    const available = this.companies();
    const foundFallback = available.find((c) => c.id === targetId);
    if (!foundFallback) return;

    const user = this.sessionStore.user();
    const list = user?.userCompany;
    const compObj = Array.isArray(list)
      ? list.find((c: any) => String(c.companyId || c.id) === targetId)
      : null;
    const companyName = compObj?.company?.name || compObj?.name || foundFallback.name || '';

    this.sessionStore.setActiveCompany({ id: targetId, name: companyName });

    // Update branch for this company
    let targetBranch: { id: string; name: string; code?: string } | null = null;
    const branchList = compObj?.userBranch || compObj?.branches || compObj?.company?.userBranch;
    if (Array.isArray(branchList) && branchList.length > 0) {
      const defBranchId = String(
        compObj.defaultBranchId || branchList[0].branchId || branchList[0].id || '',
      );
      const defBranch =
        branchList.find((b: any) => String(b.branchId || b.id) === defBranchId) || branchList[0];
      const bName =
        defBranch.branch?.branchName ||
        defBranch.branch?.name ||
        defBranch.branchName ||
        defBranch.name ||
        defBranch.branch?.branchCode ||
        defBranch.branchCode ||
        defBranch.code ||
        'Branch';
      const bCode =
        defBranch.branch?.branchCode ||
        defBranch.branchCode ||
        defBranch.branch?.code ||
        defBranch.code ||
        '';
      targetBranch = {
        id: defBranchId || String(defBranch.branchId || defBranch.id || ''),
        name: bName,
        code: bCode,
      };
    } else {
      // Check user.userBranch for matching company
      const allUserBranches = (this.sessionStore.user()?.userBranch || []) as any[];
      const matching = allUserBranches.filter(
        (b) => !b.companyId || String(b.companyId || b.branch?.companyId) === targetId,
      );
      if (matching.length > 0) {
        const first = matching[0];
        const fId = String(
          first.branchId || first.id || first.branch?.branchId || first.branch?.id || '',
        );
        const fName =
          first.branch?.branchName ||
          first.branch?.name ||
          first.branchName ||
          first.name ||
          first.branch?.branchCode ||
          first.branchCode ||
          'Branch';
        const fCode =
          first.branch?.branchCode || first.branchCode || first.branch?.code || first.code || '';
        if (fId) {
          targetBranch = { id: fId, name: fName, code: fCode };
        }
      }
    }

    if (targetBranch?.id) {
      this.sessionStore.setActiveBranch(targetBranch);
    } else {
      this.sessionStore.setActiveBranch(null);
    }

    this.loadBranchesForActiveCompany();

    // Update role for this company and switch role on backend
    const roleList = compObj?.userRole;
    if (Array.isArray(roleList) && roleList.length > 0) {
      const defRoleId = String(
        compObj.defaultRoleId ||
          roleList[0].roleId ||
          roleList[0].id ||
          roleList[0].role?.roleId ||
          roleList[0].role?.id ||
          '',
      );
      const defRole =
        roleList.find(
          (r: any) => String(r.roleId || r.id || r.role?.roleId || r.role?.id) === defRoleId,
        ) || roleList[0];
      let rName = defRole.role?.roleName || defRole.roleName || defRole.name || compObj.defaultRoleName || '';
      if (!rName || rName.toLowerCase() === 'role') {
        rName = (this.sessionStore.user()?.defaultRoleName as string) || '';
      }
      this.sessionStore.setActiveRole({ id: defRoleId, name: rName });
      this.onRoleChange(defRoleId);
    } else {
      void this.indexedDbStore.clearAllTableSettings();
      void this.router.navigate([ROUTE_ENDPOINTS.MAIN.DASHBOARD]);
    }
  }

  onBranchChange(branchId: string): void {
    const targetId = String(branchId || '').trim();
    if (!targetId) return;

    const found = this.branches().find((b) => b.id === targetId);
    if (found) {
      this.sessionStore.setActiveBranch({
        id: found.id,
        name: found.name,
        code: found.code,
      });
      void this.indexedDbStore.clearAllTableSettings();
      void this.router.navigate([ROUTE_ENDPOINTS.MAIN.DASHBOARD]);
    }
  }

  /**
   * Dynamically loads branches from backend for the currently active company
   * to guarantee that all valid branches are selectable even if user JWT/session
   * only contained a single default branch.
   */
  private loadBranchesForActiveCompany(): void {
    if (!this.branchService) return;
    const compId = this.selectedCompanyId();
    if (!compId) return;

    this.branchService
      .getBranches({ pageSize: 100 })
      .pipe(catchError(() => of({ items: [] })))
      .subscribe((res: any) => {
        const items = res?.items || [];
        if (Array.isArray(items) && items.length > 0) {
          const mapped: DropdownContextOption[] = items
            .map((b: any) => ({
              id: String(b.id || b.branchId || ''),
              name: b.name || b.branchName || b.branchCode || 'Branch',
              code: b.code || b.branchCode || '',
            }))
            .filter((b: DropdownContextOption) => !!b.id);
          this.remoteBranches.set(mapped);

          // If active branch is null or not in list, auto-select default or first
          const current = this.sessionStore.activeBranch();
          if ((!current?.id || !mapped.some((m) => m.id === String(current.id))) && mapped.length > 0) {
            const defId = this.defaultBranchId();
            const matched = mapped.find((m) => m.id === defId) || mapped[0];
            this.sessionStore.setActiveBranch({
              id: matched.id,
              name: matched.name,
              code: matched.code,
            });
          }
        }
      });
  }

  onRoleChange(roleId: string): void {
    const id = String(roleId || '').trim();
    if (!id || this.isSwitchingRole()) return;

    const available = this.roles();
    const targetRole = available.find((r) => r.id === id);
    if (!targetRole && available.length > 0) {
      return;
    }

    const fallbackName = (this.sessionStore.user()?.defaultRoleName as string) || '';
    let roleName = targetRole?.name || fallbackName;
    if (roleName.toLowerCase() === 'role') roleName = fallbackName;

    this.isSwitchingRole.set(true);

    this.authService.switchRole(id).subscribe({
      next: (response: any) => {
        this.isSwitchingRole.set(false);
        this.sessionStore.setActiveRole({ id, name: roleName });
        this.isUserMenuOpen.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate('navbar.roleSwitchSuccess', 'Role switched successfully'),
        });
        void this.router.navigate([ROUTE_ENDPOINTS.MAIN.DASHBOARD]);
      },
      error: () => {
        this.isSwitchingRole.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate('navbar.roleSwitchFailed', 'Failed to switch role'),
        });
      },
    });
  }

  onToggleDefaultCompany(comp: DropdownContextOption, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (this.isSavingDefault()) return;

    const isCurrentDefault = comp.id === this.defaultCompanyId();
    const payload = isCurrentDefault
      ? { defaultCompanyId: null, defaultCompanyName: null }
      : { defaultCompanyId: comp.id, defaultCompanyName: comp.name };

    this.isSavingDefault.set(true);
    this.authService.updateDefaultPreference(payload).subscribe({
      next: () => {
        this.isSavingDefault.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate(
            'navbar.defaultUpdated',
            'Default company preference updated',
          ),
        });
      },
      error: () => {
        this.isSavingDefault.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate(
            'navbar.defaultUpdateFailed',
            'Failed to update default company',
          ),
        });
      },
    });
  }

  onToggleDefaultBranch(branch: DropdownContextOption, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (this.isSavingDefault()) return;

    const isCurrentDefault = branch.id === this.defaultBranchId();
    const payload = isCurrentDefault
      ? { defaultBranchId: null, defaultBranchName: null }
      : { defaultBranchId: branch.id, defaultBranchName: branch.name };

    this.isSavingDefault.set(true);
    this.authService.updateDefaultPreference(payload).subscribe({
      next: () => {
        this.isSavingDefault.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate(
            'navbar.defaultUpdated',
            'Default branch preference updated',
          ),
        });
      },
      error: () => {
        this.isSavingDefault.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate(
            'navbar.defaultUpdateFailed',
            'Failed to update default branch',
          ),
        });
      },
    });
  }

  onToggleDefaultRole(role: DropdownContextOption, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (this.isSavingDefault()) return;

    const isCurrentDefault = role.id === this.defaultRoleId();
    const payload = isCurrentDefault
      ? { defaultRoleId: null, defaultRoleName: null }
      : { defaultRoleId: role.id, defaultRoleName: role.name };

    this.isSavingDefault.set(true);
    this.authService.updateDefaultPreference(payload).subscribe({
      next: () => {
        this.isSavingDefault.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate(
            'navbar.defaultUpdated',
            'Default role preference updated',
          ),
        });
      },
      error: () => {
        this.isSavingDefault.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate(
            'navbar.defaultUpdateFailed',
            'Failed to update default role',
          ),
        });
      },
    });
  }

  onOpenActiveSessions(): void {
    this.isUserMenuOpen.set(false);
    this.isActiveSessionsOpen.set(true);
  }

  onResetPassword(): void {
    this.isUserMenuOpen.set(false);
    void this.router.navigate([ROUTE_ENDPOINTS.AUTH.FORGOT_PASSWORD]);
  }

  onResetMpin(): void {
    this.isUserMenuOpen.set(false);
    void this.router.navigate([ROUTE_ENDPOINTS.AUTH.FORGOT_PASSWORD]);
  }

  onLogout(): void {
    this.isUserMenuOpen.set(false);
    this.authService.logout().subscribe();
  }
}
