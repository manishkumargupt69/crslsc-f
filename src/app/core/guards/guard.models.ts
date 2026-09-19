import { Observable } from 'rxjs';

export type FormNavigationMode = 'add' | 'edit' | 'view';

/**
 * Standard form navigation state payload passed from list toolbar actions to shared form views.
 * Adheres to AGENTS.md Rule 7 (Unified Form Routing).
 */
export interface FormNavigationState<T = unknown> {
  initialValue?: T | null;
  returnUrl?: string;
  viewOnly?: boolean;
  mode?: FormNavigationMode;
  id?: string | number;
  [key: string]: unknown;
}

/**
 * Route data parameters for permission and role verification.
 */
export interface PermissionRouteData {
  permission?: string;
  permissions?: string[];
  roles?: string[];
  requireAll?: boolean;
  redirectTo?: string;
}

/**
 * Interface implemented by components that support dirty form checking.
 * Adheres to AGENTS.md Rule 3.
 */
export interface ComponentCanDeactivate {
  canDeactivate: () => boolean | Observable<boolean> | Promise<boolean>;
}
