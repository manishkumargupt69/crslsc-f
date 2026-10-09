/**
 * Session Models & Storage Key Definitions
 * Follows Rule 2 in AGENTS.md (Service with Signals State Management):
 * - Strongly typed session context for user, company, client, branch, role, permissions, and theme.
 * - Single source of truth for storage keys.
 */

export interface BackendLanguageItem {
  langCode: string;
  name: string;
  nativeName?: string;
  flag?: string;
  icon?: string;
  isDefault?: boolean;
  [key: string]: unknown;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: string;
  roleId?: string;
  roles?: string[];
  defaultCompanyId?: string | null;
  defaultCompanyName?: string | null;
  defaultClientId?: string | null;
  defaultBranchId?: string | null;
  defaultBranchName?: string | null;
  defaultRoleId?: string | null;
  defaultRoleName?: string | null;
  defaultRole?: { roleId?: string; roleName?: string } | string | null;
  defaultLanguage?: string | null;
  userCompany?: any[];
  userBranch?: any[];
  userRole?: any[];
  financialYear?: any[];
  languageData?: BackendLanguageItem[];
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
  languageData?: BackendLanguageItem[];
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
  languageData?: BackendLanguageItem[];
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
  LANGUAGE_DATA: 'clsrc_language_data',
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

