import { BackendLanguageItem, BranchContext, CompanyContext, RoleContext, UserProfile } from '@/core/session';

/**
 * Authentication Credentials Contract.
 * Follows AGENTS.md Rule 1 (Strict TypeScript) & Rule 4 (Minimal API Payloads).
 */
export interface LoginCredentials {
  username: string;
  password: string;
  rememberMe?: boolean;
}

/**
 * Authentication Response Payload.
 * Maps authenticated user profile, JWT tokens, company/branch/role contexts, and RBAC permissions.
 */
export interface AuthResponse {
  user: UserProfile;
  token: string;
  refreshToken?: string;
  company?: CompanyContext | null;
  branch?: BranchContext | null;
  role?: RoleContext | null;
  year?: string;
  language?: string;
  languageData?: BackendLanguageItem[];
  permissions?: string[];
  rawRoles?: unknown[];
}
