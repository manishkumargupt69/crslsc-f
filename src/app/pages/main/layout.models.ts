/**
 * Layout and Global Navigation Contracts.
 * Follows AGENTS.md Rule 1 (Signal-First Architecture) and Rule 6 (Multilingual).
 */

export interface NavigationMenuItem {
  id: string;
  labelKey: string;
  label?: string;
  icon?: string;
  routerLink?: string | string[];
  permission?: string;
  role?: string;
  badge?: string;
  badgeSeverity?: 'success' | 'info' | 'warn' | 'danger';
  items?: NavigationMenuItem[];
  expanded?: boolean;
}

export interface NavigationMenuGroup {
  groupKey: string;
  titleKey?: string;
  items: NavigationMenuItem[];
}

export interface BreadcrumbItem {
  labelKey: string;
  routerLink?: string;
  icon?: string;
}

export interface LanguageOption {
  code: string;
  label: string;
  nativeName: string;
}
