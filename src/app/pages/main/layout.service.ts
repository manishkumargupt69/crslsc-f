import { inject, Injectable, signal } from '@angular/core';
import { SessionStore } from '@/core/session';

/**
 * Layout Service.
 * Manages responsive sidebar, navigation states, and theme toggling using Angular Signals.
 * Enforces AGENTS.md Rule 2 (Service with Signals Pattern) and Rule 9 (Ultima on Aura Theme).
 */
@Injectable({
  providedIn: 'root',
})
export class LayoutService {
  private readonly sessionStore = inject(SessionStore);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly sidebarOpen = signal<boolean>(true);
  readonly mobileSidebarOpen = signal<boolean>(false);
  readonly darkMode = signal<boolean>(false);

  constructor() {
    // Initialize dark mode from session store theme if available
    const theme = this.sessionStore.theme();
    if (theme?.darkMode) {
      this.setDarkMode(true);
    }
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  openSidebar(): void {
    this.sidebarOpen.set(true);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  toggleMobileSidebar(): void {
    this.mobileSidebarOpen.update((open) => !open);
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  toggleDarkMode(): void {
    this.setDarkMode(!this.darkMode());
  }

  setDarkMode(isDark: boolean): void {
    this.darkMode.set(isDark);
    this.sessionStore.setTheme({ darkMode: isDark });

    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (isDark) {
        root.classList.add('app-dark');
      } else {
        root.classList.remove('app-dark');
      }
    }
  }
}
