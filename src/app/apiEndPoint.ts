/**
 * API Endpoints Dictionary
 * Follows Rule 1 & Rule 4 in AGENTS.md:
 * - Zero hardcoded endpoints in components or services.
 * - Endpoints are grouped by domain/feature and imported strictly in feature services.
 */

export const AUTH_ENDPOINTS = {
  LOGIN: 'auth/login',
  LOGOUT: 'auth/logout',
  REFRESH_TOKEN: 'auth/refresh-token',
  USER_PROFILE: 'user/details-user',
} as const;

export const COMMON_ENDPOINTS = {
  TABLE_SETTINGS: 'table-settings',
  LOOKUPS: 'lookup/search',
} as const;

export const I18N_ENDPOINTS = {
  TRANSLATIONS: 'language/translations',
} as const;

