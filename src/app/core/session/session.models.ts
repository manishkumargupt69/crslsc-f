/**
 * Session Models & Storage Key Definitions
 * Follows Rule 2 in AGENTS.md (Service with Signals State Management):
 * - Strongly typed session context for user, company, client, branch, role, permissions, and theme.
 * - Single source of truth for storage keys.
 */

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: string;
  roleId?: string;
  roles?: string[];
  defaultCompanyId?: string;
  defaultCompanyName?: string;
  defaultClientId?: string;
  defaultBranchId?: string;
  defaultBranchName?: string;
  defaultRoleId?: string;
  defaultRoleName?: string;
  userCompany?: any[];
  userBranch?: any[];
  userRole?: any[];
  [key: string]: unknown;
}

export interface CompanyContext {
  id: string;
  name: string;
  code?: string;
}

export interface ClientContext {
  id: string;
  name: string;
  code?: string;
}

export interface BranchContext {
  id: string;
  name: string;
  code?: string;
}

export interface RoleContext {
  id: string;
  name: string;
  code?: string;
}

export interface ThemeSettings {
  darkMode: boolean;
  primaryColor?: string;
  surfaceColor?: string | null;
}

export interface SessionData {
  user: UserProfile;
  token: string;
  refreshToken?: string;
  company?: CompanyContext | null;
  client?: ClientContext | null;
  branch?: BranchContext | null;
  role?: RoleContext | null;
  year?: string;
  permissions?: string[];
  language?: string;
  theme?: ThemeSettings;
}

/**
 * Canonical localStorage key names used for session persistence.
 */
export const SESSION_STORAGE_KEYS = Object.freeze({
  TOKEN: 'clsrc_token',
  REFRESH_TOKEN: 'clsrc_refresh_token',
  USER: 'clsrc_user',
  COMPANY: 'clsrc_company',
  CLIENT: 'clsrc_client',
  BRANCH: 'clsrc_branch',
  ROLE: 'clsrc_role',
  PERMISSIONS: 'clsrc_permissions',
  THEME: 'clsrc_theme',
  LANGUAGE: 'clsrc_language',
  YEAR: 'clsrc_year',
});
