/**
 * Shared Phone Input Models & Utility Contracts.
 * Adheres to AGENTS.md Rule 1 (Strict TypeScript, Signal-first APIs).
 */

export interface CountryPhoneOption {
  id: string | number;
  code: string; // ISO-3166 2-letter country code, e.g., 'IN', 'US'
  name: string; // Country name, e.g., 'India', 'United States'
  callingCode: string; // Dial code with leading '+', e.g., '+91', '+1'
  maxMobileLength?: number; // Maximum mobile digits length, e.g., 10
  flag: string; // Unicode flag emoji / fallback representation
  flagUrl: string; // CDN URL for high-resolution country flag image on Windows & all platforms
  displayLabel: string; // Searchable label for dropdown, e.g., 'India (+91)'
  shortLabel: string; // Compact chip label, e.g., '+91'
}

/**
 * Converts ISO 3166-1 alpha-2 country code to a Unicode flag emoji.
 * e.g., 'IN' -> '🇮🇳', 'US' -> '🇺🇸'.
 */
export function getCountryFlagEmoji(isoCode?: string | null): string {
  if (!isoCode || typeof isoCode !== 'string' || isoCode.trim().length !== 2) {
    return '🌐';
  }
  const clean = isoCode.trim().toUpperCase();
  const first = clean.charCodeAt(0) - 65 + 0x1f1e6;
  const second = clean.charCodeAt(1) - 65 + 0x1f1e6;
  if (first >= 0x1f1e6 && first <= 0x1f1ff && second >= 0x1f1e6 && second <= 0x1f1ff) {
    return String.fromCodePoint(first, second);
  }
  return '🌐';
}

/**
 * Resolves a reliable CDN URL for national flag PNG image.
 * Uses FlagCDN (free, global CDN) matching ISO 3166-1 alpha-2.
 */
export function getCountryFlagUrl(isoCode?: string | null): string {
  if (!isoCode || typeof isoCode !== 'string') return '';
  const clean = isoCode.trim().toLowerCase();
  if (clean.length !== 2) return '';
  return `https://flagcdn.com/w40/${clean}.png`;
}

/**
 * Normalizes calling code string with a leading '+'.
 * e.g., '91' -> '+91', '+91' -> '+91'.
 */
export function formatCallingCode(code?: string | number | null): string {
  if (!code) return '';
  const s = String(code).trim();
  return s.startsWith('+') ? s : `+${s}`;
}

/**
 * Factory helper to produce consistent CountryPhoneOption instances.
 */
export function createCountryPhoneOption(item: {
  id?: string | number;
  code: string;
  name: string;
  callingCode?: string;
  maxMobileLength?: number;
}): CountryPhoneOption {
  const code = (item.code || '').trim().toUpperCase();
  const name = (item.name || '').trim();
  const callingCode = formatCallingCode(item.callingCode);
  const flag = getCountryFlagEmoji(code);
  const flagUrl = getCountryFlagUrl(code);
  return {
    id: item.id ?? code,
    code,
    name,
    callingCode,
    maxMobileLength: item.maxMobileLength ?? (code === 'IN' ? 10 : undefined),
    flag,
    flagUrl,
    displayLabel: `${flag} ${name} ${callingCode ? `(${callingCode})` : ''}`.trim(),
    shortLabel: `${flag} ${callingCode || code}`.trim(),
  };
}

/**
 * Baseline fallback country record for India if backend lookup fails or is unavailable.
 */
export const FALLBACK_INDIA_COUNTRY: CountryPhoneOption = {
  id: 'IN',
  code: 'IN',
  name: 'India',
  callingCode: '+91',
  maxMobileLength: 10,
  flag: '🇮🇳',
  flagUrl: 'https://flagcdn.com/w40/in.png',
  displayLabel: '🇮🇳 India (+91)',
  shortLabel: '🇮🇳 +91',
};
