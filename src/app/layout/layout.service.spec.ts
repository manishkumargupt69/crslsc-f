import { TestBed } from '@angular/core/testing';
import { SessionStore } from '@/core/session';
import { LayoutService } from './layout.service';

describe('LayoutService', () => {
  let service: LayoutService;
  let sessionStore: SessionStore;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [LayoutService, SessionStore],
    });

    service = TestBed.inject(LayoutService);
    sessionStore = TestBed.inject(SessionStore);
    document.documentElement.classList.remove('app-dark');
  });

  afterEach(() => {
    document.documentElement.classList.remove('app-dark');
  });

  it('should initialize with default layout states', () => {
    expect(service.sidebarOpen()).toBe(true);
    expect(service.mobileSidebarOpen()).toBe(false);
    expect(service.darkMode()).toBe(false);
  });

  it('should toggle sidebarOpen', () => {
    service.toggleSidebar();
    expect(service.sidebarOpen()).toBe(false);

    service.toggleSidebar();
    expect(service.sidebarOpen()).toBe(true);
  });

  it('should toggle and close mobile sidebar', () => {
    service.toggleMobileSidebar();
    expect(service.mobileSidebarOpen()).toBe(true);

    service.closeMobileSidebar();
    expect(service.mobileSidebarOpen()).toBe(false);
  });

  it('should toggle dark mode and sync document class and sessionStore', () => {
    service.toggleDarkMode();
    expect(service.darkMode()).toBe(true);
    expect(document.documentElement.classList.contains('app-dark')).toBe(true);
    expect(sessionStore.theme().darkMode).toBe(true);

    service.toggleDarkMode();
    expect(service.darkMode()).toBe(false);
    expect(document.documentElement.classList.contains('app-dark')).toBe(false);
    expect(sessionStore.theme().darkMode).toBe(false);
  });
});
