export type AuthEventType =
  | 'auth/login'
  | 'auth/logout'
  | 'auth/tokens'
  | 'auth/idle/ping'
  | 'auth/idle/timeout'
  // Context-switch events — broadcast on company/branch/role/year/language change
  | 'ctx/company'
  | 'ctx/branch'
  | 'ctx/role'
  | 'ctx/year'
  | 'ctx/language'
  // Theme-change event — broadcast when user updates appearance settings
  | 'ctx/theme';

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAtEpochMs?: number;
}

export interface LoginInfo {
  token?: string;
  refreshToken?: string;
  expiresAt?: number;
  userData?: Record<string, unknown>;
  uiLabels?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface AuthSyncEvent<TPayload = unknown> {
  id: string;
  type: AuthEventType;
  atEpochMs: number;
  sourceTabId: string;
  payload?: TPayload;
}

