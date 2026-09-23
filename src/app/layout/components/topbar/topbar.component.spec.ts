import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { LayoutService } from '../../layout.service';
import { TopbarComponent } from './topbar.component';

describe('TopbarComponent', () => {
  let fixture: ComponentFixture<TopbarComponent>;
  let component: TopbarComponent;
  let layoutService: LayoutService;
  let sessionStore: SessionStore;
  let translationService: TranslationService;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [TopbarComponent],
      providers: [
        LayoutService,
        SessionStore,
        provideRouter([]),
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
    expect(component.userName()).toBe('Admin User');
    expect(component.userInitials()).toBe('AU');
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
    component.onCompanyChange('comp-2');
    expect(sessionStore.activeCompany()?.id).toBe('comp-2');
    expect(sessionStore.activeCompany()?.name).toBe('Global Relocations');
  });

  it('should clear session and navigate to /auth/login on logout', () => {
    const clearSpy = vi.spyOn(sessionStore, 'clearSession');
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    component.onLogout();

    expect(clearSpy).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/auth/login']);
  });
});
