import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService, SessionStore } from '@core';
import { TranslationService } from '@/core/i18n';
import { LayoutService } from '@layout';
import { TopbarComponent } from './topbar.component';

describe('TopbarComponent', () => {
  let fixture: ComponentFixture<TopbarComponent>;
  let component: TopbarComponent;
  let layoutService: LayoutService;
  let sessionStore: SessionStore;
  let translationService: TranslationService;
  let router: Router;
  let authServiceMock: { logout: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    localStorage.clear();
    authServiceMock = {
      logout: vi.fn().mockReturnValue(of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [TopbarComponent],
      providers: [
        LayoutService,
        SessionStore,
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService);
    sessionStore = TestBed.inject(SessionStore);
    translationService = TestBed.inject(TranslationService);
    router = TestBed.inject(Router);

    fixture = TestBed.createComponent(TopbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with default topbar state', () => {
    expect(component).toBeTruthy();
    expect(component.isDark()).toBe(false);
    expect(component.userName()).toBe('');
    expect(component.userInitials()).toBe('');
  });

  it('should toggle sidebar when hamburger button is triggered', () => {
    const toggleSpy = vi.spyOn(layoutService, 'toggleSidebar');
    component.onToggleSidebar();
    expect(toggleSpy).toHaveBeenCalled();
  });

  it('should toggle dark mode when theme button is triggered', () => {
    const toggleDarkSpy = vi.spyOn(layoutService, 'toggleDarkMode');
    component.onToggleDarkMode();
    expect(toggleDarkSpy).toHaveBeenCalled();
  });

  it('should call translationService.setLanguage when language changes', () => {
    const setLangSpy = vi.spyOn(translationService, 'setLanguage').mockResolvedValue();
    component.onLanguageChange('hi');
    expect(setLangSpy).toHaveBeenCalledWith('hi');
  });

  it('should update active company in sessionStore', () => {
    sessionStore.setUser({
      id: 'u1',
      name: 'Admin User',
      email: 'admin@csrlsc.com',
      userCompany: [{ companyId: 'comp-2', name: 'Global Relocations' }],
    });
    component.onCompanyChange('comp-2');
    expect(sessionStore.activeCompany()?.id).toBe('comp-2');
    expect(sessionStore.activeCompany()?.name).toBe('Global Relocations');
  });

  it('should close user menu and call authService.logout on logout', () => {
    component.isUserMenuOpen.set(true);
    component.onLogout();

    expect(component.isUserMenuOpen()).toBe(false);
    expect(authServiceMock.logout).toHaveBeenCalled();
  });
});
