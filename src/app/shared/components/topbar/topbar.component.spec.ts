import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AuthService, SessionStore } from '@core';
import { TranslationService } from '@/core/i18n';
import { LayoutService } from '@/pages/main/layout.service';
import { TopbarComponent } from './topbar.component';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { BranchService } from '@/pages/masters/branches/branches.service';

describe('TopbarComponent', () => {
  let fixture: ComponentFixture<TopbarComponent>;
  let component: TopbarComponent;
  let layoutService: LayoutService;
  let sessionStore: SessionStore;
  let translationService: TranslationService;
  let router: Router;
  let messageService: MessageService;
  let branchServiceMock: {
    getBranches: ReturnType<typeof vi.fn>;
  };
  let authServiceMock: {
    logout: ReturnType<typeof vi.fn>;
    switchRole: ReturnType<typeof vi.fn>;
    updateDefaultPreference: ReturnType<typeof vi.fn>;
    changeLanguage: ReturnType<typeof vi.fn>;
  };

  const mockUser = {
    id: 'u-1',
    name: 'Satyam Sharma',
    email: 'satyam@csrlsc.com',
    role: 'Client Admin',
    defaultRoleId: 'role-1',
    defaultRoleName: 'Client Admin',
    defaultCompanyId: 'comp-1',
    defaultBranchId: 'br-1',
    financialYear: [{ code: '2026-27' }, { code: '2025-26' }],
    languageData: [
      { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧' },
      { code: 'hi', name: 'Hindi', nativeName: 'हिंदी', flag: '🇮🇳' },
    ],
    userCompany: [
      {
        companyId: 'comp-1',
        name: 'CSRLSC Logistics',
        defaultBranchId: 'br-1',
        defaultRoleId: 'role-1',
        userBranch: [
          { branchId: 'br-1', branch: { branchName: 'Delhi HQ', branchCode: 'DEL' } },
          { branchId: 'br-2', branch: { branchName: 'Mumbai Hub', branchCode: 'BOM' } },
        ],
        userRole: [
          { roleId: 'role-1', role: { roleName: 'Client Admin' } },
          { roleId: 'role-2', role: { roleName: 'Operations Lead' } },
        ],
      },
      {
        companyId: 'comp-2',
        name: 'Global Relocations Ltd',
        defaultBranchId: 'br-3',
        defaultRoleId: 'role-3',
        userBranch: [
          { branchId: 'br-3', branch: { branchName: 'Bangalore Tech', branchCode: 'BLR' } },
        ],
        userRole: [
          { roleId: 'role-3', role: { roleName: 'Branch Manager' } },
        ],
      },
    ],
  };

  beforeEach(async () => {
    localStorage.clear();
    branchServiceMock = {
      getBranches: vi.fn().mockReturnValue(of({ items: [], totalRecords: 0 })),
    };
    authServiceMock = {
      logout: vi.fn().mockReturnValue(of(undefined)),
      switchRole: vi.fn().mockReturnValue(of({ status: 'success', data: { roleId: 'role-2' } })),
      updateDefaultPreference: vi.fn().mockReturnValue(of({ status: 'success' })),
      changeLanguage: vi.fn().mockReturnValue(of({ status: 'success', data: { uiLabels: {} } })),
    };

    await TestBed.configureTestingModule({
      imports: [TopbarComponent],
      providers: [
        LayoutService,
        SessionStore,
        MessageService,
        ConfirmationService,
        provideRouter([
          { path: 'dashboard', component: TopbarComponent },
          { path: 'auth/forgot-password', component: TopbarComponent },
        ]),
        { provide: AuthService, useValue: authServiceMock },
        { provide: BranchService, useValue: branchServiceMock },
      ],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService);
    sessionStore = TestBed.inject(SessionStore);
    translationService = TestBed.inject(TranslationService);
    messageService = TestBed.inject(MessageService);
    router = TestBed.inject(Router);

    sessionStore.setUser(mockUser as any);
    sessionStore.setLanguageData(mockUser.languageData as any);
    sessionStore.setLanguage('en');
    sessionStore.setActiveCompany({ id: 'comp-1', name: 'CSRLSC Logistics' });
    sessionStore.setActiveBranch({ id: 'br-1', name: 'Delhi HQ' });
    sessionStore.setActiveRole({ id: 'role-1', name: 'Client Admin' });

    fixture = TestBed.createComponent(TopbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with user context from sessionStore', () => {
    expect(component).toBeTruthy();
    expect(component.userName()).toBe('Satyam Sharma');
    expect(component.userEmail()).toBe('satyam@csrlsc.com');
    expect(component.userInitials()).toBe('SS');
    expect(component.companies().length).toBe(2);
    expect(component.selectedCompanyId()).toBe('comp-1');
  });

  it('should populate branches and roles strictly scoped to selected company', () => {
    const comp1Branches = component.branches();
    expect(comp1Branches.length).toBe(2);
    expect(comp1Branches[0].id).toBe('br-1');
    expect(comp1Branches[1].id).toBe('br-2');

    const comp1Roles = component.roles();
    expect(comp1Roles.length).toBe(2);
    expect(comp1Roles[0].id).toBe('role-1');
    expect(comp1Roles[1].id).toBe('role-2');
  });

  it('should invalidate and scope dependent branches and roles when company changes', () => {
    component.onCompanyChange('comp-2');

    expect(sessionStore.activeCompany()?.id).toBe('comp-2');
    expect(sessionStore.activeCompany()?.name).toBe('Global Relocations Ltd');

    // Scoped to comp-2
    const comp2Branches = component.branches();
    expect(comp2Branches.length).toBe(1);
    expect(comp2Branches[0].id).toBe('br-3');

    const comp2Roles = component.roles();
    expect(comp2Roles.length).toBe(1);
    expect(comp2Roles[0].id).toBe('role-3');

    // Branches and roles from comp-1 must not linger
    expect(comp2Branches.some((b) => b.id === 'br-1')).toBe(false);
    expect(comp2Roles.some((r) => r.id === 'role-1')).toBe(false);
  });

  it('should reject unassigned company IDs and prevent unauthorized context switch', () => {
    component.onCompanyChange('comp-unassigned-99');
    expect(sessionStore.activeCompany()?.id).toBe('comp-1');
  });

  it('should handle role switch successfully and navigate to dashboard', () => {
    const navSpy = vi.spyOn(router, 'navigate');
    component.onRoleChange('role-2');

    expect(authServiceMock.switchRole).toHaveBeenCalledWith('role-2');
    expect(sessionStore.activeRole()?.id).toBe('role-2');
    expect(navSpy).toHaveBeenCalledWith([ROUTE_ENDPOINTS.MAIN.DASHBOARD]);
  });

  it('should retain previous role and surface error when switchRole API fails', () => {
    authServiceMock.switchRole.mockReturnValue(throwError(() => new Error('Server error')));
    const msgSpy = vi.spyOn(messageService, 'add');

    component.onRoleChange('role-2');

    expect(sessionStore.activeRole()?.id).toBe('role-1');
    expect(msgSpy).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });

  it('should update default company preference via updateDefaultPreference API', () => {
    component.onToggleDefaultCompany({ id: 'comp-2', name: 'Global Relocations Ltd' });

    expect(authServiceMock.updateDefaultPreference).toHaveBeenCalledWith({
      defaultCompanyId: 'comp-2',
      defaultCompanyName: 'Global Relocations Ltd',
    });
  });

  it('should toggle off default company preference by sending null when already default', () => {
    component.onToggleDefaultCompany({ id: 'comp-1', name: 'CSRLSC Logistics' });

    expect(authServiceMock.updateDefaultPreference).toHaveBeenCalledWith({
      defaultCompanyId: null,
      defaultCompanyName: null,
    });
  });

  it('should update default role preference via updateDefaultPreference API', () => {
    component.onToggleDefaultRole({ id: 'role-2', name: 'Operations Lead' });

    expect(authServiceMock.updateDefaultPreference).toHaveBeenCalledWith({
      defaultRoleId: 'role-2',
      defaultRoleName: 'Operations Lead',
    });
  });

  it('should populate financial years strictly from backend login response', () => {
    const years = component.financialYears();
    expect(years.length).toBe(2);
    expect(years[0].code).toBe('2026-27');
    expect(years[1].code).toBe('2025-26');
  });

  it('should update financial year in sessionStore when selected', () => {
    component.onYearChange('2025-26');
    expect(sessionStore.year()).toBe('2025-26');
  });

  it('should open active sessions dialog when triggered', () => {
    component.isUserMenuOpen.set(true);
    component.onOpenActiveSessions();

    expect(component.isUserMenuOpen()).toBe(false);
    expect(component.isActiveSessionsOpen()).toBe(true);
  });

  it('should verify absence of hardcoded switchUser credentials in production code', () => {
    // Assert no hardcoded email/password switch user array exists on component
    expect((component as any).switchUserList).toBeUndefined();
  });

  it('should call authService.logout on logout action', () => {
    component.isUserMenuOpen.set(true);
    component.onLogout();

    expect(component.isUserMenuOpen()).toBe(false);
    expect(authServiceMock.logout).toHaveBeenCalled();
  });

  it('should return empty language list and not invent options when languageData is empty', () => {
    sessionStore.setLanguageData([]);

    const langs = component.languages();
    expect(langs.length).toBe(0);
  });

  it('should populate languages strictly from sessionStore.languageData without hardcoding', () => {
    const langs = component.languages();
    expect(langs.length).toBe(2);
    expect(langs[0].code).toBe('en');
    expect(langs[1].code).toBe('hi');
  });

  it('should call authService.changeLanguage and switch language on success', async () => {
    authServiceMock.changeLanguage.mockReturnValue(
      of({
        status: 'success',
        data: {
          uiLabels: { common: { save: 'सहेजें' } },
        },
      })
    );

    await component.onLanguageChange('hi');

    expect(authServiceMock.changeLanguage).toHaveBeenCalledWith({ langCode: 'hi' });
    expect(sessionStore.language()).toBe('hi');
    expect(component.currentLanguage()).toBe('hi');
  });

  it('should retain previous language and display error toast when changeLanguage API fails', async () => {
    authServiceMock.changeLanguage.mockReturnValue(
      throwError(() => new Error('Network error'))
    );
    const msgSpy = vi.spyOn(messageService, 'add');

    await component.onLanguageChange('hi');

    expect(sessionStore.language()).toBe('en');
    expect(component.currentLanguage()).toBe('en');
    expect(msgSpy).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' })
    );
  });

  it('should prevent out-of-order race conditions when switching languages rapidly', async () => {
    authServiceMock.changeLanguage.mockImplementation(({ langCode }: { langCode: string }) => {
      if (langCode === 'hi') {
        return of({
          status: 'success',
          data: { uiLabels: { common: { save: 'सहेजें' } } },
        });
      }
      return of({
        status: 'success',
        data: { uiLabels: { common: { save: 'Save' } } },
      });
    });

    const p1 = component.onLanguageChange('hi');
    const p2 = component.onLanguageChange('en');

    await Promise.all([p1, p2]);

    expect(component.currentLanguage()).toBe('en');
  });

  it('should not invent Client Admin role name if backend role name is empty', () => {
    sessionStore.setActiveRole(null);
    sessionStore.setUser({
      ...mockUser,
      role: '',
      defaultRoleName: '',
      userCompany: [
        {
          companyId: 'comp-1',
          defaultRoleName: '',
          userBranch: [],
          userRole: [{ roleId: 'role-9', role: { roleName: '' } }],
        },
      ],
    } as any);

    const roles = component.roles();
    expect(roles[0].name).not.toBe('Client Admin');
  });

  it('should source branches from user.userBranch when userCompany does not nest userBranch', () => {
    sessionStore.setUser({
      ...mockUser,
      userCompany: [
        {
          companyId: 'comp-1',
          name: 'CSRLSC Logistics',
          // userBranch omitted inside company
        },
      ],
      userBranch: [
        { branchId: 'root-br-1', companyId: 'comp-1', branch: { branchName: 'Root Branch Delhi', branchCode: 'RBD' } },
        { branchId: 'root-br-2', companyId: 'comp-2', branch: { branchName: 'Root Branch Pune', branchCode: 'RBP' } },
      ],
    } as any);

    const brs = component.branches();
    expect(brs.length).toBe(1);
    expect(brs[0].id).toBe('root-br-1');
    expect(brs[0].name).toBe('Root Branch Delhi');
  });

  it('should merge remote branches loaded dynamically from BranchService', () => {
    component.remoteBranches.set([
      { id: 'rem-1', name: 'Remote Hub Kolkata', code: 'CCU' },
    ]);

    const brs = component.branches();
    expect(brs.some((b) => b.id === 'rem-1')).toBe(true);
  });

  it('should not fabricate fake fallback branches when authorized branch list is empty', () => {
    sessionStore.setActiveBranch(null);
    sessionStore.setUser({
      ...mockUser,
      userCompany: [{ companyId: 'comp-1', name: 'CSRLSC Logistics', userBranch: [] }],
      userBranch: [],
    } as any);
    component.remoteBranches.set([]);

    const brs = component.branches();
    expect(brs.length).toBe(0);
  });
});
