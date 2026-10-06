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
  defaultRole?: { roleId?: string; roleName?: string } | string;
  defaultLanguage?: string;
  userCompany?: any[];
  userBranch?: any[];
  userRole?: any[];
  clientId?: string | number;
  isSuperAdmin?: boolean;
  isAdmin?: boolean;
  isClientAdmin?: boolean;
  [key: string]: unknown;
}

export interface LegacyLoginInfo {
  token?: string;
  userData?: Partial<UserProfile>;
  financialYear?: Array<{ code?: string }>;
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
  displayName?: string;
  logo?: string;
  clientAdminRoleId?: string;
  [key: string]: unknown;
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

/**
 * Legacy TMS-compatible localStorage keys maintained for backward compatibility.
 */
export const LEGACY_STORAGE_KEYS = Object.freeze({
  TOKEN: 'token',
  LOGIN_INFO: 'loginInfo',
  USER_DATA: 'userData',
  COMPANY_ID: 'selectCompanyId',
  COMPANY_NAME: 'selectedCompany',
  ALT_COMPANY_ID: 'selectedCompanyId',
  BRANCH_ID: 'selectBranchId',
  BRANCH_NAME: 'selectedBranch',
  ALT_BRANCH_ID: 'selectedBranchId',
  ROLE: 'selectedRole',
  YEAR: 'selectedYear',
  LANGUAGE_CODE: 'selectedLanguageCode',
});

